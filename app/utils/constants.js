// Все постоянные значения приложения в одном месте

// API
export const API_URL = 'https://api.proxyapi.ru/anthropic/v1/messages';
export const API_MODEL = 'claude-sonnet-4-6';
export const API_VERSION = '2023-06-01';

// Цветовая палитра
export const COLORS = {
  primary: '#4CAF50',
  primaryLight: '#f0f9f0',
  primaryBg: '#e8f5e9',
  protein: '#2196F3',
  fat: '#FF9800',
  carbs: '#9C27B0',
  danger: '#f44336',
  dangerBg: '#fff0f0',
  warning: '#FF9800',
  warningBg: '#fff8f0',
  text: '#1a1a1a',
  textGray: '#888',
  textLight: '#aaa',
  bg: '#f5f5f5',
  white: '#fff',
  border: '#ddd',
  borderLight: '#eee',
};

// Незаменимые аминокислоты — дневные нормы (г)
export const AMINO_GOALS = {
  valine: 3.5,
  leucine: 5.5,
  isoleucine: 2.8,
  lysine: 4.5,
  methionine: 1.8,
  threonine: 2.5,
  tryptophan: 0.9,
  phenylalanine: 3.5,
  histidine: 1.5,
};

// Уровни активности на сегодня (для завершения дня)
export const ACTIVITY_LEVELS = [
  { key: 'rest', label: '🛋 Отдых', desc: 'Дома, без нагрузок', calories: 2100 },
  { key: 'normal', label: '🚶 Обычный день', desc: 'Работа, прогулки', calories: 2400 },
  { key: 'light', label: '🏃 Лёгкая тренировка', desc: 'Пробежка, зал', calories: 2700 },
  { key: 'intense', label: '💪 Интенсивная', desc: 'Серьёзная нагрузка', calories: 3100 },
];

// Уровни активности для онбординга (множители TDEE по формуле Миффлина)
export const ONBOARDING_ACTIVITY = [
  { key: 'sedentary', label: '🛋 Малоподвижный', desc: 'Сидячая работа, редкие прогулки', multiplier: 1.2 },
  { key: 'light', label: '🚶 Лёгкая активность', desc: 'Прогулки, тренировки 1-3 раза', multiplier: 1.375 },
  { key: 'moderate', label: '🏃 Умеренная', desc: 'Тренировки 3-5 раз в неделю', multiplier: 1.55 },
  { key: 'active', label: '💪 Высокая', desc: 'Интенсивные тренировки 6-7 раз', multiplier: 1.725 },
];

// Цели по питанию
export const GOALS = [
  { key: 'recomp', label: '⚖️ Рекомпозиция', desc: 'Убрать жир и набрать мышцы' },
  { key: 'loss', label: '📉 Похудение', desc: 'Снизить вес' },
  { key: 'gain', label: '📈 Набор массы', desc: 'Набрать мышечную массу' },
  { key: 'maintain', label: '🎯 Поддержание', desc: 'Сохранить текущую форму' },
];

// Уверенность модели в распознавании
export const CONFIDENCE_CONFIG = {
  high: { label: '✅ Высокая уверенность', color: COLORS.primary, bg: COLORS.primaryLight },
  medium: { label: '⚠️ Средняя уверенность', color: COLORS.warning, bg: COLORS.warningBg },
  low: { label: '❌ Низкая уверенность', color: COLORS.danger, bg: COLORS.dangerBg },
};

// Время напоминания о завершении дня (часы, минуты)
export const REMINDER_TIME = { hour: 21, minute: 0 };