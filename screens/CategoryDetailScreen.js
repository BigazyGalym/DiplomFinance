// screens/CategoryDetailScreen.js
import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  Dimensions,
  ScrollView,
} from 'react-native';
import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { PieChart, BarChart } from 'react-native-chart-kit';

const API_URL = 'http://10.128.0.31:8000';
const screenWidth = Dimensions.get('window').width - 40;

export default function CategoryDetailScreen({ route, navigation }) {
  const { categoryId } = route.params;
  const [category, setCategory] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  // UI state
  const [filterMode, setFilterMode] = useState('ALL'); // ALL | MONTH | YEAR
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1); // 1-12
  // Edit / delete modals
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [warningModalVisible, setWarningModalVisible] = useState(false);
  const [warningMessage, setWarningMessage] = useState('');

  // Load category & transactions
  useEffect(() => {
    fetchCategoryAndTransactions();
  }, []);

  const fetchCategoryAndTransactions = async () => {
    setLoading(true);
    try {
      const token = await SecureStore.getItemAsync('token');
      if (!token) {
        Alert.alert('Error', 'No authentication token found. Please log in.');
        return;
      }
      // Category
      const catRes = await axios.get(`${API_URL}/api/category/${categoryId}/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setCategory(catRes.data);
      // Transactions for category
      const transRes = await axios.get(`${API_URL}/api/transaction/?category=${categoryId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      // normalize fields: ensure amount number and date as Date object
      const normalized = (transRes.data || []).map(t => ({
        ...t,
        amount: Number(t.amount || 0),
        // assume API returns ISO date string in t.date
        dateObj: t.date ? new Date(t.date) : null,
        wallet_name: t.wallet_name || (t.wallet && t.wallet.name) || String(t.wallet || ''),
      }));
      setTransactions(normalized);
      // After loading, check warnings once
      checkThresholdWarnings(normalized);
    } catch (err) {
      console.error('Error fetching category/transactions:', err);
      Alert.alert('Ошибка', 'Не удалось загрузить данные. Проверь соединение и токен.');
    } finally {
      setLoading(false);
    }
  };

  // ----- Filters -----
  const filteredTransactions = useMemo(() => {
    if (!transactions || transactions.length === 0) return [];
    if (filterMode === 'ALL') return transactions;
    if (filterMode === 'YEAR') {
      return transactions.filter(t => t.dateObj && t.dateObj.getFullYear() === Number(selectedYear));
    }
    if (filterMode === 'MONTH') {
      return transactions.filter(t =>
        t.dateObj &&
        t.dateObj.getFullYear() === Number(selectedYear) &&
        (t.dateObj.getMonth() + 1) === Number(selectedMonth)
      );
    }
    return transactions;
  }, [transactions, filterMode, selectedYear, selectedMonth]);

  // ----- Stats: totals, monthly series, pie by wallet -----
  const totals = useMemo(() => {
    const totalAmount = filteredTransactions.reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const count = filteredTransactions.length;
    return { totalAmount, count };
  }, [filteredTransactions]);

  const monthlySeriesLast12 = useMemo(() => {
    // compute last 12 months totals (for category overall, ignoring filterMode)
    const now = new Date();
    const months = [];
    const monthMap = {}; // 'YYYY-MM' -> sum
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      months.push({ key, label: `${d.getMonth() + 1}/${String(d.getFullYear()).slice(-2)}` });
      monthMap[key] = 0;
    }
    // fill
    for (const t of transactions) {
      if (!t.dateObj) continue;
      const key = `${t.dateObj.getFullYear()}-${String(t.dateObj.getMonth() + 1).padStart(2, '0')}`;
      if (key in monthMap) monthMap[key] += Number(t.amount || 0);
    }
    const data = months.map(m => monthMap[m.key] || 0);
    const labels = months.map(m => m.label);
    return { labels, data };
  }, [transactions]);

  const pieByWallet = useMemo(() => {
    // group filteredTransactions by wallet_name
    const map = {};
    for (const t of filteredTransactions) {
      const w = t.wallet_name || 'Unknown';
      map[w] = (map[w] || 0) + (Number(t.amount) || 0);
    }
    const colors = [
      '#FF6384', '#36A2EB', '#FFCE56', '#8AFFC1', '#A78BFA', '#FFA07A', '#6ECFF6', '#F7A8B8', '#C9F07F', '#EAA1FF'
    ];
    const arr = Object.keys(map).map((k, idx) => ({
      name: k,
      population: map[k],
      color: colors[idx % colors.length],
      legendFontColor: '#fff',
      legendFontSize: 12,
    }));
    return arr;
  }, [filteredTransactions]);

  // ----- Threshold warnings using category.limit/spent if available in category payload OR computed from transactions -----
  const checkThresholdWarnings = (trans = transactions) => {
    // If category object contains limit and spent fields, use them:
    const catLimit = category && (Number(category.limit) || 0);
    const catSpent = category && (Number(category.spent) || 0);
    if (catLimit && catLimit > 0) {
      const percent = Math.round((catSpent / catLimit) * 100);
      if (percent >= 100) {
        setWarningMessage(`Лимит категории "${category.name}" превышен (${percent}%)`);
        setWarningModalVisible(true);
        return;
      } else if (percent >= 90) {
        setWarningMessage(`Лимит категории "${category.name}" почти достигнут (${percent}%)`);
        setWarningModalVisible(true);
        return;
      }
    } else {
      // fallback: if no server limit, we can optionally compute any soft-threshold on monthly totals (not enforced)
      // Not showing fallback warnings by default.
    }
  };

  // ----- Edit category name -----
  const openEditModal = () => {
    setNewCategoryName(category ? category.name : '');
    setEditModalVisible(true);
  };

  const saveCategoryName = async () => {
    if (!newCategoryName || newCategoryName.trim().length === 0) {
      Alert.alert('Ошибка', 'Название не может быть пустым');
      return;
    }
    try {
      const token = await SecureStore.getItemAsync('token');
      await axios.patch(`${API_URL}/api/category/${categoryId}/`, { name: newCategoryName }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setCategory({ ...category, name: newCategoryName });
      setEditModalVisible(false);
      Alert.alert('Успех', 'Название обновлено');
    } catch (err) {
      console.error('Error updating category name:', err);
      Alert.alert('Ошибка', 'Не удалось обновить название');
    }
  };

  // ----- Delete category -----
  const confirmDeleteCategory = () => {
    Alert.alert('Удалить категорию', 'Вы действительно хотите удалить эту категорию? Это действие необратимо.', [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Удалить', style: 'destructive', onPress: deleteCategory },
    ]);
  };

  const deleteCategory = async () => {
    try {
      const token = await SecureStore.getItemAsync('token');
      await axios.delete(`${API_URL}/api/category/${categoryId}/`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      Alert.alert('Готово', 'Категория удалена');
      // go back
      navigation.goBack();
    } catch (err) {
      console.error('Error deleting category:', err);
      Alert.alert('Ошибка', 'Не удалось удалить категорию');
    }
  };

  // ----- Render transaction item -----
  const renderTransaction = ({ item }) => (
    <View style={styles.transItem}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={styles.transTextBold}>{formatMoney(item.amount)} ₸</Text>
        <Text style={styles.transText}>{item.dateObj ? formatDate(item.dateObj) : item.date}</Text>
      </View>
      <Text style={styles.transText}>Wallet: {item.wallet_name}</Text>
      {item.comment ? <Text style={styles.transNote}>{item.comment}</Text> : null}
    </View>
  );

  // helpers
  function formatMoney(val) {
    try {
      return Number(val).toLocaleString();
    } catch (e) {
      return String(val);
    }
  }

  function formatDate(d) {
    return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#4CAF50" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{category ? category.name : 'Category'}</Text>
          <Text style={styles.subtitle}>Transactions: {transactions.length} • Showing: {filteredTransactions.length}</Text>
        </View>
        <View style={styles.headerButtons}>
          <TouchableOpacity style={styles.iconBtn} onPress={openEditModal}>
            <Text style={styles.iconBtnText}>Изменить</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.iconBtn, { backgroundColor: '#d9534f' }]} onPress={confirmDeleteCategory}>
            <Text style={styles.iconBtnText}>Удалить</Text>
          </TouchableOpacity>
        </View>
      </View>
      {/* Filters */}
      <View style={styles.filterRow}>
        <TouchableOpacity
          style={[styles.filterBtn, filterMode === 'ALL' && styles.filterBtnActive]}
          onPress={() => setFilterMode('ALL')}
        >
          <Text style={styles.filterText}>All</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterBtn, filterMode === 'MONTH' && styles.filterBtnActive]}
          onPress={() => {
            setFilterMode('MONTH');
            // defaults to current month/year are already set
          }}
        >
          <Text style={styles.filterText}>This Month</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterBtn, filterMode === 'YEAR' && styles.filterBtnActive]}
          onPress={() => setFilterMode('YEAR')}
        >
          <Text style={styles.filterText}>This Year</Text>
        </TouchableOpacity>
      </View>
      {/* Stats summary */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statTitle}>Total</Text>
          <Text style={styles.statValue}>{formatMoney(totals.totalAmount)} ₸</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statTitle}>Transactions</Text>
          <Text style={styles.statValue}>{totals.count}</Text>
        </View>
      </View>
      {/* Pie chart by wallet (uses filteredTransactions) */}
      <Text style={styles.sectionTitle}>Distribution by Wallet (filtered)</Text>
      {pieByWallet.length === 0 ? (
        <Text style={styles.emptyText}>No data for pie chart</Text>
      ) : (
        <PieChart
          data={pieByWallet}
          width={screenWidth}
          height={200}
          chartConfig={{
            color: () => `rgba(255,255,255,1)`,
            decimalPlaces: 0,
          }}
          accessor="population"
          backgroundColor="transparent"
          paddingLeft="10"
          absolute
        />
      )}
      {/* Monthly series (last 12 months) */}
      <Text style={styles.sectionTitle}>Last 12 months</Text>
      <BarChart
        data={{
          labels: monthlySeriesLast12.labels,
          datasets: [{ data: monthlySeriesLast12.data }],
        }}
        width={screenWidth}
        height={220}
        yAxisLabel=""
        yAxisSuffix="₸"
        chartConfig={{
          backgroundGradientFrom: '#121212',
          backgroundGradientTo: '#121212',
          decimalPlaces: 0,
          color: (opacity = 1) => `rgba(54,162,235, ${opacity})`,
          labelColor: (opacity = 1) => `rgba(200,200,200, ${opacity})`,
        }}
        style={{ marginVertical: 8, borderRadius: 8 }}
      />
      {/* Transactions list */}
      <Text style={styles.sectionTitle}>Transactions ({filteredTransactions.length})</Text>
      {filteredTransactions.length === 0 ? (
        <Text style={styles.emptyText}>No transactions found for selected filter</Text>
      ) : (
        <FlatList
          data={filteredTransactions.slice().sort((a,b)=> (b.dateObj?.getTime()||0) - (a.dateObj?.getTime()||0))}
          renderItem={renderTransaction}
          keyExtractor={(item) => String(item.id)}
          scrollEnabled={false}
        />
      )}
      {/* Edit modal */}
      <Modal visible={editModalVisible} transparent animationType="slide">
        <View style={styles.modalWrap}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Edit category name</Text>
            <TextInput
              value={newCategoryName}
              onChangeText={setNewCategoryName}
              style={styles.input}
              placeholder="New name"
            />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
              <TouchableOpacity style={styles.saveBtn} onPress={saveCategoryName}>
                <Text style={styles.saveText}>Save</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setEditModalVisible(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      {/* Warning modal (90%/100%) */}
      <Modal visible={warningModalVisible} transparent animationType="fade">
        <View style={styles.modalWrap}>
          <View style={styles.warningBox}>
            <Text style={styles.warningTitle}>Внимание</Text>
            <Text style={styles.warningText}>{warningMessage}</Text>
            <TouchableOpacity style={[styles.saveBtn, { marginTop: 12 }]} onPress={() => setWarningModalVisible(false)}>
              <Text style={styles.saveText}>Ок</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212', padding: 20 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#121212' },
  headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  title: { color: '#fff', fontSize: 22, fontWeight: '700' },
  subtitle: { color: '#aaa', marginTop: 4 },
  headerButtons: { flexDirection: 'column', marginLeft: 12 },
  iconBtn: { backgroundColor: '#3b82f6', padding: 8, borderRadius: 8, marginBottom: 8 },
  iconBtnText: { color: '#fff', fontSize: 12 },
  filterRow: { flexDirection: 'row', marginVertical: 12 },
  filterBtn: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8, backgroundColor: '#1f2937', marginRight: 8 },
  filterBtnActive: { backgroundColor: '#065f46' },
  filterText: { color: '#fff' },
  statsRow: { flexDirection: 'row', marginBottom: 12 },
  statCard: { flex: 1, backgroundColor: '#161616', padding: 12, borderRadius: 10, marginRight: 8 },
  statTitle: { color: '#aaa', fontSize: 12 },
  statValue: { color: '#fff', fontSize: 18, fontWeight: '700' },
  sectionTitle: { color: '#fff', fontSize: 16, marginTop: 12, marginBottom: 6 },
  emptyText: { color: '#888', fontSize: 14, marginVertical: 8 },
  transItem: { backgroundColor: '#1f1f1f', padding: 12, borderRadius: 10, marginBottom: 8 },
  transText: { color: '#ccc', fontSize: 13 },
  transTextBold: { color: '#fff', fontSize: 14, fontWeight: '700' },
  transNote: { color: '#9ca3af', marginTop: 6, fontSize: 12 },
  modalWrap: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalBox: { width: '86%', backgroundColor: '#171717', padding: 16, borderRadius: 12 },
  modalTitle: { color: '#fff', fontSize: 16, marginBottom: 10 },
  input: { backgroundColor: '#0f1720', padding: 10, borderRadius: 8, color: '#fff' },
  saveBtn: { backgroundColor: '#10b981', padding: 10, borderRadius: 8, flex: 1, marginRight: 8, alignItems: 'center' },
  saveText: { color: '#fff', fontWeight: '700' },
  cancelBtn: { backgroundColor: '#374151', padding: 10, borderRadius: 8, flex: 1, alignItems: 'center' },
  cancelText: { color: '#fff' },
  warningBox: { width: '86%', backgroundColor: '#2b0f0f', padding: 16, borderRadius: 12, alignItems: 'center' },
  warningTitle: { color: '#fff', fontSize: 18, fontWeight: '700', marginBottom: 8 },
  warningText: { color: '#ffd1d1', textAlign: 'center' },
});