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
const isLocalUrl = (url) =>
  !url ||
  url.includes('localhost') ||
  url.includes('127.0.0.1') ||
  url.includes('10.0.2.2') ||
  /^http:\/\/\d+\.\d+\.\d+\.\d+/.test(url);

const expoHost = getHostFromExpo();
const expoHostApiUrl = expoHost ? `http://${expoHost}:${BACKEND_PORT}` : '';
const envApiUrl = ENV_API_URL ? stripTrailingSlash(ENV_API_URL) : '';
const defaultApiUrl = `http://${FALLBACK_HOST}:${BACKEND_PORT}`;

// API base URL resolution:
// 1) If EXPO_PUBLIC_API_URL is a production remote URL (https://...), use it.
// 2) If in local dev (Expo Go/Dev Client), dynamically use the active Expo host IP.
// 3) Fallback to EXPO_PUBLIC_API_URL or Android emulator/localhost default.
let chosenUrl = '';
if (envApiUrl && !isLocalUrl(envApiUrl)) {
  chosenUrl = envApiUrl;
} else if (expoHostApiUrl) {
  chosenUrl = expoHostApiUrl;
} else if (envApiUrl) {
  chosenUrl = envApiUrl;
} else {
  chosenUrl = defaultApiUrl;
}

export const API_URL = stripTrailingSlash(chosenUrl);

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
