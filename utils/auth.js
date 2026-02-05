// utils/auth.js
import * as SecureStore from 'expo-secure-store';

// API базалық URL
export const API_URL = 'http://10.128.0.31:8000'; // Өз серверіңнің IP немесе домені

// Токен алу (async)
export const getAccessToken = async () => {
  try {
    const token = await SecureStore.getItemAsync('token'); // token бұрын LoginScreen-де сақталған
    return token;
  } catch (err) {
    console.error('Error getting access token:', err);
    return null;
  }
};
