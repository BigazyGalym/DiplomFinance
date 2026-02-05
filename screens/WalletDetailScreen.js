// screens/WalletDetailScreen.js
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { API_URL } from '../utils/auth';

export default function WalletDetailScreen({ route, navigation }) {
  // Safe access to walletId
  const walletId = route?.params?.walletId;

  const [wallet, setWallet] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (walletId) fetchWallet();
  }, [walletId]);

  const fetchWallet = async () => {
    try {
      const token = await SecureStore.getItemAsync('token');
      if (!token) return;

      // Fetch wallet info
      const response = await axios.get(`${API_URL}/api/wallet/${walletId}/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setWallet(response.data);

      // Fetch transactions for this wallet
      const transRes = await axios.get(`${API_URL}/api/transaction/?wallet=${walletId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      // Sort transactions by date descending
      const sorted = transRes.data.sort(
        (a, b) => new Date(b.date + ' ' + b.time) - new Date(a.date + ' ' + a.time)
      );
      setTransactions(sorted);
    } catch (error) {
      console.error('Error fetching wallet:', error);
    } finally {
      setLoading(false);
    }
  };

  const renderTransaction = ({ item }) => {
    const isIncome = item.type === 'income';
    const dateTime = item.date + ' ' + item.time;

    return (
      <View
        style={[
          styles.transactionCard,
          { borderLeftColor: isIncome ? '#4CAF50' : '#F44336' },
          item.deleted && { opacity: 0.5 },
        ]}
      >
        <View style={styles.row}>
          <Text style={[styles.arrow, { color: isIncome ? '#4CAF50' : '#F44336' }]}>
            {isIncome ? '↑' : '↓'}
          </Text>
          <Text style={[styles.amount, { color: isIncome ? '#4CAF50' : '#F44336' }]}>
            {isIncome ? '+' : '-'}{item.amount}₸
          </Text>
        </View>
        <Text style={styles.detail}><Text style={styles.bold}>Category:</Text> {item.category || 'Unknown'}</Text>
        <Text style={styles.detail}><Text style={styles.bold}>Wallet:</Text> {item.wallet || 'Unknown'}</Text>
        <Text style={styles.detail}><Text style={styles.bold}>Date:</Text> {dateTime}</Text>
        <Text style={styles.detail}><Text style={styles.bold}>Comment:</Text> {item.comment || 'None'}</Text>
        {item.deleted && (
          <Text style={[styles.detail, { color: '#FF9800', marginTop: 5 }]}>
            This transaction was deleted
          </Text>
        )}
      </View>
    );
  };

  if (!walletId) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={{ color: '#FFF', fontSize: 16 }}>No wallet selected.</Text>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#FFCA28" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {wallet && (
        <View style={styles.balanceContainer}>
          <Text style={styles.balanceText}>Wallet Balance:</Text>
          <Text style={styles.balanceAmount}>{wallet.balance}₸</Text>
        </View>
      )}
      <FlatList
        data={transactions}
        renderItem={renderTransaction}
        keyExtractor={item => item.id.toString()}
        contentContainerStyle={{ paddingBottom: 100 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212', padding: 20 },
  balanceContainer: { marginBottom: 20, alignItems: 'center' },
  balanceText: { color: '#FFFFFF', fontSize: 18, fontWeight: '500' },
  balanceAmount: { color: '#FFCA28', fontSize: 24, fontWeight: '700', marginTop: 5 },
  transactionCard: {
    backgroundColor: '#1E1E1E',
    padding: 15,
    borderRadius: 12,
    marginBottom: 12,
    borderLeftWidth: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
    elevation: 4,
  },
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: 5 },
  arrow: { fontSize: 20, marginRight: 10 },
  amount: { fontSize: 18, fontWeight: 'bold' },
  detail: { color: '#FFF', fontSize: 14, marginTop: 2 },
  bold: { fontWeight: 'bold', color: '#B0B0B0' },
});
