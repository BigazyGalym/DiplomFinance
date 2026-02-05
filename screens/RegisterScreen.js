// screens/RegisterScreen.js
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import * as LocalAuthentication from 'expo-local-authentication';

export default function RegisterScreen({ navigation }) {
  const { t, i18n } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const API_URL = 'http://10.128.0.31:8000/api/register/';


  const handleRegister = async () => {
    if (!email || !password || !confirmPassword) {
      Alert.alert(t('error'), t('allFieldsRequired'));
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert(t('passwordsDoNotMatch'));
      return;
    }
    if (!/\S+@\S+\.\S+/.test(email)) {
      Alert.alert(t('invalidEmail'));
      return;
    }
    try {
      const response = await axios.post(
        API_URL,
        { email, password },
        { headers: { 'Content-Type': 'application/json' } }
      );
      await SecureStore.setItemAsync('access_token', response.data.access);
      await SecureStore.setItemAsync('refresh_token', response.data.refresh);
      navigation.navigate('Main');
      const compatible = await LocalAuthentication.hasHardwareAsync();
      if (compatible) {
        Alert.alert(t('Enable Biometrics'), t('Do you want to enable biometric login?'), [
          { text: t('No') },
          {
            text: t('Yes'),
            onPress: async () => {
              const result = await LocalAuthentication.authenticateAsync();
              if (result.success) {
                await SecureStore.setItemAsync('biometricsEnabled', 'true');
              }
            },
          },
        ]);
      }
    } catch (error) {
      console.error('Registration error:', error.response?.data, error.message);
      Alert.alert(t('registrationFailed'), error.response?.data?.message || error.message);
    }
  };

  const changeLanguage = (lng) => {
    i18n.changeLanguage(lng);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t('createAccount')}</Text>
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
      <TextInput
        style={styles.input}
        placeholder={t('confirmPassword')}
        placeholderTextColor="#B0B0B0"
        secureTextEntry
        value={confirmPassword}
        onChangeText={setConfirmPassword}
      />
      <TouchableOpacity style={styles.button} onPress={handleRegister}>
        <Text style={styles.buttonText}>{t('signUp')}</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={() => navigation.navigate('Login')}>
        <Text style={styles.link}>{t('alreadyHave')}</Text>
      </TouchableOpacity>
      <Text style={styles.or}>{t('orContinue')}</Text>
      <View style={styles.social}>
        <TouchableOpacity style={styles.socialButton}>
          <Text style={styles.socialText}>G</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.socialButton}>
          <Text style={styles.socialText}>F</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.socialButton}>
          <Text style={styles.socialText}>A</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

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
  button: {
    backgroundColor: '#4CAF50',
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginVertical: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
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
  or: {
    color: '#B0B0B0',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 15,
  },
  social: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 15,
  },
  socialButton: {
    backgroundColor: '#2A2A2A',
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
  },
  socialText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '500',
  },
});