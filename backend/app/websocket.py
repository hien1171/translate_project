from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from uuid import uuid4

from fastapi import WebSocket

from .models import RoomStateEvent, RoomUser


@dataclass
class SocketParticipant:
    websocket: WebSocket
    name: str
    language: str
    socket_id: str


class RoomConnectionManager:
    def __init__(self) -> None:
        self.rooms: dict[str, list[SocketParticipant]] = {}

    def list_participants(self, room_code: str) -> list[SocketParticipant]:
        return list(self.rooms.get(room_code, []))

    def room_size(self, room_code: str) -> int:
        return len(self.rooms.get(room_code, []))

    def has_participant(self, room_code: str, name: str) -> bool:
        return any(participant.name == name for participant in self.rooms.get(room_code, []))

    async def connect(self, room_code: str, websocket: WebSocket, name: str, language: str) -> SocketParticipant:
        await websocket.accept()

        participant = SocketParticipant(
            websocket=websocket,
            name=name,
            language=language,
            socket_id=str(uuid4()),
        )

        participants = self.rooms.setdefault(room_code, [])
        participants = [existing for existing in participants if existing.name != name]
        participants.append(participant)
        self.rooms[room_code] = participants
        return participant

    def disconnect(self, room_code: str, socket_id: str) -> None:
        participants = self.rooms.get(room_code, [])
        participants = [participant for participant in participants if participant.socket_id != socket_id]
        if participants:
            self.rooms[room_code] = participants
        elif room_code in self.rooms:
            del self.rooms[room_code]

    def get_other_participant(self, room_code: str, sender_name: str) -> SocketParticipant | None:
        for participant in self.rooms.get(room_code, []):
            if participant.name != sender_name:
                return participant
        return None

    def get_users(self, room_code: str) -> list[RoomUser]:
        return [RoomUser(name=participant.name, language=participant.language, socketId=participant.socket_id) for participant in self.rooms.get(room_code, [])]

    async def broadcast_json(self, room_code: str, payload: dict) -> None:
        participants = self.rooms.get(room_code, [])
        dead_participants: list[SocketParticipant] = []
        for participant in participants:
            try:
                await participant.websocket.send_json(payload)
            except Exception:
                dead_participants.append(participant)
        for participant in dead_participants:
            self.disconnect(room_code, participant.socket_id)

    async def broadcast_room_state(self, room_code: str) -> None:
        users = self.get_users(room_code)
        state_payload = RoomStateEvent(
            roomCode=room_code,
            users=users,
            partnerName=users[1].name if len(users) > 1 else None,
        ).model_dump(mode="json")
        await self.broadcast_json(room_code, state_payload)

    def make_timestamp(self) -> str:
        return datetime.now(timezone.utc).isoformat()
