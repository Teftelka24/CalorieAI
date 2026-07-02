import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { View, TouchableOpacity } from 'react-native';
import { useState, useEffect } from 'react';
import HomeScreen from './app/screens/HomeScreen';
import CameraScreen from './app/screens/CameraScreen';
import HistoryScreen from './app/screens/HistoryScreen';
import StatsScreen from './app/screens/StatsScreen';
import SettingsScreen from './app/screens/SettingsScreen';
import OnboardingScreen from './app/screens/OnboardingScreen';
import MyFoodsScreen from './app/screens/MyFoodsScreen';
import { isOnboardingDone } from './app/utils/storage';
import { ThemeProvider, useTheme } from './app/utils/theme';
import { ToastProvider } from './app/utils/toast';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const TAB_ICONS = {
  Главная: 'home',
  История: 'time',
  Статистика: 'stats-chart',
  Настройки: 'settings',
};

// Плавающая круглая кнопка камеры по центру таб-бара (из хендоффа)
function CameraTabButton({ onPress }) {
  const { colors } = useTheme();
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85} style={{ flex: 1, alignItems: 'center' }}>
      <View style={{
        width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary,
        alignItems: 'center', justifyContent: 'center', marginTop: -22,
        shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 4 },
        elevation: 6,
      }}>
        <Ionicons name="camera" size={26} color="#fff" />
      </View>
    </TouchableOpacity>
  );
}

function Tabs() {
  const { colors } = useTheme();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => (
          <Ionicons name={`${TAB_ICONS[route.name]}${focused ? '' : '-outline'}`} size={size} color={color} />
        ),
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textGray,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
        headerShown: false,
      })}
    >
      <Tab.Screen name="Главная" component={HomeScreen} />
      <Tab.Screen name="История" component={HistoryScreen} />
      <Tab.Screen
        name="Камера"
        component={CameraScreen}
        options={{
          tabBarLabel: () => null,
          tabBarButton: (props) => <CameraTabButton {...props} />,
        }}
      />
      <Tab.Screen name="Статистика" component={StatsScreen} />
      <Tab.Screen name="Настройки" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

function RootNavigator() {
  const { colors, isDark } = useTheme();
  const [onboarded, setOnboarded] = useState(null);

  useEffect(() => {
    isOnboardingDone().then(done => setOnboarded(done));
  }, []);

  if (onboarded === null) return null;

  if (!onboarded) {
    return <OnboardingScreen onDone={() => setOnboarded(true)} />;
  }

  const navTheme = {
    ...(isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDark ? DarkTheme.colors : DefaultTheme.colors),
      primary: colors.primary,
      background: colors.bg,
      card: colors.card,
      text: colors.text,
      border: colors.border,
    },
  };

  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Tabs" component={Tabs} />
        <Stack.Screen
          name="MyFoods"
          component={MyFoodsScreen}
          options={{ presentation: 'card', animation: 'slide_from_right' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <RootNavigator />
      </ToastProvider>
    </ThemeProvider>
  );
}
