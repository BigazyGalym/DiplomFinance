// App.js
import React from 'react';
import { Text, Image } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

// Screens
import IntroScreen from './screens/IntroScreen';
import LoginScreen from './screens/LoginScreen';
import RegisterScreen from './screens/RegisterScreen';
import HomeScreen from './screens/HomeScreen';
import StoryScreen from './screens/StoryScreen';
import AnalyticsScreen from './screens/AnalyticsScreen';
import LimitScreen from './screens/LimitScreen';
import SettingsScreen from './screens/SettingsScreen';
import SecurityScreen from './screens/SecurityScreen';
import ProfileScreen from './screens/ProfileScreen';
import WalletDetailScreen from './screens/WalletDetailScreen';
import CategoryDetailScreen from './screens/CategoryDetailScreen';

import './i18n';

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        tabBarStyle: { backgroundColor: '#1E1E1E', borderTopColor: '#333' },
        tabBarActiveTintColor: '#FFCA28',
        tabBarInactiveTintColor: '#B0B0B0',
      }}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          tabBarLabel: 'Home',
          tabBarIcon: ({ color, size }) => (
            <Image
              source={require('./assets/Icon/Panel.png')} // Суретті өз жолыңмен ауыстыр
              style={{ width: size, height: size, tintColor: color }}
              resizeMode="contain"
            />
          ),
        }}
      />
      <Tab.Screen
        name="Story"
        component={StoryScreen}
        options={{
          tabBarLabel: 'History',
          tabBarIcon: ({ color, size }) => (
            <Image
              source={require('./assets/Icon/Story.png')} // Суретті өз жолыңмен ауыстыр
              style={{ width: size, height: size, tintColor: color }}
              resizeMode="contain"
            />
          ),
        }}
      />
      <Tab.Screen
        name="Analytics"
        component={AnalyticsScreen}
        options={{
          tabBarLabel: 'Analytics',
          tabBarIcon: ({ color, size }) => (
            <Image
              source={require('./assets/Icon/Analytics.png')} // Суретті өз жолыңмен ауыстыр
              style={{ width: size, height: size, tintColor: color }}
              resizeMode="contain"
            />
          ),
        }}
      />
      <Tab.Screen
        name="Limit"
        component={LimitScreen}
        options={{
          tabBarLabel: 'Limits',
          tabBarIcon: ({ color, size }) => (
            <Image
              source={require('./assets/Icon/Limit.png')} // Суретті өз жолыңмен ауыстыр
              style={{ width: size, height: size, tintColor: color }}
              resizeMode="contain"
            />
          ),
        }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          tabBarLabel: 'Settings',
          tabBarIcon: ({ color, size }) => (
            <Image
              source={require('./assets/Icon/Settings.png')} // Суретті өз жолыңмен ауыстыр
              style={{ width: size, height: size, tintColor: color }}
              resizeMode="contain"
            />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

export default function App() {
  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName="Intro"
        screenOptions={{ headerShown: false }}
      >
        <Stack.Screen name="Intro" component={IntroScreen} />
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Register" component={RegisterScreen} />

        {/* MAIN TABS */}
        <Stack.Screen name="Main" component={MainTabs} />

        {/* EXTRA SCREENS */}
        <Stack.Screen
          name="Security"
          component={SecurityScreen}
          options={{ headerShown: true, title: 'Security' }}
        />
        <Stack.Screen
          name="Profile"
          component={ProfileScreen}
          options={{ headerShown: true, title: 'Profile' }}
        />
        <Stack.Screen
          name="WalletDetail"
          component={WalletDetailScreen}
          options={{ headerShown: true, title: 'Wallet Details' }}
        />
        <Stack.Screen
          name="CategoryDetail"
          component={CategoryDetailScreen}
          options={{ headerShown: true, title: 'Category Details' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
