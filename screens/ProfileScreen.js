// screens/ProfileScreen.js
import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Image, Alert, ScrollView } from 'react-native';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import * as ImagePicker from 'expo-image-picker';
import { getAccessToken, API_URL } from '../utils/auth';

export default function ProfileScreen() {
  const { t } = useTranslation();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [profilePhoto, setProfilePhoto] = useState(null);

  useEffect(() => {
    fetchUserData();
  }, []);

  const fetchUserData = async () => {
    try {
      const token = await getAccessToken();
      const response = await axios.get(`${API_URL}/api/user/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = response.data;
      setFirstName(data.first_name || '');
      setLastName(data.last_name || '');
      setPhone(data.phone || '');
      setEmail(data.email || '');

      // Полный URL для аватарки
      if (data.profile_photo) {
        const photoUrl = data.profile_photo.startsWith('http')
          ? data.profile_photo
          : `${API_URL}${data.profile_photo}`;
        console.log('Profile photo URL:', photoUrl); // Debug log
        setProfilePhoto(photoUrl);
      } else {
        setProfilePhoto(null);
      }
    } catch (error) {
      console.error('Fetch user error:', error);
      Alert.alert(t('Error'), 'Failed to fetch user data.');
    }
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      uploadPhoto(result.assets[0].uri);
    }
  };

  const uploadPhoto = async (uri) => {
    try {
      const token = await getAccessToken();
      const formData = new FormData();
      formData.append('profile_photo', {
        uri,
        name: 'photo.jpg',
        type: 'image/jpeg',
      });

      const response = await axios.patch(`${API_URL}/api/user/`, formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data',
        },
      });

      const newPhotoUrl = response.data.profile_photo.startsWith('http')
        ? response.data.profile_photo
        : `${API_URL}${response.data.profile_photo}`;
      console.log('Uploaded photo URL:', newPhotoUrl);
      setProfilePhoto(newPhotoUrl);
    } catch (error) {
      console.error('Upload photo error:', error.response?.data || error);
      Alert.alert(t('Error'), t('Failed to upload photo'));
    }
  };

  const handleSave = async () => {
    try {
      const token = await getAccessToken();
      await axios.patch(
        `${API_URL}/api/user/`,
        {
          first_name: firstName,
          last_name: lastName,
          phone,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      Alert.alert(t('Success'), 'Profile updated');
    } catch (error) {
      console.error('Save profile error:', error);
      Alert.alert(t('Error'), t('Failed to save changes'));
    }
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>{t('Profile')}</Text>

      <TouchableOpacity onPress={pickImage}>
        {profilePhoto ? (
          <Image
            source={{ uri: profilePhoto }}
            style={styles.photo}
            resizeMode="cover"
            onError={(e) => console.error('Image load error:', e.nativeEvent.error)}
          />
        ) : (
          <View style={styles.photoPlaceholder}>
            <Text style={styles.placeholderText}>{t('Upload Photo')}</Text>
          </View>
        )}
      </TouchableOpacity>

      <TextInput
        style={styles.input}
        placeholder={t('First Name')}
        placeholderTextColor="#B0B0B0"
        value={firstName}
        onChangeText={setFirstName}
      />

      <TextInput
        style={styles.input}
        placeholder={t('Last Name')}
        placeholderTextColor="#B0B0B0"
        value={lastName}
        onChangeText={setLastName}
      />

      <TextInput
        style={styles.input}
        placeholder={t('Phone Number')}
        placeholderTextColor="#B0B0B0"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
      />

      <Text style={styles.email}>{t('Email')}: {email}</Text>

      <TouchableOpacity style={styles.button} onPress={handleSave}>
        <Text style={styles.buttonText}>{t('Save Changes')}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
    padding: 20,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '700',
    marginBottom: 20,
    textAlign: 'center',
  },
  photo: {
    width: 150,
    height: 150,
    borderRadius: 75,
    alignSelf: 'center',
    marginBottom: 20,
  },
  photoPlaceholder: {
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: '#2A2A2A',
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: 20,
  },
  placeholderText: {
    color: '#FFFFFF',
    fontSize: 16,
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
  email: {
    color: '#FFFFFF',
    fontSize: 16,
    marginVertical: 10,
  },
  button: {
    backgroundColor: '#4CAF50',
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 20,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '600',
  },
});
