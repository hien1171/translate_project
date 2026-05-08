export type LanguageCode = 'vi' | 'en';

export type RootStackParamList = {
  Join: undefined;
  Chat: {
    roomCode: string;
    name: string;
    language: LanguageCode;
  };
};

export type RoomUser = {
  name: string;
  language: LanguageCode;
  socketId?: string | null;
};

export type JoinResponse = {
  roomCode: string;
  users: RoomUser[];
};

export type ChatMessage = {
  type: 'message';
  senderName: string;
  originalText: string;
  translatedText: string;
  timestamp: string;
};

export type RoomStateEvent = {
  type: 'room_state';
  roomCode: string;
  users: RoomUser[];
  partnerName?: string | null;
};
