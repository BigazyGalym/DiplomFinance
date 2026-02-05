// screens/SecurityScreen.js
import React, { useState, useEffect } from 'react';
import { View, Text, Switch, StyleSheet, Alert } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
export default function SecurityScreen() {
  const [isBiometricsEnabled, setIsBiometricsEnabled] = useState(false);
  const [isSupported, setIsSupported] = useState(false);
  useEffect(() => {
    (async () => {
      const compatible = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      setIsSupported(compatible && enrolled);
      const enabled = await SecureStore.getItemAsync('biometricsEnabled');
      setIsBiometricsEnabled(enabled === 'true');
    })();
  }, []);
  const toggleBiometrics = async (value) => {
    if (value) {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Confirm your identity to enable biometrics',
      });
      if (result.success) {
        await SecureStore.setItemAsync('biometricsEnabled', 'true');
        setIsBiometricsEnabled(true);
      } else {
        Alert.alert('Authentication failed');
      }
    } else {
      await SecureStore.deleteItemAsync('biometricsEnabled');
      setIsBiometricsEnabled(false);
    }
  };
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Security Settings</Text>
      <View style={styles.row}>
        <Text style={styles.label}>Enable Biometrics (Face ID / Fingerprint)</Text>
        <Switch
          value={isBiometricsEnabled}
          onValueChange={toggleBiometrics}
          disabled={!isSupported}
        />
      </View>
      {!isSupported && <Text style={styles.warning}>Biometrics not supported or not enrolled on this device.</Text>}
    </View>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212', padding: 20 },
  title: { color: '#FFF', fontSize: 24, marginBottom: 20 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 10 },
  label: { color: '#FFF', fontSize: 18, flex: 1 },
  warning: { color: '#FFCA28', marginTop: 10 },
});