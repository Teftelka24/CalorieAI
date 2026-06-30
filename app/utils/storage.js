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

export async function getActivity() {
  const data = await AsyncStorage.getItem('activity_today');
  return data ? JSON.parse(data) : { level: 'normal', calories: 2400 };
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

// ===== Личная база блюд =====

export async function getFoodBase() {
  const data = await AsyncStorage.getItem('food_base');
  return data ? JSON.parse(data) : [];
}

export async function saveFoodToBase(meal) {
  const base = await getFoodBase();
  // Ищем дубль по названию (без учёта регистра)
  const existingIndex = base.findIndex(
    f => f.name.toLowerCase().trim() === meal.name.toLowerCase().trim()
  );

  const foodItem = {
    name: meal.name,
    portion_g: meal.portion_g,
    calories: meal.calories,
    protein_g: meal.protein_g,
    fat_g: meal.fat_g,
    carbs_g: meal.carbs_g,
    amino_acids: meal.amino_acids,
    confidence: meal.confidence,
    usedCount: 1,
    lastUsed: new Date().toISOString(),
  };

  if (existingIndex >= 0) {
    // Обновляем существующее, увеличиваем счётчик использований
    foodItem.usedCount = (base[existingIndex].usedCount || 1) + 1;
    base[existingIndex] = foodItem;
  } else {
    base.push(foodItem);
  }

  await AsyncStorage.setItem('food_base', JSON.stringify(base));
}

export async function deleteFoodFromBase(name) {
  const base = await getFoodBase();
  const filtered = base.filter(f => f.name !== name);
  await AsyncStorage.setItem('food_base', JSON.stringify(filtered));
}