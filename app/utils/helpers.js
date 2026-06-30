// Вспомогательные функции, используемые в разных экранах

// Пересчёт КБЖУ и аминокислот при изменении граммовки.
// base — объект с исходными значениями, newPortion — новый вес в граммах.
export function recalcByPortion(base, newPortion) {
  if (!base || !newPortion) return base;
  const ratio = newPortion / base.portion_g;
  return {
    ...base,
    portion_g: newPortion,
    calories: Math.round(base.calories * ratio),
    protein_g: round1(base.protein_g * ratio),
    fat_g: round1(base.fat_g * ratio),
    carbs_g: round1(base.carbs_g * ratio),
    amino_acids: scaleAminoAcids(base.amino_acids, ratio),
  };
}

// Пересчёт варианта блюда (данные приходят на 100г) под нужную граммовку
export function variantToPortion(variant, portionG, confidence) {
  const ratio = portionG / 100;
  return {
    ...variant,
    name: variant.name,
    portion_g: portionG,
    calories: Math.round(variant.calories * ratio),
    protein_g: round1(variant.protein_g * ratio),
    fat_g: round1(variant.fat_g * ratio),
    carbs_g: round1(variant.carbs_g * ratio),
    amino_acids: scaleAminoAcids(variant.amino_acids, ratio),
    confidence: confidence || 'medium',
  };
}

// Масштабирование всех аминокислот на коэффициент
function scaleAminoAcids(amino, ratio) {
  return Object.fromEntries(
    Object.entries(amino || {}).map(([k, v]) => [k, round1(v * ratio)])
  );
}

// Округление до 1 знака после запятой
function round1(num) {
  return Math.round(num * 10) / 10;
}

// Вытащить JSON (объект или массив) из ответа Claude.
// Claude иногда оборачивает в ```json или добавляет текст вокруг.
export function parseClaudeJSON(text) {
  const objMatch = text.match(/\{[\s\S]*\}/);
  const arrMatch = text.match(/\[[\s\S]*\]/);
  // Берём то что начинается раньше в тексте
  let match;
  if (objMatch && arrMatch) {
    match = objMatch.index < arrMatch.index ? objMatch : arrMatch;
  } else {
    match = objMatch || arrMatch;
  }
  if (!match) throw new Error('JSON не найден в ответе модели');
  return JSON.parse(match[0]);
}

// Сложить КБЖУ по массиву приёмов пищи
export function sumMacros(meals) {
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

// Сложить аминокислоты по массиву приёмов
export function sumAminoAcids(meals) {
  const amino = {};
  meals.forEach(meal => {
    Object.entries(meal.amino_acids || {}).forEach(([k, v]) => {
      amino[k] = (amino[k] || 0) + v;
    });
  });
  return amino;
}

// ===== Работа с датами =====

// Ключ для AsyncStorage по дню (N дней назад, 0 = сегодня)
export function getDayKey(daysAgo = 0) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return `meals_${d.getFullYear()}_${d.getMonth()}_${d.getDate()}`;
}

// Человекочитаемая метка дня
export function getDayLabel(daysAgo) {
  if (daysAgo === 0) return 'Сегодня';
  if (daysAgo === 1) return 'Вчера';
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}

// Короткая метка дня недели (для графиков)
export function getWeekdayLabel(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toLocaleDateString('ru-RU', { weekday: 'short' });
}

// Формат времени из ISO-строки
export function formatTime(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}