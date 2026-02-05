// screens/LimitScreen.js
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Modal,
  TextInput,
  Button,
  TouchableOpacity,
  Image,
  Alert,
  Pressable,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import * as SecureStore from 'expo-secure-store';

export default function LimitScreen() {
  const { t } = useTranslation();
  const [financeData, setFinanceData] = useState({ budgets: [], total_limit: 0, total_spent: 0 });
  const [refreshing, setRefreshing] = useState(false);
  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [limit, setLimit] = useState('');
  const [showCenterNotification, setShowCenterNotification] = useState(false);
  const [notificationMessage, setNotificationMessage] = useState('');
  const [showSubscriptionModal, setShowSubscriptionModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [editingBudgetId, setEditingBudgetId] = useState(null);
  // change API_URL for your backend
  const API_URL = 'http://10.128.0.31:8000';
  const baseCategories = [
    { name: 'Обучение', icon: 'https://img.icons8.com/ios-filled/50/ffffff/book.png' },
    { name: 'Секции', icon: 'https://img.icons8.com/ios-filled/50/ffffff/soccer-ball.png' },
    { name: 'Транспорт', icon: 'https://img.icons8.com/ios-filled/50/ffffff/bus.png' },
    { name: 'Еда', icon: 'https://img.icons8.com/ios-filled/50/ffffff/food.png' },
    { name: 'Подарок другу', icon: 'https://img.icons8.com/ios-filled/50/ffffff/gift.png' },
    { name: 'Другие', icon: 'https://img.icons8.com/ios-filled/50/ffffff/question.png' },
  ];

  useEffect(() => {
    fetchFinance();
  }, []);

  const fetchFinance = async () => {
    try {
      setLoading(true);
      const token = await SecureStore.getItemAsync('token');
      if (!token) {
        Alert.alert('Error', 'No authentication token found. Please log in.');
        return;
      }
      const response = await axios.get(`${API_URL}/api/finance/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const budgets = Array.isArray(response.data.budgets) ? response.data.budgets : [];
      const normalized = budgets.map(b => ({
        ...b,
        limit: b.limit ? Number(b.limit) : 0,
        spent: b.spent ? Number(b.spent) : 0,
      }));
      let total_limit = normalized.reduce((sum, b) => sum + (b.limit || 0), 0);
      let total_spent = normalized.reduce((sum, b) => sum + (b.spent || 0), 0);
      setFinanceData({ budgets: normalized, total_limit, total_spent });
    } catch (error) {
      console.error('Error fetching finance:', error);
      showNotification('Ошибка при загрузке данных');
    } finally {
      setLoading(false);
    }
  };

  const showNotification = (msg, timeout = 3000) => {
    setNotificationMessage(msg);
    setShowCenterNotification(true);
    setTimeout(() => setShowCenterNotification(false), timeout);
  };

  useEffect(() => {
    if (!financeData.budgets || financeData.budgets.length === 0) return;
    for (const budget of financeData.budgets) {
      const limit = Number(budget.limit || 0);
      const spent = Number(budget.spent || 0);
      if (limit > 0) {
        const percentageFilled = (spent / limit) * 100;
        if (spent > limit) {
          showNotification(`Budget exceeded for ${budget.category}!`);
          break;
        } else if (percentageFilled >= 90 && percentageFilled < 100) {
          const left = Math.max(0, 100 - percentageFilled).toFixed(0);
          showNotification(`Budget for ${budget.category} is almost reached! ${left}% left`);
          break;
        }
      }
    }
  }, [financeData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchFinance();
    setRefreshing(false);
  };

  const addOrUpdateBudget = async () => {
    const newLimitStr = limit.trim();
    if (newLimitStr === '') {
      if (editingBudgetId) await deleteBudget(editingBudgetId, selectedCategory);
      setShowBudgetModal(false);
      setSelectedCategory('');
      setLimit('');
      setEditingBudgetId(null);
      return;
    }
  
    const newLimit = parseFloat(newLimitStr);
    if (isNaN(newLimit) || newLimit <= 0) {
      showNotification('Invalid limit value');
      return;
    }
  
    try {
      setLoading(true);
      const token = await SecureStore.getItemAsync('token');
      if (!token) throw new Error('Token not found');
  
      const data = { 
        limit: newLimit,
        category: selectedCategory   // ← send name as string!
      };
  
      if (editingBudgetId) {
        await axios.patch(
          `${API_URL}/api/budget/${editingBudgetId}/`,
          data,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        showNotification(`Limit updated for ${selectedCategory}: ${formatMoney(newLimit)} Т`);
      } else {
        await axios.post(
          `${API_URL}/api/budget/`,
          data,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        showNotification(`Limit set for ${selectedCategory}: ${formatMoney(newLimit)} Т`);
      }
  
      setShowBudgetModal(false);
      setSelectedCategory('');
      setLimit('');
      setEditingBudgetId(null);
      await fetchFinance();
  
    } catch (error) {
      console.error('Budget error:', error.response?.data || error.message);
      showNotification('Error setting limit');
    } finally {
      setLoading(false);
    }
  };

  const deleteBudget = async (budgetId, categoryName) => {
    try {
      setLoading(true);
      const token = await SecureStore.getItemAsync('token');
      await axios.delete(`${API_URL}/api/budget/${budgetId}/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      showNotification(`Limit deleted for ${categoryName}`);
      await fetchFinance();
    } catch (error) {
      console.error('Delete error:', error);
      showNotification('Error deleting limit');
    } finally {
      setLoading(false);
    }
  };

  const getBudgetForCategory = (catName) => {
    const budget = financeData.budgets.find(b => b.category === catName);
    if (budget) {
      return {
        spent: budget.spent || 0,
        limit: budget.limit || 0,
        id: budget.id || null,
      };
    }
    return { spent: 0, limit: 0, id: null };
  };

  const handleSetLimit = (catName) => {
    if (catName === 'Другие') {
      setShowSubscriptionModal(true);
      return;
    }
    setSelectedCategory(catName);
    const existing = getBudgetForCategory(catName);
    setLimit(existing.limit > 0 ? String(existing.limit) : '');
    setEditingBudgetId(existing.id || null);
    setShowBudgetModal(true);
  };

  const handleLongPressCategory = (category) => {
    const budget = getBudgetForCategory(category.name);
    if (!budget || !budget.id) {
      Alert.alert(
        category.name,
        'No limit set. What do you want to do?',
        [
          { text: 'Set limit', onPress: () => handleSetLimit(category.name) },
          { text: 'Cancel', style: 'cancel' },
        ],
        { cancelable: true }
      );
      return;
    }
    Alert.alert(
      category.name,
      `${category.name} — ${budget.spent} Т / ${budget.limit} Т`,
      [
        { text: 'Edit', onPress: () => handleSetLimit(category.name) },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () =>
            Alert.alert(
              'Confirm delete',
              `Are you sure you want to delete limit for ${category.name}?`,
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete',
                  style: 'destructive',
                  onPress: () => deleteBudget(budget.id, category.name),
                },
              ],
              { cancelable: true }
            ),
        },
        { text: 'Cancel', style: 'cancel' },
      ],
      { cancelable: true }
    );
  };

  const formatMoney = (value) => {
    if (value == null || isNaN(value)) return '0';
    try {
      return Number(value).toLocaleString(undefined, { maximumFractionDigits: 0 });
    } catch (e) {
      return String(Math.round(value));
    }
  };

  const renderProgressBar = (spent, limit) => {
    const safeLimit = Number(limit || 0);
    const safeSpent = Number(spent || 0);
    const percentage = safeLimit > 0 ? Math.min(100, (safeSpent / safeLimit) * 100) : 0;
    const barWidth = `${percentage}%`;
    const barColor = safeLimit > 0 ? (percentage >= 100 ? '#FF3131' : percentage >= 90 ? '#FFA500' : '#00BFFF') : '#444';
    return (
      <View style={styles.progressContainer}>
        <View style={styles.progressBackground} />
        <View style={[styles.progressFill, { width: barWidth, backgroundColor: barColor }]} />
        <Text style={styles.progressText}>{percentage.toFixed(0)}%</Text>
      </View>
    );
  };

  const renderCategoryItem = (category, index) => {
    const budget = getBudgetForCategory(category.name);
    const displayText = `${formatMoney(budget.spent)}/${formatMoney(budget.limit)}`;
    const isExceeded = budget.limit > 0 && budget.spent > budget.limit;
    const percentageFilled = budget.limit > 0 ? (budget.spent / budget.limit) * 100 : 0;
    const percentageLeft = budget.limit > 0 ? Math.max(0, 100 - percentageFilled) : 100;
    return (
      <Pressable
        key={index}
        onPress={() => handleSetLimit(category.name)}
        onLongPress={() => handleLongPressCategory(category)}
        android_ripple={{ color: 'rgba(255,255,255,0.04)' }}
        style={({ pressed }) => [{ opacity: pressed ? 0.9 : 1 }]}
      >
        <View style={[styles.circleItem, isExceeded ? styles.exceededShadow : styles.normalShadow]}>
          <Image source={{ uri: category.icon }} style={styles.icon} />
          <Text style={styles.categoryText}>{t(category.name)}</Text>
          <Text style={[styles.amount, isExceeded && { color: '#FF3131' }]}>{displayText}</Text>
          {budget.limit > 0 && (
            <>
              {renderProgressBar(budget.spent, budget.limit)}
              <Text style={styles.limitTextSmall}>
                {percentageFilled.toFixed(0)}% • {percentageLeft > 0 ? `${percentageLeft.toFixed(0)}% left` : 'Exceeded'}
              </Text>
            </>
          )}
        </View>
      </Pressable>
    );
  };

  const totalEnteredSpent = financeData.budgets.reduce((sum, b) => sum + (b.spent || 0), 0);
  const totalEnteredLimit = financeData.budgets.reduce((sum, b) => sum + (b.limit || 0), 0);
  const totalPercentageRemaining = totalEnteredLimit > 0
    ? Math.max(0, ((totalEnteredLimit - totalEnteredSpent) / totalEnteredLimit) * 100).toFixed(0)
    : 0;
  const currentDate = new Date().toLocaleString('default', { month: 'long', year: 'numeric' });

  return (
    <View style={styles.container}>
      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" />
        </View>
      )}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <Text style={styles.date}>{currentDate}</Text>
        <View style={styles.itemRow}>
          {baseCategories.slice(0, 3).map((cat, index) => renderCategoryItem(cat, index))}
        </View>
        <View style={styles.itemRow}>
          {baseCategories.slice(3).map((cat, index) => renderCategoryItem(cat, index))}
        </View>
        <View style={styles.summary}>
          <Text style={styles.totalLimit}>Общая месячная сумма: {formatMoney(totalEnteredSpent)} Т</Text>
          <Text style={styles.totalLimit}>Общий месячный лимит: {formatMoney(totalEnteredLimit)} Т</Text>
          <Text style={styles.totalLimit}>Оставшийся процент: {totalPercentageRemaining}%</Text>
          <Text style={styles.note}>Ввод лимитов — нажмите категорию. Удаление — долгий тап (long-press).</Text>
        </View>
      </ScrollView>
      {/* Лимит модал */}
      <Modal visible={showBudgetModal} animationType="slide" transparent>
        <View style={styles.modalContainer}>
          <View style={styles.modalView}>
            <Text style={styles.modalTitle}>Set Limit for {selectedCategory}</Text>
            <TextInput
              style={styles.input}
              placeholder="Limit (T)"
              value={limit}
              onChangeText={(text) => {
                const filtered = text.replace(/[^0-9.]/g, '');
                setLimit(filtered);
              }}
              keyboardType={Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'numeric'}
            />
            <View style={{ marginTop: 8 }}>
              <Button title="Save" onPress={addOrUpdateBudget} />
            </View>
            <View style={{ marginTop: 8 }}>
              <Button
                title="Cancel"
                onPress={() => { setShowBudgetModal(false); setEditingBudgetId(null); setLimit(''); }}
                color="red"
              />
            </View>
          </View>
        </View>
      </Modal>
      {/* Подписка модал */}
      <Modal visible={showSubscriptionModal} animationType="slide" transparent>
        <View style={styles.modalContainer}>
          <View style={styles.modalView}>
            <Text style={styles.modalTitle}>Для этой категории требуется подписка</Text>
            <Text style={{ color: '#B0B0B0', marginBottom: 12 }}>
              Подписка нужна, чтобы задать лимит для категории "Другие".
            </Text>
            <Button title="Закрыть" onPress={() => setShowSubscriptionModal(false)} />
          </View>
        </View>
      </Modal>
      {/* Центр уведомлений */}
      {showCenterNotification && (
        <View style={styles.centerNotification}>
          <Text style={styles.notificationText}>{notificationMessage}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  centerNotification: {
    position: 'absolute',
    top: '45%',
    left: '50%',
    transform: [{ translateX: -150 }, { translateY: -50 }],
    backgroundColor: 'rgba(0,0,0,0.85)',
    padding: 14,
    borderRadius: 10,
    width: 300,
    alignItems: 'center',
    zIndex: 50,
  },
  notificationText: {
    color: '#FFF',
    fontSize: 15,
    textAlign: 'center',
  },
  container: { flex: 1, backgroundColor: '#121212', padding: 20 },
  loadingOverlay: {
    position: 'absolute',
    top: 10,
    right: 12,
    zIndex: 60,
    backgroundColor: 'rgba(255,255,255,0.06)',
    padding: 8,
    borderRadius: 8,
  },
  date: { color: '#FFF', fontSize: 20, textAlign: 'center', marginBottom: 20 },
  itemRow: { flexDirection: 'row', justifyContent: 'space-around', marginVertical: 10 },
  circleItem: {
    width: 110,
    height: 160,
    borderRadius: 14,
    justifyContent: 'flex-start',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    paddingTop: 12,
    paddingHorizontal: 8,
  },
  normalShadow: {
    shadowColor: '#00BFFF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 6,
  },
  exceededShadow: {
    shadowColor: '#FF3131',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 8,
  },
  icon: { width: 42, height: 42, marginBottom: 6 },
  categoryText: { color: '#FFF', fontSize: 14, textAlign: 'center', marginBottom: 4 },
  amount: { color: '#FFF', fontSize: 12 },
  limitTextSmall: { color: '#B0B0B0', fontSize: 11, marginTop: 6 },
  postButton: {
    backgroundColor: '#333',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 8,
  },
  postText: { color: '#B0B0B0', fontSize: 12 },
  totalLimit: { color: '#B0B0B0', fontSize: 14, textAlign: 'left', marginTop: 20 },
  summary: { paddingHorizontal: 6, marginTop: 16 },
  modalContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.6)' },
  modalView: { backgroundColor: '#1E1E1E', padding: 20, borderRadius: 12, width: '86%' },
  modalTitle: { color: '#FFFFFF', fontSize: 18, marginBottom: 10 },
  input: { backgroundColor: '#2A2A2A', color: '#FFFFFF', padding: 10, borderRadius: 8, marginVertical: 10 },
  progressContainer: {
    width: '90%',
    height: 14,
    marginTop: 8,
    marginBottom: 4,
    justifyContent: 'center',
  },
  progressBackground: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 8,
    backgroundColor: '#2A2A2A',
    borderRadius: 8,
  },
  progressFill: {
    position: 'absolute',
    left: 0,
    height: 8,
    borderRadius: 8,
  },
  progressText: {
    position: 'absolute',
    right: 6,
    fontSize: 10,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  note: { color: '#888', fontSize: 12, marginTop: 8 },
});