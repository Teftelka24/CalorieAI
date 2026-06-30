import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Text } from 'react-native';
import { useState, useEffect } from 'react';
import HomeScreen from './app/screens/HomeScreen';
import CameraScreen from './app/screens/CameraScreen';
import HistoryScreen from './app/screens/HistoryScreen';
import SettingsScreen from './app/screens/SettingsScreen';
import OnboardingScreen from './app/screens/OnboardingScreen';
import StatsScreen from './app/screens/StatsScreen';
import { isOnboardingDone } from './app/utils/storage';
import MyFoodsScreen from './app/screens/MyFoodsScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function Tabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ size }) => {
          const icons = {
            Главная: '🏠', Камера: '📷', История: '📋', Настройки: '⚙️',
          };
          return <Text style={{ fontSize: size }}>{icons[route.name]}</Text>;
        },
        tabBarActiveTintColor: '#4CAF50',
        tabBarInactiveTintColor: 'gray',
        headerShown: false,
      })}
    >
      <Tab.Screen name="Главная" component={HomeScreen} />
      <Tab.Screen name="Камера" component={CameraScreen} />
      <Tab.Screen name="История" component={HistoryScreen} />
      <Tab.Screen name="Настройки" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

export default function App() {
  const [onboarded, setOnboarded] = useState(null);

  useEffect(() => {
    isOnboardingDone().then(done => setOnboarded(done));
  }, []);

  if (onboarded === null) return null;

  if (!onboarded) {
    return <OnboardingScreen onDone={() => setOnboarded(true)} />;
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Tabs" component={Tabs} />
        <Stack.Screen
          name="Stats"
          component={StatsScreen}
          options={{ presentation: 'card', animation: 'slide_from_right' }}
        />
        <Stack.Screen
          name="MyFoods"
          component={MyFoodsScreen}
          options={{ presentation: 'card', animation: 'slide_from_right' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}