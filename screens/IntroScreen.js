// screens/IntroScreen.js
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image } from 'react-native';
import { useTranslation } from 'react-i18next';

export default function IntroScreen({ navigation }) {
  const { t, i18n } = useTranslation();
  const changeLanguage = (lng) => {
    i18n.changeLanguage(lng);
  };
  return (
    <View style={styles.container}>
      <Image source={require('../assets/intro-illustration.png')} style={styles.illustration} />
      <Text style={styles.title}>{t('manageFinances')}</Text>
      <Text style={styles.subtitle}>{t('trackIncome')}</Text>
      <TouchableOpacity style={styles.button} onPress={() => navigation.navigate('Login')}>
        <Text style={styles.buttonText}>{t('login')}</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={() => navigation.navigate('Register')}>
        <Text style={styles.link}>{t('register')}</Text>
      </TouchableOpacity>
      <View style={styles.langSelector}>
        <TouchableOpacity style={styles.langButton} onPress={() => changeLanguage('en')}>
          <Text style={styles.langText}>En</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.langButton} onPress={() => changeLanguage('ru')}>
          <Text style={styles.langText}>Ru</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.langButton} onPress={() => changeLanguage('kz')}>
          <Text style={styles.langText}>Kz</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#121212',
    padding: 20,
  },
  illustration: {
    width: 220,
    height: 220,
    resizeMode: 'contain',
    marginBottom: 20,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 10,
    letterSpacing: 0.5,
  },
  subtitle: {
    color: '#B0B0B0',
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 30,
    lineHeight: 24,
  },
  button: {
    backgroundColor: '#4CAF50',
    paddingVertical: 15,
    paddingHorizontal: 30,
    borderRadius: 12,
    width: '85%',
    alignItems: 'center',
    marginBottom: 15,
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
    fontWeight: '500',
    marginVertical: 10,
  },
  langSelector: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '60%',
    marginTop: 20,
  },
  langButton: {
    backgroundColor: '#2A2A2A',
    paddingVertical: 8,
    paddingHorizontal: 15,
    borderRadius: 8,
  },
  langText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '500',
  },
});