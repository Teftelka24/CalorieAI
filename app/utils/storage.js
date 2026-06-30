import AsyncStorage from '@react-native-async-storage/async-storage';

const TODAY_KEY = () => {
  const d = new Date();
  return `meals_${d.getFullYear()}_${d.getMonth()}_${d.getDate()}`;
};

const DAY_STATUS_KEY = () => {
  const d = new Date();
  return `day_status_${d.getFullYear()}_${d.getMonth()}_${d.getDate()}`;
};

export async function saveMeal(meal) {
  const key = TODAY_KEY();
  const existing = await getMeals();
  const updated = [...existing, { ...meal, time: new Date().toISOString() }];
  await AsyncStorage.setItem(key, JSON.stringify(updated));
}

export async function getMeals(date) {
  const key = date || TODAY_KEY();
  const data = await AsyncStorage.getItem(key);
  return data ? JSON.parse(data) : [];
}

export async function getDayStats() {
  const meals = await getMeals();
  return meals.reduce(
    (acc, meal) => ({
      calories: acc.calories + (meal.calories || 0),
      protein_g: acc.protein_g + (meal.protein_g || 0),
      fat_g: acc.fat_g + (meal.fat_g || 0),
      carbs_g: acc.carbs_g + (meal.carbs_g || 0),
    }),
    { calories: 0, protein_g: 0, fat_g: 0, carbs_g: 0 }
  );
}

export async function getApiKey() {
  return await AsyncStorage.getItem('api_key');
}

export async function saveApiKey(key) {
  await AsyncStorage.setItem('api_key', key);
}

export async function getActivity() {
  const data = await AsyncStorage.getItem('activity_today');
  return data ? JSON.parse(data) : { level: 'normal', calories: 2400 };
}

export async function saveActivity(activity) {
  await AsyncStorage.setItem('activity_today', JSON.stringify(activity));
}

export async function isDayFinished() {
  const key = DAY_STATUS_KEY();
  const data = await AsyncStorage.getItem(key);
  return data === 'finished';
}

export async function finishDay() {
  const key = DAY_STATUS_KEY();
  await AsyncStorage.setItem(key, 'finished');
}

export async function unfinishDay() {
  const key = DAY_STATUS_KEY();
  await AsyncStorage.removeItem(key);
}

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

export async function updateMeal(dayKey, mealIndex, updatedMeal) {
  const meals = await getMeals(dayKey);
  meals[mealIndex] = { ...meals[mealIndex], ...updatedMeal };
  await AsyncStorage.setItem(dayKey, JSON.stringify(meals));
}