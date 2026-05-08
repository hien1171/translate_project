from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


LanguageCode = Literal["vi", "en"]


class JoinRequest(BaseModel):
    name: str = Field(min_length=1, max_length=64)
    room: str | None = Field(default=None, max_length=32)
    language: LanguageCode


class RoomUser(BaseModel):
    name: str
    language: LanguageCode
    socketId: str | None = None


class RoomDocument(BaseModel):
    roomCode: str
    users: list[RoomUser] = Field(default_factory=list)
    createdAt: datetime
    updatedAt: datetime


class JoinResponse(BaseModel):
    roomCode: str
    users: list[RoomUser]


class MessageDocument(BaseModel):
    roomCode: str
    senderName: str
    senderLanguage: LanguageCode
    originalText: str
    translatedText: str
    targetLanguage: LanguageCode
    createdAt: datetime


class ChatMessageEvent(BaseModel):
    type: str = "message"
    senderName: str
    originalText: str
    translatedText: str
    timestamp: str


class RoomStateEvent(BaseModel):
    type: str = "room_state"
    roomCode: str
    users: list[RoomUser]
    partnerName: str | None = None


class IncomingSocketMessage(BaseModel):
    type: str
    senderName: str
    text: str


class ErrorEvent(BaseModel):
    type: str = "error"
    message: str
