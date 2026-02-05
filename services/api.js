// utils/api.js
import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { Alert } from 'react-native';

export const API_URL = 'http://10.128.0.31:8000';

const api = axios.create({
  baseURL: `${API_URL}/api/`,
  timeout: 10000,
});

/* ==============================
   REQUEST INTERCEPTOR
================================ */
api.interceptors.request.use(
  async (config) => {
    const token = await SecureStore.getItemAsync('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

/* ==============================
   RESPONSE INTERCEPTOR (REFRESH)
================================ */
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Тек 401 және retry жоқ болса refresh жасау
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refresh = await SecureStore.getItemAsync('refresh_token');
        if (!refresh) {
          Alert.alert('Session expired', 'Please log in again.');
          return Promise.reject(error);
        }

        // Refresh token арқылы жаңа access token алу
        const res = await axios.post(
          `${API_URL}/api/token/refresh/`,
          { refresh }
        );

        // Жаңа токенді сақтау
        await SecureStore.setItemAsync('token', res.data.access);

        // Original сұранысқа жаңа токенді қосу
        originalRequest.headers.Authorization = `Bearer ${res.data.access}`;

        // Сұранысты қайта жіберу
        return api(originalRequest);
      } catch (e) {
        console.error('Refresh token failed:', e.response?.data || e.message);
        Alert.alert('Session expired', 'Please log in again.');
        return Promise.reject(e);
      }
    }

    return Promise.reject(error);
  }
);

export default api;
