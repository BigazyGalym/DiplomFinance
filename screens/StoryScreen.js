import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, RefreshControl, TouchableOpacity, Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { API_URL } from '../utils/auth';
export default function StoryScreen() {
const { t } = useTranslation();
const [transactions, setTransactions] = useState([]);
const [filteredTransactions, setFilteredTransactions] = useState([]);
const [refreshing, setRefreshing] = useState(false);
const [filterMode, setFilterMode] = useState('ALL'); // ALL, INCOME, EXPENSE
const [dateFilter, setDateFilter] = useState('ALL'); // ALL, TODAY, WEEK, MONTH
const [categoryFilter, setCategoryFilter] = useState('ALL'); // ALL or category name
useEffect(() => {
fetchTransactions();
  }, []);
useEffect(() => {
  // Apply filter
  let filtered = transactions;
  if (filterMode === 'INCOME') {
    filtered = transactions.filter(t => t.type === 'income');
  } else if (filterMode === 'EXPENSE') {
    filtered = transactions.filter(t => t.type === 'expense');
  }
  // Filter by category
  if (categoryFilter !== 'ALL') {
    filtered = filtered.filter(t => t.category === categoryFilter);
  }
  // Filter by date range
  if (dateFilter !== 'ALL') {
    const now = new Date();
    let startDate;
    if (dateFilter === 'TODAY') {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    } else if (dateFilter === 'WEEK') {
      startDate = new Date(now);
      startDate.setDate(startDate.getDate() - 7);
    } else if (dateFilter === 'MONTH') {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    }
    if (startDate) {
      filtered = filtered.filter(t => {
        const txDate = new Date(t.date);
        return txDate >= startDate && txDate <= now;
      });
    }
  }
  setFilteredTransactions(filtered);
}, [filterMode, dateFilter, categoryFilter, transactions]);
const fetchTransactions = async () => {
try {
  const token = await SecureStore.getItemAsync('token');
const response = await axios.get(`${API_URL}/api/transaction/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
// Sort by date descending (most recent first)
const sorted = response.data.sort(
        (a, b) => new Date(b.date + ' ' + b.time) - new Date(a.date + ' ' + a.time)
      );
setTransactions(sorted);
    } catch (error) {
console.error('Error fetching transactions:', error);
    }
  };
const onRefresh = async () => {
setRefreshing(true);
await fetchTransactions();
setRefreshing(false);
  };
const deleteTransaction = async (id) => {
  try {
    const token = await SecureStore.getItemAsync('token');
    await axios.delete(`${API_URL}/api/transaction/${id}/`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    await fetchTransactions(); // Refetch to update local cache
  } catch (error) {
    console.error('Delete transaction error:', error);
    Alert.alert('Error', 'Failed to delete transaction');
  }
};
const handleLongPress = (item) => {
  Alert.alert(
    'Transaction Options',
    'What do you want to do?',
    [
      { text: 'Edit', onPress: () => Alert.alert('Edit', 'Edit modal coming soon') }, // Placeholder for edit
      { text: 'Delete', style: 'destructive', onPress: () => deleteTransaction(item.id) },
      { text: 'Cancel', style: 'cancel' },
    ]
  );
};
// Уникальные категории для фильтра
const categoryOptions = Array.from(
  new Set(transactions.map(t => t.category).filter(Boolean)),
);
const renderTransaction = ({ item }) => (
  <TouchableOpacity onLongPress={() => handleLongPress(item)}>
    <View
        style={[
styles.transactionCard,
          { borderLeftColor: item.type === 'income' ? '#4CAF50' : '#F44336' },
item.deleted && { opacity: 0.5 }, // Show deleted items semi-transparent
        ]}
>
<View style={styles.row}>
<Text style={[styles.arrow, { color: item.type === 'income' ? '#4CAF50' : '#F44336' }]}>
            {item.type === 'income' ? '↑' : '↓'}
</Text>
<Text style={[styles.amount, { color: item.type === 'income' ? '#4CAF50' : '#F44336' }]}>
            {item.type === 'income' ? '+' : '-'}{item.amount}₸
</Text>
</View>
<Text style={styles.detail}>
<Text style={styles.bold}>Category:</Text> {item.category || 'Unknown'}
</Text>
<Text style={styles.detail}>
<Text style={styles.bold}>Wallet:</Text> {item.wallet || 'Unknown'}
</Text>
<Text style={styles.detail}>
<Text style={styles.bold}>Date:</Text> {item.date} {item.time}
</Text>
<Text style={styles.detail}>
<Text style={styles.bold}>Comment:</Text> {item.comment || 'None'}
</Text>
        {item.deleted && (
<Text style={[styles.detail, { color: '#FF9800', marginTop: 5 }]}>
            This transaction was deleted
</Text>
        )}
</View>
  </TouchableOpacity>
);
return (
<View style={styles.container}>
<Text style={styles.header}>{t('Transaction History')}</Text>
<Text style={styles.sectionTitle}>{t('Transaction History')}</Text>
<View style={styles.filterRow}>
  <TouchableOpacity
    style={[styles.filterBtn, filterMode === 'ALL' && styles.filterBtnActive]}
    onPress={() => setFilterMode('ALL')}
  >
    <Text style={styles.filterText}>All</Text>
  </TouchableOpacity>
  <TouchableOpacity
    style={[styles.filterBtn, filterMode === 'INCOME' && styles.filterBtnActive]}
    onPress={() => setFilterMode('INCOME')}
  >
    <Text style={styles.filterText}>Income</Text>
  </TouchableOpacity>
  <TouchableOpacity
    style={[styles.filterBtn, filterMode === 'EXPENSE' && styles.filterBtnActive]}
    onPress={() => setFilterMode('EXPENSE')}
  >
    <Text style={styles.filterText}>Expense</Text>
  </TouchableOpacity>
</View>
<View style={styles.filterRow}>
  <TouchableOpacity
    style={[styles.filterBtnSmall, dateFilter === 'ALL' && styles.filterBtnActive]}
    onPress={() => setDateFilter('ALL')}
  >
    <Text style={styles.filterText}>All dates</Text>
  </TouchableOpacity>
  <TouchableOpacity
    style={[styles.filterBtnSmall, dateFilter === 'TODAY' && styles.filterBtnActive]}
    onPress={() => setDateFilter('TODAY')}
  >
    <Text style={styles.filterText}>Today</Text>
  </TouchableOpacity>
  <TouchableOpacity
    style={[styles.filterBtnSmall, dateFilter === 'WEEK' && styles.filterBtnActive]}
    onPress={() => setDateFilter('WEEK')}
  >
    <Text style={styles.filterText}>7 days</Text>
  </TouchableOpacity>
  <TouchableOpacity
    style={[styles.filterBtnSmall, dateFilter === 'MONTH' && styles.filterBtnActive]}
    onPress={() => setDateFilter('MONTH')}
  >
    <Text style={styles.filterText}>This month</Text>
  </TouchableOpacity>
</View>
{categoryOptions.length > 0 && (
  <View style={styles.filterRow}>
    <TouchableOpacity
      style={[styles.filterBtnSmall, categoryFilter === 'ALL' && styles.filterBtnActive]}
      onPress={() => setCategoryFilter('ALL')}
    >
      <Text style={styles.filterText}>All categories</Text>
    </TouchableOpacity>
    {categoryOptions.map(cat => (
      <TouchableOpacity
        key={cat}
        style={[styles.filterBtnSmall, categoryFilter === cat && styles.filterBtnActive]}
        onPress={() => setCategoryFilter(cat)}
      >
        <Text style={styles.filterText}>{cat}</Text>
      </TouchableOpacity>
    ))}
  </View>
)}
<FlatList
        data={filteredTransactions}
        renderItem={renderTransaction}
        keyExtractor={(item) => item.id.toString()}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        contentContainerStyle={{ paddingBottom: 20 }}
/>
</View>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212', paddingHorizontal: 20, paddingTop: 20 },
  header: { color: '#FFF', fontSize: 22, fontWeight: 'bold', marginBottom: 10, textAlign: 'center' },
  sectionTitle: { color: '#B0B0B0', fontSize: 16, marginBottom: 15 },
  filterRow: { flexDirection: 'row', marginVertical: 12 },
  filterBtn: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8, backgroundColor: '#1f2937', marginRight: 8 },
  filterBtnActive: { backgroundColor: '#065f46' },
  filterText: { color: '#fff' },
  filterBtnSmall: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: '#1f2937',
    marginRight: 6,
    marginBottom: 4,
  },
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