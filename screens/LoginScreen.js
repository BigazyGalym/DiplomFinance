import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import * as LocalAuthentication from 'expo-local-authentication';

import api, { API_URL } from '../services/api';

export default function LoginScreen({ navigation }) {
  const { t } = useTranslation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    attemptBiometricLogin();
  }, []);

  /* ===============================
     BIOMETRIC LOGIN
  ================================ */
  const attemptBiometricLogin = async () => {
    try {
      const enabled = await SecureStore.getItemAsync('biometricsEnabled');
      if (enabled !== 'true') return;

      const compatible = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!compatible || !enrolled) return;

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: t('Log in with biometrics'),
      });

      if (!result.success) return;

      // 🔐 Server-side token validation
      await api.get('finance/');

      navigation.reset({
        index: 0,
        routes: [{ name: 'Main' }],
      });
    } catch (error) {
      // Token invalid → clear storage
      await SecureStore.deleteItemAsync('token');
      await SecureStore.deleteItemAsync('refresh_token');
    }
  };

  /* ===============================
     EMAIL + PASSWORD LOGIN
  ================================ */
  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert(t('error'), t('allFieldsRequired'));
      return;
    }

    if (!/\S+@\S+\.\S+/.test(email)) {
      Alert.alert(t('error'), t('invalidEmail'));
      return;
    }

    try {
      setLoading(true);

      const response = await axios.post(
        `${API_URL}/api/login/`,
        { email, password },
        { headers: { 'Content-Type': 'application/json' } }
      );

      // ✅ SAVE TOKENS (STANDARD)
      await SecureStore.setItemAsync('token', response.data.access);
      await SecureStore.setItemAsync('refresh_token', response.data.refresh);

      navigation.reset({
        index: 0,
        routes: [{ name: 'Main' }],
      });

      // 🔐 Ask to enable biometrics
      const compatible = await LocalAuthentication.hasHardwareAsync();
      if (compatible) {
        Alert.alert(
          t('Enable Biometrics'),
          t('Do you want to enable biometric login?'),
          [
            { text: t('No') },
            {
              text: t('Yes'),
              onPress: async () => {
                const result =
                  await LocalAuthentication.authenticateAsync();
                if (result.success) {
                  await SecureStore.setItemAsync(
                    'biometricsEnabled',
                    'true'
                  );
                }
              },
            },
          ]
        );
      }
    } catch (error) {
      Alert.alert(
        t('loginFailed'),
        error.response?.data?.detail || error.message
      );
    } finally {
      setLoading(false);
    }
  };

  /* ===============================
     UI
  ================================ */
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t('login')}</Text>
      <Text style={styles.subtitle}>{t('welcome')}</Text>

      <TextInput
        style={styles.input}
        placeholder={t('email')}
        placeholderTextColor="#B0B0B0"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
      />

      <TextInput
        style={styles.input}
        placeholder={t('password')}
        placeholderTextColor="#B0B0B0"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />

      <TouchableOpacity>
        <Text style={styles.forgot}>{t('forgotPassword')}</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.button}
        onPress={handleLogin}
        disabled={loading}
      >
        <Text style={styles.buttonText}>
          {loading ? t('loading') : t('signIn')}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={() => navigation.navigate('Register')}>
        <Text style={styles.link}>{t('createNew')}</Text>
      </TouchableOpacity>
    </View>
  );
}

/* ===============================
   STYLES
================================ */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
    padding: 20,
    justifyContent: 'center',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '700',
    marginBottom: 10,
    textAlign: 'center',
  },
  subtitle: {
    color: '#B0B0B0',
    fontSize: 16,
    marginBottom: 20,
    textAlign: 'center',
    lineHeight: 24,
  },
  input: {
    backgroundColor: '#2A2A2A',
    color: '#FFFFFF',
    padding: 15,
    borderRadius: 12,
    marginVertical: 10,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  forgot: {
    color: '#007BFF',
    fontSize: 14,
    textAlign: 'right',
    marginBottom: 15,
  },
  button: {
    backgroundColor: '#4CAF50',
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginVertical: 20,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '600',
  },
  link: {
    color: '#007BFF',
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 15,
  },
});
