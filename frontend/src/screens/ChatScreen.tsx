import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { MessageBubble } from '@/components/MessageBubble';
import { buildSocketUrl, fetchRoomMessages, parseSocketEvent } from '@/lib/api';
import type { ChatMessage, RootStackParamList, RoomStateEvent } from '@/navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Chat'>;

export function ChatScreen({ route }: Props) {
  const { roomCode, name, language } = route.params;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [partnerName, setPartnerName] = useState<string | null>(null);
  const [inputText, setInputText] = useState('');
  const [isConnected, setIsConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const headerPartnerLabel = useMemo(() => partnerName ?? 'Waiting...', [partnerName]);

  useEffect(() => {
    let active = true;
    fetchRoomMessages(roomCode)
      .then((history) => {
        if (active) {
          setMessages(history);
        }
      })
      .catch(() => {
        if (active) {
          setMessages([]);
        }
      });

    return () => {
      active = false;
    };
  }, [roomCode]);

  useEffect(() => {
    const socket = new WebSocket(buildSocketUrl(roomCode, { name, language }));
    wsRef.current = socket;

    socket.onopen = () => setIsConnected(true);
    socket.onclose = () => setIsConnected(false);
    socket.onerror = () => setIsConnected(false);
    socket.onmessage = (event) => {
      const payload = parseSocketEvent(event.data);
      if (!payload) {
        return;
      }

      if (payload.type === 'message') {
        setMessages((current) => [...current, payload]);
        return;
      }

      if (payload.type === 'room_state') {
        const roomState = payload as RoomStateEvent;
        setPartnerName(roomState.users.find((user) => user.name !== name)?.name ?? null);
        return;
      }

      if (payload.type === 'error') {
        Alert.alert('Room error', payload.message);
      }
    };

    return () => {
      socket.close();
      wsRef.current = null;
    };
  }, [language, name, roomCode]);

  useEffect(() => {
    listRef.current?.scrollToEnd({ animated: true });
  }, [messages.length]);

  const handleSend = () => {
    const text = inputText.trim();
    if (!text) {
      return;
    }

    const socket = wsRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      Alert.alert('Disconnected', 'WebSocket is not ready yet.');
      return;
    }

    socket.send(
      JSON.stringify({
        type: 'message',
        senderName: name,
        text,
      })
    );
    setInputText('');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 0}
        style={styles.container}
      >
        <View style={styles.topCard}>
          <Text style={styles.roomCode}>Room {roomCode}</Text>
          <Text style={styles.meta}>You: {name}</Text>
          <Text style={styles.meta}>Partner: {headerPartnerLabel}</Text>
          <Text style={[styles.status, isConnected ? styles.statusOn : styles.statusOff]}>
            {isConnected ? 'Connected' : 'Connecting...'}
          </Text>
        </View>

        <View style={styles.messagesCard}>
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item, index) => `${item.timestamp}-${item.senderName}-${index}`}
            renderItem={({ item }) => {
              const isMine = item.senderName === name;
              const displayText = isMine ? item.originalText : item.translatedText;
              return <MessageBubble message={item} isMine={isMine} displayText={displayText} />;
            }}
            contentContainerStyle={styles.messagesContent}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
            ListEmptyComponent={<Text style={styles.empty}>No messages yet. Start the conversation.</Text>}
          />
        </View>

        <View style={styles.composer}>
          <TextInput
            value={inputText}
            onChangeText={setInputText}
            placeholder="Type a message"
            placeholderTextColor="#64748b"
            style={styles.input}
            multiline
          />
          <Pressable onPress={handleSend} style={({ pressed }) => [styles.sendButton, pressed && styles.buttonPressed]}>
            <Text style={styles.sendText}>Send</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0b1020',
  },
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
  },
  topCard: {
    backgroundColor: '#11182b',
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginBottom: 12,
  },
  roomCode: {
    color: '#f8fafc',
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 10,
  },
  meta: {
    color: '#cbd5e1',
    fontSize: 14,
    marginBottom: 4,
  },
  status: {
    marginTop: 10,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  statusOn: {
    backgroundColor: '#0f2f1e',
    color: '#86efac',
  },
  statusOff: {
    backgroundColor: '#2a1c1c',
    color: '#fda4af',
  },
  messagesCard: {
    flex: 1,
    backgroundColor: '#0f1527',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#1e293b',
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 4,
  },
  messagesContent: {
    paddingVertical: 4,
  },
  empty: {
    color: '#64748b',
    textAlign: 'center',
    marginTop: 36,
    fontSize: 14,
  },
  composer: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
    alignItems: 'flex-end',
  },
  input: {
    flex: 1,
    minHeight: 54,
    maxHeight: 120,
    backgroundColor: '#11182b',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#243047',
    color: '#f8fafc',
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 16,
  },
  sendButton: {
    minWidth: 80,
    minHeight: 54,
    borderRadius: 18,
    backgroundColor: '#2563eb',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  sendText: {
    color: '#eff6ff',
    fontSize: 16,
    fontWeight: '800',
  },
  buttonPressed: {
    opacity: 0.88,
  },
});
