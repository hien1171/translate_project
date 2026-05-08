import { Picker } from '@react-native-picker/picker';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { joinRoom } from '@/lib/api';
import type { RootStackParamList } from '@/navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Join'>;

export function JoinScreen({ navigation }: Props) {
  const [name, setName] = useState('');
  const [room, setRoom] = useState('');
  const [language, setLanguage] = useState<'vi' | 'en'>('vi');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleJoin = async () => {
    if (!name.trim()) {
      Alert.alert('Missing name', 'Please enter your display name.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await joinRoom({
        name: name.trim(),
        room: room.trim(),
        language,
      });

      navigation.replace('Chat', {
        roomCode: result.roomCode,
        name: name.trim(),
        language,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to join room';
      Alert.alert('Join failed', message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.container}>
        <View style={styles.hero}>
          <Text style={styles.kicker}>MVP 1.0</Text>
          <Text style={styles.title}>Translation chat for two people</Text>
          <Text style={styles.subtitle}>Pick your name, choose a room, and start chatting across languages.</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Name</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Your name"
            placeholderTextColor="#64748b"
            style={styles.input}
            autoCapitalize="words"
          />

          <Text style={styles.label}>Room</Text>
          <TextInput
            value={room}
            onChangeText={setRoom}
            placeholder="Leave empty to create a random room"
            placeholderTextColor="#64748b"
            style={styles.input}
            autoCapitalize="characters"
          />

          <Text style={styles.label}>Language</Text>
          <View style={styles.pickerWrap}>
            <Picker selectedValue={language} onValueChange={(value) => setLanguage(value)} dropdownIconColor="#e2e8f0">
              <Picker.Item label="Vietnamese (vi)" value="vi" />
              <Picker.Item label="English (en)" value="en" />
            </Picker>
          </View>

          <Pressable onPress={handleJoin} style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}>
            <Text style={styles.buttonText}>{isSubmitting ? 'Joining...' : 'Join'}</Text>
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
    paddingHorizontal: 20,
    paddingTop: 18,
  },
  hero: {
    marginBottom: 20,
  },
  kicker: {
    color: '#60a5fa',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.6,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  title: {
    color: '#f8fafc',
    fontSize: 32,
    fontWeight: '800',
    lineHeight: 38,
  },
  subtitle: {
    color: '#94a3b8',
    fontSize: 15,
    lineHeight: 22,
    marginTop: 10,
  },
  card: {
    backgroundColor: '#11182b',
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  label: {
    color: '#cbd5e1',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
    marginTop: 14,
  },
  input: {
    backgroundColor: '#0b1224',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#243047',
    color: '#f8fafc',
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 16,
  },
  pickerWrap: {
    backgroundColor: '#0b1224',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#243047',
    overflow: 'hidden',
  },
  button: {
    backgroundColor: '#2563eb',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    marginTop: 22,
  },
  buttonPressed: {
    opacity: 0.86,
    transform: [{ scale: 0.99 }],
  },
  buttonText: {
    color: '#eff6ff',
    fontSize: 16,
    fontWeight: '800',
  },
});
