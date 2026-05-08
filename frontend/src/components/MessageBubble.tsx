import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { ChatMessage } from '@/navigation/types';

function formatTime(timestamp: string): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function MessageBubble({
  message,
  isMine,
  displayText,
}: {
  message: ChatMessage;
  isMine: boolean;
  displayText: string;
}) {
  return (
    <View style={[styles.row, isMine ? styles.rowMine : styles.rowOther]}>
      <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleOther]}>
        <Text style={styles.sender}>{isMine ? 'You' : message.senderName}</Text>
        <Text style={styles.text}>{displayText}</Text>
        <Text style={styles.time}>{formatTime(message.timestamp)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    marginVertical: 6,
    flexDirection: 'row',
  },
  rowMine: {
    justifyContent: 'flex-end',
  },
  rowOther: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '82%',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleMine: {
    backgroundColor: '#2563eb',
    borderBottomRightRadius: 6,
  },
  bubbleOther: {
    backgroundColor: '#172033',
    borderBottomLeftRadius: 6,
  },
  sender: {
    color: '#bfdbfe',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 4,
  },
  text: {
    color: '#f8fafc',
    fontSize: 16,
    lineHeight: 22,
  },
  time: {
    color: '#94a3b8',
    fontSize: 11,
    marginTop: 6,
    textAlign: 'right',
  },
});
