from __future__ import annotations

import random
import string
from datetime import datetime, timezone

from fastapi import Depends, FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pymongo import ASCENDING
from pymongo.errors import ServerSelectionTimeoutError

from .config import Settings, get_settings
from .db import get_database, init_mongo_client
from .models import (
    ChatMessageEvent,
    ErrorEvent,
    IncomingSocketMessage,
    JoinRequest,
    JoinResponse,
    MessageDocument,
    RoomUser,
)
from .translation import translate_text
from .websocket import RoomConnectionManager

app = FastAPI(title="translation-chat-mvp")
manager = RoomConnectionManager()


@app.on_event("startup")
async def startup_event() -> None:
    app.state.mongodb_available = False

    try:
        client = init_mongo_client()
        await client.admin.command("ping")

        database = get_database()
        await database.rooms.create_index([("roomCode", ASCENDING)], unique=True)
        await database.messages.create_index([("roomCode", ASCENDING), ("createdAt", ASCENDING)])
        app.state.mongodb_available = True
    except ServerSelectionTimeoutError:
        app.state.mongodb_available = False
        print("WARNING: MongoDB is unavailable. Start MongoDB or use Docker Compose to enable room persistence.")


@app.on_event("shutdown")
async def shutdown_event() -> None:
    client = init_mongo_client()
    client.close()


settings = get_settings()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if settings.cors_origins.strip() == "*" else settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health_check() -> dict[str, str]:
    return {"status": "ok", "mongodb": "ready" if getattr(app.state, "mongodb_available", False) else "unavailable"}


async def require_database_http(request: Request):
    if not getattr(request.app.state, "mongodb_available", False):
        raise HTTPException(status_code=503, detail="MongoDB is not available. Start MongoDB or run docker compose up -d mongo.")
    return get_database()


def _room_code_exists(database, room_code: str) -> bool:
    return database.rooms.find_one({"roomCode": room_code}) is not None


async def _generate_unique_room_code(database) -> str:
    for _ in range(50):
        candidate = "".join(random.choices(string.digits, k=6))
        if not await database.rooms.find_one({"roomCode": candidate}):
            return candidate
    raise HTTPException(status_code=500, detail="Unable to generate room code")


async def _load_room_users(database, room_code: str) -> list[RoomUser]:
    room = await database.rooms.find_one({"roomCode": room_code})
    if not room:
        return []
    return [RoomUser(name=user["name"], language=user["language"], socketId=user.get("socketId")) for user in room.get("users", [])]


async def _upsert_room_user(database, room_code: str, name: str, language: str, socket_id: str | None = None) -> list[RoomUser]:
    now = datetime.now(timezone.utc)
    room = await database.rooms.find_one({"roomCode": room_code})
    if not room:
        await database.rooms.insert_one(
            {
                "roomCode": room_code,
                "users": [{"name": name, "language": language, "socketId": socket_id}],
                "createdAt": now,
                "updatedAt": now,
            }
        )
        return [RoomUser(name=name, language=language, socketId=socket_id)]

    users = room.get("users", [])
    updated_users = [user for user in users if user.get("name") != name]
    updated_users.append({"name": name, "language": language, "socketId": socket_id})
    await database.rooms.update_one(
        {"roomCode": room_code},
        {"$set": {"users": updated_users, "updatedAt": now}},
    )
    return [RoomUser(name=user["name"], language=user["language"], socketId=user.get("socketId")) for user in updated_users]


@app.post("/join", response_model=JoinResponse)
async def join_room(payload: JoinRequest, database=Depends(require_database_http)) -> JoinResponse:
    room_code = payload.room.strip() if payload.room else ""
    if not room_code:
        room_code = await _generate_unique_room_code(database)

    room = await database.rooms.find_one({"roomCode": room_code})
    current_users = room.get("users", []) if room else []

    existing_user = next((user for user in current_users if user.get("name") == payload.name), None)
    if existing_user is None and len(current_users) >= 2:
        raise HTTPException(status_code=400, detail="Room is full")

    users = await _upsert_room_user(database, room_code, payload.name, payload.language, socket_id=None)
    sanitized_users = [RoomUser(name=user.name, language=user.language) for user in users]
    return JoinResponse(roomCode=room_code, users=sanitized_users)


