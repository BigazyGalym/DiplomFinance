// utils/auth.js
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

const BACKEND_PORT = '8000';
const ENV_API_URL = process.env.EXPO_PUBLIC_API_URL?.trim();

const stripTrailingSlash = (url) => url.replace(/\/+$/, '');

const getHostFromExpo = () => {
  const hostUri =
    Constants.expoConfig?.hostUri ||
    Constants.manifest2?.extra?.expoGo?.debuggerHost ||
    Constants.manifest?.debuggerHost;

  if (!hostUri) return null;
  return hostUri.split(':')[0];
};

const FALLBACK_HOST = Platform.OS === 'android' ? '10.0.2.2' : 'localhost';
const expoHost = getHostFromExpo();
const expoHostApiUrl = expoHost ? `http://${expoHost}:${BACKEND_PORT}` : '';
const envApiUrl = ENV_API_URL ? stripTrailingSlash(ENV_API_URL) : '';
const defaultApiUrl = `http://${FALLBACK_HOST}:${BACKEND_PORT}`;

// API base URL:
// 1) EXPO_PUBLIC_API_URL from .env
// 2) Expo debug host (auto adapts when local IP changes across networks)
// 3) emulator/localhost fallback
export const API_URL = stripTrailingSlash(envApiUrl || expoHostApiUrl || defaultApiUrl);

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
