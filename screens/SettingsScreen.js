// screens/SettingsScreen.js
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  Image,
  Platform,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import * as SecureStore from 'expo-secure-store';
import axios from 'axios';
import { getAccessToken } from '../utils/auth';
import { LinearGradient } from 'expo-linear-gradient';

const API_URL = 'http://10.128.0.31:8000';

export default function SettingsScreen({ navigation }) {
  const { t, i18n } = useTranslation();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [currentLanguage, setCurrentLanguage] = useState(i18n.language); // <- Мұнда state қостық

  const changeLanguage = async (lng) => {
    try {
      await i18n.changeLanguage(lng);
      setCurrentLanguage(lng); // <- компонентті қайта рендерлеу үшін
    } catch (err) {
      console.error('Language change error:', err);
    }
  };

  const logout = async () => {
    Alert.alert(
      t('Logout'),
      t('Are you sure you want to logout?'),
      [
        { text: t('Cancel'), style: 'cancel' },
        {
          text: t('Logout'),
          style: 'destructive',
          onPress: async () => {
            await SecureStore.deleteItemAsync('token');
            await SecureStore.deleteItemAsync('refresh_token');
            await SecureStore.deleteItemAsync('biometricsEnabled');
            navigation.reset({
              index: 0,
              routes: [{ name: 'Intro' }],
            });
          },
        },
      ]
    );
  };

  const getFullMediaUrl = (path) => {
    if (!path) return null;
    const host = Platform.OS === 'android' ? '10.0.2.2:8000' : '10.128.0.31:8000';
    return path.startsWith('http') ? path : `http://${host}${path}`;
  };

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const token = await getAccessToken();
        if (!token) return;

        const res = await axios.get(`${API_URL}/api/user/`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        setFirstName(res.data.first_name || '');
        setLastName(res.data.last_name || '');
        setProfilePhoto(getFullMediaUrl(res.data.profile_photo));
      } catch (error) {
        console.error('Fetch user error:', error);
        Alert.alert(t('Error'), t('Failed to fetch user data'));
      }
    };

    fetchUser();
  }, [currentLanguage]); // <- тіл өзгергенде қайта шақырамыз, егер қажет болса

  const openNotifications = () =>
    Alert.alert(t('Notifications'), t('Notification settings coming soon'));
  const openCurrency = () =>
    Alert.alert(t('Default currency'), t('Currency settings coming soon'));

  return (
    <ScrollView style={styles.container}>
      <LinearGradient
        colors={['#2196F3', '#21CBF3']}
        style={styles.header}
        start={[0, 0]}
        end={[1, 1]}
      >
        <View style={styles.profileRow}>
          {profilePhoto ? (
            <Image
              source={{ uri: profilePhoto }}
              style={styles.avatar}
              onError={(e) => console.error('Image load error:', e.nativeEvent.error)}
            />
          ) : (
            <View style={styles.photoPlaceholder}>
              <Text style={styles.placeholderText}>{t('Upload Photo')}</Text>
            </View>
          )}
          <Text style={styles.profile}>{firstName} {lastName}</Text>
        </View>
      </LinearGradient>

      <View style={styles.langSelector}>
        <TouchableOpacity onPress={() => changeLanguage('en')} style={styles.langBtn}>
          <Text style={[styles.langText, currentLanguage === 'en' && { fontWeight: 'bold' }]}>EN</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => changeLanguage('ru')} style={styles.langBtn}>
          <Text style={[styles.langText, currentLanguage === 'ru' && { fontWeight: 'bold' }]}>RU</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => changeLanguage('kz')} style={styles.langBtn}>
          <Text style={[styles.langText, currentLanguage === 'kz' && { fontWeight: 'bold' }]}>KZ</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <TouchableOpacity onPress={() => navigation.navigate('Profile')}>
          <Text style={styles.option}>{t('Profile')}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <TouchableOpacity onPress={openCurrency}>
          <Text style={styles.option}>{t('Default currency')}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <TouchableOpacity onPress={openNotifications}>
          <Text style={styles.option}>{t('Notifications')}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <TouchableOpacity onPress={() => navigation.navigate('Security')}>
          <Text style={styles.option}>{t('Password code and Face ID')}</Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.card, { backgroundColor: '#F44336' }]}>
        <TouchableOpacity onPress={logout}>
          <Text style={[styles.option, { color: '#FFF', textAlign: 'center' }]}>{t('Logout')}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212', padding: 20 },
  header: { borderRadius: 12, padding: 20, marginBottom: 20 },
  profileRow: { flexDirection: 'row', alignItems: 'center' },
  avatar: { width: 80, height: 80, borderRadius: 40, marginRight: 15 },
  photoPlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#2A2A2A',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  placeholderText: { color: '#FFF', fontSize: 12 },
  profile: { color: '#FFF', fontSize: 22, fontWeight: '700' },
  langSelector: { flexDirection: 'row', justifyContent: 'center', marginBottom: 20 },
  langBtn: { backgroundColor: '#1E1E1E', paddingVertical: 8, paddingHorizontal: 15, borderRadius: 10, marginHorizontal: 5 },
  langText: { color: '#FFF', fontWeight: '600' },
  card: { backgroundColor: '#1E1E1E', padding: 15, borderRadius: 12, marginVertical: 8 },
  option: { color: '#FFF', fontSize: 18 },
});
