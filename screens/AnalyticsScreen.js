// screens/AnalyticsScreen.js
import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Text,
  TouchableOpacity,
  Dimensions,
  Alert,
} from 'react-native';
import { PieChart, BarChart, LineChart } from 'react-native-chart-kit';
import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';

const screenWidth = Dimensions.get('window').width;

export default function AnalyticsScreen() {
  const [categories, setCategories] = useState([]);
  const [wallets, setWallets] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [mostExpensiveCategory, setMostExpensiveCategory] = useState(null);
  const [totalIncome, setTotalIncome] = useState(0);
  const [totalExpenses, setTotalExpenses] = useState(0);
  const [totalLimit, setTotalLimit] = useState(0);
  const [totalSpent, setTotalSpent] = useState(0);
  const chartRef = useRef();
  const API_URL = 'http://10.128.0.31:8000';

  useEffect(() => {
    fetchFinance();
  }, []);

  const fetchFinance = async () => {
    try {
      const token = await SecureStore.getItemAsync('token');
      if (!token) {
        Alert.alert('Error', 'No authentication token found. Please log in.');
        return;
      }
      const response = await axios.get(`${API_URL}/api/finance/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setCategories(response.data.categories || []);
      setWallets(response.data.wallets || []);
      setTotalIncome(Number(response.data.income || 0));
      setTotalExpenses(Number(response.data.expenses || 0));
      setTotalLimit(Number(response.data.total_limit || 0));
      setTotalSpent(Number(response.data.total_spent || 0));
      if (response.data.categories && response.data.categories.length > 0) {
        const maxCategory = response.data.categories.reduce((prev, current) =>
          Number(prev.amount) > Number(current.amount) ? prev : current
        );
        setMostExpensiveCategory(maxCategory);
      }
    } catch (error) {
      console.error('Error fetching finance data:', error);
      Alert.alert('Error', 'Failed to fetch finance data');
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchFinance();
    setRefreshing(false);
  };

  const pieData = categories.map((c, index) => ({
    name: c.category,
    amount: Number(c.amount),
    color: ['#FF69B4', '#FFD700', '#87CEEB', '#90EE90', '#ADD8E6'][index % 5],
    legendFontColor: '#FFF',
    legendFontSize: 15,
  }));

  const barData = {
    labels: categories.map(c => c.category),
    datasets: [{ data: categories.map(c => Number(c.amount)) }],
  };

  const lineData = {
    labels: ['Week1', 'Week2', 'Week3', 'Week4'],
    datasets: [{ data: [20, 45, 28, 80] }],
  };

  const chartConfig = {
    backgroundGradientFrom: '#121212',
    backgroundGradientTo: '#121212',
    color: (opacity = 1) => `rgba(255, 255, 255, ${opacity})`,
    strokeWidth: 2,
    barPercentage: 0.5,
  };

  const downloadChart = async () => {
    try {
      const isAvailable = await Sharing.isAvailableAsync();
      if (!isAvailable) {
        Alert.alert('Sharing not available', 'Your device does not support sharing files.');
        return;
      }
      // Захватываем блок графиков
      const uri = await captureRef(chartRef, { format: 'png', quality: 1 });
      // Уникальный путь для сохранения
      const fileUri = FileSystem.documentDirectory + `chart_${Date.now()}.png`;
      // Копируем файл
      await FileSystem.copyAsync({ from: uri, to: fileUri });
      // Шарим файл
      await Sharing.shareAsync(fileUri, { mimeType: 'image/png' });
    } catch (error) {
      console.error('Download error:', error);
      Alert.alert('Error', 'Failed to download chart: ' + error.message);
    }
  };

  const budgetUsage = totalLimit > 0 ? totalSpent / totalLimit : 0;

  return (
    <View style={styles.container}>
      <ScrollView
        style={{ flex: 1 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Summary cards: доходы, расходы, бюджет */}
        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Income</Text>
            <Text style={styles.summaryValue}>{totalIncome}₸</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Expenses</Text>
            <Text style={styles.summaryValue}>{totalExpenses}₸</Text>
          </View>
        </View>
        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Balance</Text>
            <Text style={styles.summaryValue}>{totalIncome - totalExpenses}₸</Text>
          </View>
          {totalLimit > 0 && (
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Budget</Text>
              <Text
                style={[
                  styles.summaryValueSmall,
                  budgetUsage >= 1
                    ? styles.budgetOver
                    : budgetUsage >= 0.8
                    ? styles.budgetWarning
                    : null,
                ]}
              >
                {totalSpent} / {totalLimit}₸ ({Math.round(budgetUsage * 100)}%)
              </Text>
            </View>
          )}
        </View>
        <View collapsable={false} ref={chartRef}>
          <Text style={styles.title}>Pie Chart of Expenses</Text>
          {pieData.length > 0 && (
            <PieChart
              data={pieData}
              width={screenWidth - 40}
              height={220}
              chartConfig={chartConfig}
              accessor="amount"
              backgroundColor="transparent"
              paddingLeft="15"
              absolute
            />
          )}
          <Text style={styles.title}>Bar Chart of Expenses</Text>
          {barData.labels.length > 0 && (
            <BarChart
              data={barData}
              width={screenWidth - 40}
              height={220}
              chartConfig={chartConfig}
              verticalLabelRotation={30}
            />
          )}
          <Text style={styles.title}>Weekly Expenses Line Chart</Text>
          <LineChart
            data={lineData}
            width={screenWidth - 40}
            height={220}
            chartConfig={chartConfig}
          />
        </View>
        <Text style={styles.title}>Wallet Balances</Text>
        {wallets.map(w => (
          <Text key={w.id} style={styles.text}>
            {w.name}: {w.balance} ₸
          </Text>
        ))}
        {mostExpensiveCategory && (
          <Text style={styles.title}>
            Most Expensive Category: {mostExpensiveCategory.category} ({mostExpensiveCategory.amount} ₸)
          </Text>
        )}
        <TouchableOpacity onPress={downloadChart} style={styles.button}>
          <Text style={{ color: '#FFF', textAlign: 'center' }}>Download PNG</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212', padding: 20 },
  title: { color: '#FFF', fontSize: 18, marginVertical: 10, textAlign: 'center' },
  text: { color: '#FFF', fontSize: 14, marginVertical: 2 },
  button: { backgroundColor: '#4CAF50', padding: 10, margin: 10, borderRadius: 5 },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: '#1E1E1E',
    padding: 10,
    borderRadius: 10,
    marginHorizontal: 4,
  },
  summaryLabel: {
    color: '#B0B0B0',
    fontSize: 12,
    marginBottom: 4,
  },
  summaryValue: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  summaryValueSmall: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  budgetWarning: {
    color: '#FFB300',
  },
  budgetOver: {
    color: '#F44336',
  },
});