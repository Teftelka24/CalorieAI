// Все постоянные значения приложения в одном месте

// API
export const API_URL = 'https://api.proxyapi.ru/anthropic/v1/messages';
export const API_MODEL = 'claude-sonnet-4-6';
export const API_VERSION = '2023-06-01';

// Цветовая палитра и CONFIDENCE_CONFIG переехали в utils/theme.js (зависят от светлой/тёмной темы)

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

// Русские подписи аминокислот (ключи совпадают с ответом Claude и AMINO_GOALS)
export const AMINO_LABELS = {
  valine: 'Валин',
  leucine: 'Лейцин',
  isoleucine: 'Изолейцин',
  lysine: 'Лизин',
  methionine: 'Метионин',
  threonine: 'Треонин',
  tryptophan: 'Триптофан',
  phenylalanine: 'Фенилаланин',
  histidine: 'Гистидин',
};

// Уровни активности для онбординга (множители TDEE по формуле Миффлина)
export const ONBOARDING_ACTIVITY = [
  { key: 'sedentary', label: 'Сидячий образ жизни', desc: 'Мало или совсем нет физической активности', multiplier: 1.2 },
  { key: 'light', label: 'Лёгкая активность', desc: 'Лёгкие тренировки 1–3 раза в неделю', multiplier: 1.375 },
  { key: 'moderate', label: 'Умеренная активность', desc: 'Тренировки 3–5 раз в неделю', multiplier: 1.55 },
  { key: 'active', label: 'Высокая активность', desc: 'Интенсивные тренировки 6–7 раз в неделю', multiplier: 1.725 },
  { key: 'veryActive', label: 'Очень высокая активность', desc: 'Физическая работа и тренировки каждый день', multiplier: 1.9 },
];

// Цели по питанию
export const GOALS = [
  { key: 'recomp', label: 'Рекомпозиция', desc: 'Терять жир и набирать мышцы одновременно', icon: 'sync-outline', proteinPerKg: 2.0 },
  { key: 'lose', label: 'Похудение', desc: 'Снижение веса за счёт дефицита калорий', icon: 'trending-down-outline', proteinPerKg: 1.8 },
  { key: 'gain', label: 'Набор массы', desc: 'Профицит калорий для роста мышц', icon: 'barbell-outline', proteinPerKg: 1.9 },
  { key: 'maintain', label: 'Поддержание', desc: 'Сохранение текущего веса и формы', icon: 'infinite-outline', proteinPerKg: 1.6 },
];

// Время напоминания о завершении дня (часы, минуты)
export const REMINDER_TIME = { hour: 21, minute: 0 };