@app.get("/rooms/{room_code}/messages")
async def get_room_messages(room_code: str, database=Depends(require_database_http)) -> dict[str, list[dict]]:
    cursor = database.messages.find({"roomCode": room_code}).sort("createdAt", ASCENDING)
    messages: list[dict] = []
    async for document in cursor:
        messages.append(
            {
                "roomCode": document["roomCode"],
                "senderName": document["senderName"],
                "senderLanguage": document["senderLanguage"],
                "originalText": document["originalText"],
                "translatedText": document["translatedText"],
                "targetLanguage": document["targetLanguage"],
                "createdAt": document["createdAt"].isoformat() if hasattr(document["createdAt"], "isoformat") else document["createdAt"],
            }
        )
    return {"messages": messages}


@app.websocket("/ws/{room_code}")
async def websocket_room(websocket: WebSocket, room_code: str) -> None:
    if not getattr(app.state, "mongodb_available", False):
        await websocket.accept()
        await websocket.send_json(ErrorEvent(message="MongoDB is not available. Start MongoDB or fix your Atlas URI.").model_dump())
        await websocket.close(code=1011)
        return

    database = get_database()

    query_params = websocket.query_params
    name = query_params.get("name", "").strip()
    language = query_params.get("language", "").strip()

    if not name or language not in {"vi", "en"}:
        await websocket.accept()
        await websocket.send_json(ErrorEvent(message="Missing or invalid websocket identity").model_dump())
        await websocket.close(code=1008)
        return

    room = await database.rooms.find_one({"roomCode": room_code})
    if not room:
        await websocket.accept()
        await websocket.send_json(ErrorEvent(message="Room not found").model_dump())
        await websocket.close(code=1008)
        return

    current_users = room.get("users", [])
    existing_user = next((user for user in current_users if user.get("name") == name), None)
    if existing_user is None and len(manager.list_participants(room_code)) >= 2 and not manager.has_participant(room_code, name):
        await websocket.accept()
        await websocket.send_json(ErrorEvent(message="Room is full").model_dump())
        await websocket.close(code=1008)
        return

    participant = await manager.connect(room_code, websocket, name, language)
    users = await _upsert_room_user(database, room_code, name, language, socket_id=participant.socket_id)
    await manager.broadcast_room_state(room_code)

    try:
        await websocket.send_json(
            {
                "type": "room_state",
                "roomCode": room_code,
                "users": [user.model_dump(mode="json") for user in users],
                "partnerName": users[1].name if len(users) > 1 else None,
            }
        )
        while True:
            raw_message = await websocket.receive_json()
            incoming = IncomingSocketMessage(**raw_message)
            if incoming.type != "message":
                continue

            other_participant = manager.get_other_participant(room_code, incoming.senderName)
            target_language = other_participant.language if other_participant else language
            translated_text = translate_text(incoming.text, language, target_language)
            timestamp = datetime.now(timezone.utc)
            message_document = MessageDocument(
                roomCode=room_code,
                senderName=incoming.senderName,
                senderLanguage=language,
                originalText=incoming.text,
                translatedText=translated_text,
                targetLanguage=target_language,
                createdAt=timestamp,
            )
            await database.messages.insert_one(message_document.model_dump(mode="python"))

            await manager.broadcast_json(
                room_code,
                ChatMessageEvent(
                    senderName=incoming.senderName,
                    originalText=incoming.text,
                    translatedText=translated_text,
                    timestamp=timestamp.isoformat(),
                ).model_dump(mode="json"),
            )
    except WebSocketDisconnect:
        pass
    finally:
        manager.disconnect(room_code, participant.socket_id)
        remaining_users = [
            RoomUser(name=participant.name, language=participant.language, socketId=participant.socket_id)
            for participant in manager.list_participants(room_code)
        ]
        await database.rooms.update_one(
            {"roomCode": room_code},
            {"$set": {"users": [user.model_dump(mode="json") for user in remaining_users], "updatedAt": datetime.now(timezone.utc)}},
        )
        if remaining_users:
            await manager.broadcast_room_state(room_code)
