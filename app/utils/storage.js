import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDayKey } from './helpers';
import { sumMacros } from './helpers';

const DAY_STATUS_KEY = () => `day_status_${getDayKey().replace('meals_', '')}`;

// ===== Приёмы пищи =====

export async function saveMeal(meal) {
  const key = getDayKey();
  const existing = await getMeals();
  const updated = [...existing, { ...meal, time: new Date().toISOString() }];
  await AsyncStorage.setItem(key, JSON.stringify(updated));
}

export async function getMeals(dayKey) {
  const key = dayKey || getDayKey();
  const data = await AsyncStorage.getItem(key);
  return data ? JSON.parse(data) : [];
}

export async function updateMeal(dayKey, mealIndex, updatedMeal) {
  const meals = await getMeals(dayKey);
  meals[mealIndex] = { ...meals[mealIndex], ...updatedMeal };
  await AsyncStorage.setItem(dayKey, JSON.stringify(meals));
}

export async function deleteMeal(dayKey, mealIndex) {
  const meals = await getMeals(dayKey);
  meals.splice(mealIndex, 1);
  await AsyncStorage.setItem(dayKey, JSON.stringify(meals));
}

export async function getDayStats() {
  const meals = await getMeals();
  return sumMacros(meals);
}

// ===== API-ключ =====

export async function getApiKey() {
  return await AsyncStorage.getItem('api_key');
}

export async function saveApiKey(key) {
  await AsyncStorage.setItem('api_key', key);
}

// ===== Активность на сегодня =====
// Хранит только уровень ({ level }); норма калорий считается из профиля,
// а не из активности (по новому дизайну).

export async function getActivity() {
  const data = await AsyncStorage.getItem('activity_today');
  return data ? JSON.parse(data) : null;
}

export async function saveActivity(activity) {
  await AsyncStorage.setItem('activity_today', JSON.stringify(activity));
}

// ===== Статус завершения дня =====

export async function isDayFinished() {
  const data = await AsyncStorage.getItem(DAY_STATUS_KEY());
  return data === 'finished';
}

export async function finishDay() {
  await AsyncStorage.setItem(DAY_STATUS_KEY(), 'finished');
}

export async function unfinishDay() {
  await AsyncStorage.removeItem(DAY_STATUS_KEY());
}

// ===== Профиль пользователя =====

export async function getUserProfile() {
  const data = await AsyncStorage.getItem('user_profile');
  return data ? JSON.parse(data) : null;
}

export async function saveUserProfile(profile) {
  await AsyncStorage.setItem('user_profile', JSON.stringify(profile));
}

export async function isOnboardingDone() {
  const data = await AsyncStorage.getItem('onboarding_done');
  return data === 'true';
}

export async function completeOnboarding() {
  await AsyncStorage.setItem('onboarding_done', 'true');
}

// ===== Избранное (Мои продукты) =====

export async function getFavorites() {
  const data = await AsyncStorage.getItem('favorites');
  return data ? JSON.parse(data) : [];
}

export async function addFavorite(food) {
  const favorites = await getFavorites();
  const filtered = favorites.filter(f => f.name !== food.name);
  await AsyncStorage.setItem('favorites', JSON.stringify([...filtered, food]));
}

export async function removeFavorite(name) {
  const favorites = await getFavorites();
  await AsyncStorage.setItem('favorites', JSON.stringify(favorites.filter(f => f.name !== name)));
}

// ===== Вес =====

export async function getWeightLog() {
  const data = await AsyncStorage.getItem('weight_log');
  return data ? JSON.parse(data) : [];
}

export async function addWeightEntry(weight) {
  const log = await getWeightLog();
  const today = getDayKey().replace('meals_', '');
  const filtered = log.filter(e => e.day !== today);
  const updated = [...filtered, { day: today, date: new Date().toISOString(), weight }];
  await AsyncStorage.setItem('weight_log', JSON.stringify(updated));

  const profile = await getUserProfile();
  if (profile) await saveUserProfile({ ...profile, weight });
}

// ===== Экспорт / импорт данных =====
// api_key не экспортируется, чтобы не улетал в мессенджеры/почту при шаринге бэкапа

export async function exportAllData() {
  const keys = await AsyncStorage.getAllKeys();
  const relevant = keys.filter(k => k !== 'api_key');
  const pairs = await AsyncStorage.multiGet(relevant);
  return JSON.stringify(Object.fromEntries(pairs));
}

export async function importAllData(json) {
  const data = JSON.parse(json);
  await AsyncStorage.multiSet(Object.entries(data));
}

// ===== Тема =====

export async function getThemeMode() {
  return await AsyncStorage.getItem('theme_mode');
}

export async function saveThemeMode(mode) {
  await AsyncStorage.setItem('theme_mode', mode);
}