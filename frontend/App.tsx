import 'react-native-gesture-handler';

import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import React from 'react';

import { JoinScreen } from '@/screens/JoinScreen';
import { ChatScreen } from '@/screens/ChatScreen';
import type { RootStackParamList } from '@/navigation/types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function App() {
  return (
    <NavigationContainer>
      <StatusBar style="light" />
      <Stack.Navigator
        initialRouteName="Join"
        screenOptions={{
          headerStyle: { backgroundColor: '#0f172a' },
          headerTintColor: '#f8fafc',
          contentStyle: { backgroundColor: '#0b1020' },
        }}
      >
        <Stack.Screen name="Join" component={JoinScreen} options={{ title: 'Translation Chat' }} />
        <Stack.Screen name="Chat" component={ChatScreen} options={{ title: 'Room' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
