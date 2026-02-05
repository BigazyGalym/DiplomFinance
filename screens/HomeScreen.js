import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Modal,
  TextInput,
  Button,
  Alert,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import { FontAwesome5 } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import { getAccessToken, API_URL } from '../utils/auth'; // Import from utils/auth.js

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export default function HomeScreen({ navigation }) {
  const { t, i18n } = useTranslation();

  // Dynamic & localized current date
  const getFormattedDate = () => {
    const options = {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    };
    return new Intl.DateTimeFormat(i18n.language, options).format(new Date());
  };

  const [currentDate, setCurrentDate] = useState(getFormattedDate());

  // Update date when language changes
  useEffect(() => {
    const updateDate = () => setCurrentDate(getFormattedDate());
    updateDate(); // Initial
    const unsubscribe = i18n.on('languageChanged', updateDate);
    return () => unsubscribe();
  }, [i18n]);

  const [financeData, setFinanceData] = useState({
    income: 0,
    wallets: [],
    expenses: 0,
    categories: [],
    debts: [],
    budgets: [],
  });

  const [refreshing, setRefreshing] = useState(false);

  // Modals
  const [showIncomeModal, setShowIncomeModal] = useState(false);
  const [showWalletModal, setShowWalletModal] = useState(false);
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [showDebtModal, setShowDebtModal] = useState(false);
  const [showActionModal, setShowActionModal] = useState(false);

  // Form states
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [walletName, setWalletName] = useState('');
  const [selectedWallet, setSelectedWallet] = useState(null);
  const [debtType, setDebtType] = useState('lent');
  const [counterparty, setCounterparty] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [comment, setComment] = useState('');

  // Editing states
  const [editingWallet, setEditingWallet] = useState(null);
  const [editingCategory, setEditingCategory] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [itemType, setItemType] = useState('');

  useEffect(() => {
    fetchFinance();
    requestNotificationPermissions();
  }, []);

  const requestNotificationPermissions = async () => {
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') console.error('Notifications permission denied');
  };

  const sendNotification = async (title, body) => {
    await Notifications.scheduleNotificationAsync({
      content: { title, body },
      trigger: { seconds: 1 },
    });
  };

  const checkLimits = async (newExpense) => {
    try {
      const token = await getAccessToken();
      if (!token) return;
      const response = await axios.get(`${API_URL}/api/finance/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const totalSpent = (response.data.total_spent || 0) + newExpense;
      const totalLimit = response.data.total_limit || 0;
      if (totalSpent / totalLimit >= 0.8 && totalLimit > 0)
        sendNotification(t('Warning'), t('Approaching budget limit'));
      if (totalSpent > totalLimit)
        sendNotification(t('Alert'), t('Budget limit exceeded!'));
    } catch (err) {
      console.error('Limit check error:', err);
    }
  };

  const fetchFinance = async () => {
    try {
      const token = await getAccessToken();
      if (!token) {
        Alert.alert(t('Error'), t('No authentication token found. Please log in.'));
        return;
      }
      const response = await axios.get(`${API_URL}/api/finance/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setFinanceData({
        ...response.data,
        categories: response.data.categories || [],
        wallets: response.data.wallets || [],
        debts: response.data.debts || [],
        budgets: response.data.budgets || [],
      });
      if (response.data.wallets.length > 0 && !selectedWallet) {
        setSelectedWallet(response.data.wallets[0].id);
      }
    } catch (error) {
      console.error('Fetch finance error:', error);
      Alert.alert(t('Error'), t('Failed to fetch financial data. Check your connection or server status.'));
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchFinance();
    setRefreshing(false);
  };

  const addIncomeAndWallet = async () => {
    try {
      const token = await getAccessToken();
      let walletId = selectedWallet;
      if (showWalletModal || editingWallet) {
        if (editingWallet) {
          await axios.put(
            `${API_URL}/api/wallet/${editingWallet.id}/`,
            { name: walletName },
            { headers: { Authorization: `Bearer ${token}` } }
          );
          walletId = editingWallet.id;
        } else if (walletName.trim()) {
          const res = await axios.post(
            `${API_URL}/api/wallet/`,
            { name: walletName, balance: 0 },
            { headers: { Authorization: `Bearer ${token}` } }
          );
          walletId = res.data.id;
        }
        setShowWalletModal(false);
        setWalletName('');
        setEditingWallet(null);
      }
      if (showIncomeModal && walletId && amount) {
        const payload = {
          wallet: walletId,
          type: 'income',
          category: null, // Set to null to avoid 400 (string vs ID mismatch)
          amount: parseFloat(amount),
          comment: comment || null,
        };
        console.log('Transaction payload (income):', payload); // Debug log
        await axios.post(
          `${API_URL}/api/transaction/`,
          payload,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        setShowIncomeModal(false);
        setAmount('');
        setComment('');
      }
      fetchFinance();
    } catch (error) {
      console.error('Add income/wallet error:', error.response?.data || error); // Log full response for debug
      Alert.alert(t('Error'), t('Failed to add income/wallet'));
    }
  };

  const addOrEditExpenseCategory = async () => {
    try {
      const token = await getAccessToken();
      if (editingCategory) {
        await axios.put(
          `${API_URL}/api/category/${editingCategory.id}/`,
          { name: category },
          { headers: { Authorization: `Bearer ${token}` } }
        );
      } else if (category.trim()) {
        await axios.post(
          `${API_URL}/api/category/`,
          { name: category },
          { headers: { Authorization: `Bearer ${token}` } }
        );
      }
      setCategory('');
      setEditingCategory(null);
      setShowExpenseModal(false);
      fetchFinance();
    } catch (error) {
      console.error('Category error:', error.response?.data || error);
      Alert.alert(t('Error'), t('Failed to add/edit category'));
    }
  };

  const addExpense = async () => {
    try {
      const token = await getAccessToken();
      if (!selectedWallet || !amount || !category.trim()) return Alert.alert(t('Error'), t('Missing fields'));
      const payload = {
        wallet: selectedWallet,
        type: 'expense',
        category: category, // Send string, backend will handle get_or_create
        amount: parseFloat(amount),
        comment: comment || null,
      };
      console.log('Transaction payload (expense):', payload); // Debug log
      await axios.post(
        `${API_URL}/api/transaction/`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setAmount('');
      setCategory('');
      setComment('');
      setShowExpenseModal(false);
      fetchFinance();
      checkLimits(parseFloat(amount));
    } catch (error) {
      console.error('Add expense error:', error.response?.data || error);
      Alert.alert(t('Error'), t('Failed to add expense'));
    }
  };

  const addDebt = async () => {
    try {
      const token = await getAccessToken(); // SecureStore орнына utils қолданамыз
      if (!token) return Alert.alert(t('Error'), t('No authentication token found'));
      await axios.post(
        `${API_URL}/api/debt/`,
        {
          type: debtType,
          counterparty,
          amount: parseFloat(amount),
          due_date: dueDate,
          comment: comment || null,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setShowDebtModal(false);
      setAmount('');
      setCounterparty('');
      setDueDate('');
      setComment('');
      fetchFinance();
    } catch (error) {
      console.error('Add debt error:', error);
      Alert.alert(t('Error'), t('Failed to add debt'));
    }
  };

  const deleteWallet = async (id) => {
    try {
      const token = await getAccessToken();
      if (!token) return Alert.alert(t('Error'), t('No authentication token found'));
      await axios.delete(`${API_URL}/api/wallet/${id}/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      fetchFinance();
    } catch (error) {
      console.error('Delete wallet error:', error);
      Alert.alert(t('Error'), t('Failed to delete wallet'));
    }
  };

  const deleteCategory = async (id) => {
    try {
      const token = await getAccessToken(); // SecureStore орнына utils қолданамыз
      if (!token) return Alert.alert(t('Error'), t('No authentication token found'));
      await axios.delete(`${API_URL}/api/category/${id}/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      fetchFinance();
    } catch (error) {
      console.error('Delete category error:', error);
      Alert.alert(t('Error'), t('Failed to delete category'));
    }
  };

  const getCategoryIcon = (name) => {
    const map = {
      'Обучение': 'book',
      'Секции': 'futbol',
      'Транспорт': 'car',
      'Еда': 'utensils',
      'Подарок другу': 'gift',
      'Другие': 'question-circle',
      'Salary': 'money-bill',
      'Cash': 'money-bill',
      'Card': 'credit-card',
      'Halyq Bank': 'landmark',
      'Kaspi Bank': 'landmark',
      'Kaspi': 'landmark', // Added for potential 'Kaspi' wallet name
      'Наличные': 'money-bill',
    };
    return map[name] || 'plus-circle';
  };

  const getNeonColor = (name) => {
    const map = {
      'Еда': '#FF5733', // Қызыл-қызғылт неон
      'Транспорт': '#3498DB', // Көк неон
      'Обучение': '#00FF00', // Жасыл неон
      'Секции': '#FF00FF', // Қызғылт неон
      'Подарок другу': '#FFFF00', // Сары неон
      'Другие': '#00FFFF', // Көгілдір неон
      // Wallets үшін
      'Cash': '#00FF00',
      'Card': '#3498DB',
      'Kaspi': '#FF5733',
      // Қосымша қажет болса, қосыңыз
    };
    return map[name] || '#00FF00'; // Default жасыл неон
  };

  const handleItemPress = (item, type) => {
    setSelectedItem(item);
    setItemType(type);
    setShowActionModal(true);
  };

  const performAction = (action) => {
    setShowActionModal(false);
    if (action === 'view') {
      if (itemType === 'wallet') navigation.navigate('WalletDetail', { walletId: selectedItem.id });
      if (itemType === 'category') navigation.navigate('CategoryDetail', { categoryId: selectedItem.id });
    } else if (action === 'edit') {
      if (itemType === 'wallet') {
        setEditingWallet(selectedItem);
        setWalletName(selectedItem.name);
        setShowWalletModal(true);
      } else if (itemType === 'category') {
        setEditingCategory(selectedItem);
        setCategory(selectedItem.name);
        setShowExpenseModal(true);
      }
    } else if (action === 'delete') {
      if (itemType === 'wallet') deleteWallet(selectedItem.id);
      if (itemType === 'category') deleteCategory(selectedItem.id);
    }
  };

  const renderCategoryItem = (item, index) => {
    const neonColor = getNeonColor(item.name);
    return (
      <TouchableOpacity key={index} onPress={() => handleItemPress(item, 'category')}>
        <View style={[styles.circleItem, { shadowColor: neonColor, borderColor: neonColor }]}>
          <FontAwesome5 name={getCategoryIcon(item.name)} size={32} color="#FFF" />
          <Text style={styles.categoryText}>{t(item.name)}</Text>
          <Text style={styles.amountText}>{item.amount}₸</Text>
        </View>
      </TouchableOpacity>
    );
  };

  const renderWalletItem = (w, index) => {
    const neonColor = getNeonColor(w.name);
    return (
      <TouchableOpacity key={index} onPress={() => handleItemPress(w, 'wallet')}>
        <View style={[styles.circleItem, { shadowColor: neonColor, borderColor: neonColor }]}>
          <FontAwesome5 name={getCategoryIcon(w.name)} size={32} color="#FFF" />
          <Text style={styles.categoryText}>{t(w.name)}</Text>
          <Text style={styles.amountText}>{w.balance}₸</Text>
        </View>
      </TouchableOpacity>
    );
  };

  const renderIncomeItem = () => (
    <TouchableOpacity onLongPress={() => setShowIncomeModal(true)}>
      <View style={[styles.circleItem, { shadowColor: '#4CAF50', borderColor: '#4CAF50' }]}>
        <FontAwesome5 name="money-bill" size={32} color="#4CAF50" />
        <Text style={styles.categoryText}>{t('Income')}</Text>
        <Text style={styles.amountText}>{financeData.income}₸</Text>
      </View>
    </TouchableOpacity>
  );

  const renderDebtItem = (item, index) => {
    const isOverdue = new Date(item.due_date) < new Date() && !item.returned;
    const neonColor = isOverdue ? '#FF3131' : (item.type === 'lent' ? '#4CAF50' : '#F44336');
    return (
      <View key={index} style={[styles.circleItem, { shadowColor: neonColor, borderColor: neonColor }, isOverdue && styles.overdueItem]}>
        <FontAwesome5 name={item.type === 'lent' ? 'arrow-up' : 'arrow-down'} size={28} color={item.type === 'lent' ? '#4CAF50' : '#F44336'} />
        <Text style={styles.categoryText}>{t(item.type)} — {item.counterparty}</Text>
        <Text style={styles.amountText}>{item.amount}₸</Text>
        <Text style={styles.dateText}>{item.due_date}</Text>
        {isOverdue && <Text style={styles.overdueText}>{t('Overdue!')}</Text>}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 100 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Dynamic Date */}
        <Text style={styles.date}>{currentDate}</Text>

        {/* Income Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('Income')}</Text>
          <Text style={styles.totalAmount}>{financeData.income}₸</Text>
          <View style={styles.itemRow}>
            {renderIncomeItem()}
            <TouchableOpacity style={styles.addButton} onPress={() => setShowIncomeModal(true)}>
              <Text style={styles.addText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Wallets */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('Wallets')}</Text>
          <Text style={styles.totalAmount}>
            {financeData.wallets.reduce((sum, w) => sum + parseFloat(w.balance || 0), 0)}₸
          </Text>
          <View style={styles.itemRow}>
            {financeData.wallets.map((w, index) => renderWalletItem(w, index))}
            <TouchableOpacity style={styles.addButton} onPress={() => setShowWalletModal(true)}>
              <Text style={styles.addText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Expenses */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('Expenses')}</Text>
          <Text style={styles.totalAmount}>{financeData.expenses}₸</Text>
          <View style={styles.itemRow}>
            {financeData.categories.map((item, index) => renderCategoryItem(item, index))}
            <TouchableOpacity style={styles.addButton} onPress={() => setShowExpenseModal(true)}>
              <Text style={styles.addText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Debts */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('Debts')}</Text>
          <View style={styles.itemRow}>
            {financeData.debts.map((item, index) => renderDebtItem(item, index))}
            <TouchableOpacity style={styles.addButton} onPress={() => setShowDebtModal(true)}>
              <Text style={styles.addText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* Modals */}
      <Modal visible={showIncomeModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{t('Add Income')}</Text>
            <TextInput style={styles.input} placeholder={t('Amount')} value={amount} onChangeText={setAmount} keyboardType="numeric" />
            <TextInput style={styles.input} placeholder={t('Comment (optional)')} value={comment} onChangeText={setComment} />
            <Picker selectedValue={selectedWallet} onValueChange={setSelectedWallet} style={styles.picker}>
              {financeData.wallets.map((w) => (
                <Picker.Item key={w.id} label={w.name} value={w.id} />
              ))}
            </Picker>
            <View style={styles.modalButtons}>
              <Button title={t('Add')} onPress={addIncomeAndWallet} />
              <Button title={t('Cancel')} onPress={() => { setShowIncomeModal(false); setAmount(''); setComment(''); }} color="red" />
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={showWalletModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{editingWallet ? t('Edit Wallet') : t('Add Wallet')}</Text>
            <TextInput style={styles.input} placeholder={t('Wallet Name')} value={walletName} onChangeText={setWalletName} />
            <View style={styles.modalButtons}>
              <Button title={editingWallet ? t('Update') : t('Add')} onPress={addIncomeAndWallet} />
              <Button title={t('Cancel')} onPress={() => { setShowWalletModal(false); setEditingWallet(null); setWalletName(''); }} color="red" />
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={showExpenseModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{editingCategory ? t('Edit Category') : t('Add Expense')}</Text>
            <TextInput style={styles.input} placeholder={t('Category Name')} value={category} onChangeText={setCategory} />
            {editingCategory === null && (
              <>
                <TextInput style={styles.input} placeholder={t('Amount')} value={amount} onChangeText={setAmount} keyboardType="numeric" />
                <TextInput style={styles.input} placeholder={t('Comment (optional)')} value={comment} onChangeText={setComment} />
                <Picker selectedValue={selectedWallet} onValueChange={setSelectedWallet} style={styles.picker}>
                  {financeData.wallets.map((w) => (
                    <Picker.Item key={w.id} label={w.name} value={w.id} />
                  ))}
                </Picker>
                <View style={styles.modalButtons}>
                  <Button title={t('Add Expense')} onPress={addExpense} />
                  <Button title={t('Cancel')} onPress={() => { setShowExpenseModal(false); setCategory(''); setAmount(''); setComment(''); }} color="red" />
                </View>
              </>
            )}
            {editingCategory && (
              <View style={styles.modalButtons}>
                <Button title={t('Save Category')} onPress={addOrEditExpenseCategory} />
                <Button title={t('Cancel')} onPress={() => { setShowExpenseModal(false); setEditingCategory(null); setCategory(''); }} color="red" />
              </View>
            )}
          </View>
        </View>
      </Modal>

      <Modal visible={showDebtModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{t('Add Debt')}</Text>
            <Picker selectedValue={debtType} onValueChange={setDebtType} style={styles.picker}>
              <Picker.Item label={t('I lent')} value="lent" />
              <Picker.Item label={t('I borrowed')} value="borrowed" />
            </Picker>
            <TextInput style={styles.input} placeholder={t('Counterparty')} value={counterparty} onChangeText={setCounterparty} />
            <TextInput style={styles.input} placeholder={t('Amount')} value={amount} onChangeText={setAmount} keyboardType="numeric" />
            <TextInput style={styles.input} placeholder={t('Due Date (YYYY-MM-DD)')} value={dueDate} onChangeText={setDueDate} />
            <TextInput style={styles.input} placeholder={t('Comment (optional)')} value={comment} onChangeText={setComment} />
            <View style={styles.modalButtons}>
              <Button title={t('Add')} onPress={addDebt} />
              <Button title={t('Cancel')} onPress={() => setShowDebtModal(false)} color="red" />
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={showActionModal} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Button title={t('View Details')} onPress={() => performAction('view')} />
            <Button title={t('Edit')} onPress={() => performAction('edit')} />
            <Button title={t('Delete')} onPress={() => performAction('delete')} color="red" />
            <Button title={t('Cancel')} onPress={() => setShowActionModal(false)} color="gray" />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212', paddingTop: 40 },
  date: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '700',
    textAlign: 'center',
    marginVertical: 20,
    textShadowColor: 'rgba(255,255,255,0.2)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  section: { marginBottom: 30 },
  sectionTitle: { color: '#FFF', fontSize: 22, fontWeight: '700', marginBottom: 8 },
  totalAmount: { color: '#FFCA28', fontSize: 20, fontWeight: '600', marginBottom: 10 },
  itemRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start' },
  circleItem: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
    margin: 8,
    padding: 8,
    borderWidth: 2,
    // Неон эффектісі үшін shadow қосу
    shadowOffset: { width: 0, height: 0 }, // Ортадан шашатын glow үшін
    shadowOpacity: 0.8, // Қанықтылық
    shadowRadius: 15, // Blur эффектісі (үлкен болса, неон күшейеді)
    elevation: 10, // Android-қа (shadow-ді күшейтеді)
  },
  overdueItem: { backgroundColor: 'rgba(255,49,49,0.2)' },
  categoryText: { color: '#FFF', fontSize: 11, textAlign: 'center', marginTop: 4 },
  amountText: { color: '#FFCA28', fontSize: 12, fontWeight: 'bold', marginTop: 2 },
  dateText: { color: '#AAA', fontSize: 9 },
  overdueText: { color: '#FF3131', fontSize: 10, fontWeight: 'bold' },
  addButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(76,175,80,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    margin: 15,
    shadowColor: '#4CAF50',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 10,
    elevation: 5,
  },
  addText: { color: '#4CAF50', fontSize: 30, fontWeight: 'bold' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { backgroundColor: '#1E1E1E', padding: 20, borderRadius: 16, width: '85%', maxHeight: '80%' },
  modalTitle: { color: '#FFF', fontSize: 20, fontWeight: 'bold', marginBottom: 15, textAlign: 'center' },
  input: { backgroundColor: '#333', color: '#FFF', padding: 12, borderRadius: 8, marginVertical: 8 },
  picker: { backgroundColor: '#333', color: '#FFF', marginVertical: 8 },
  modalButtons: { marginTop: 10, flexDirection: 'row', justifyContent: 'space-around' },
});