import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { useState } from 'react';
import { saveUserProfile, completeOnboarding } from '../utils/storage';

const GOALS = [
  { key: 'recomp', label: '⚖️ Рекомпозиция', desc: 'Убрать жир и набрать мышцы' },
  { key: 'loss', label: '📉 Похудение', desc: 'Снизить вес' },
  { key: 'gain', label: '📈 Набор массы', desc: 'Набрать мышечную массу' },
  { key: 'maintain', label: '🎯 Поддержание', desc: 'Сохранить текущую форму' },
];

const ACTIVITY_LEVELS = [
  { key: 'sedentary', label: '🛋 Малоподвижный', desc: 'Сидячая работа, редкие прогулки', multiplier: 1.2 },
  { key: 'light', label: '🚶 Лёгкая активность', desc: 'Прогулки, лёгкие тренировки 1-3 раза', multiplier: 1.375 },
  { key: 'moderate', label: '🏃 Умеренная', desc: 'Тренировки 3-5 раз в неделю', multiplier: 1.55 },
  { key: 'active', label: '💪 Высокая', desc: 'Интенсивные тренировки 6-7 раз', multiplier: 1.725 },
];

function calculateGoals(weight, height, age, gender, goal, activityMultiplier) {
  // Формула Миффлина-Сан Жеора
  const bmr = gender === 'male'
    ? 10 * weight + 6.25 * height - 5 * age + 5
    : 10 * weight + 6.25 * height - 5 * age - 161;

  const tdee = Math.round(bmr * activityMultiplier);

  let calories;
  switch (goal) {
    case 'loss': calories = Math.round(tdee * 0.8); break;
    case 'gain': calories = Math.round(tdee * 1.1); break;
    case 'recomp': calories = Math.round(tdee * 0.95); break;
    default: calories = tdee;
  }

  return {
    calories,
    protein_g: Math.round(weight * 2),
    fat_g: Math.round(weight * 0.9),
    carbs_g: Math.round((calories - weight * 2 * 4 - weight * 0.9 * 9) / 4),
  };
}

export default function OnboardingScreen({ onDone }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [gender, setGender] = useState('male');
  const [age, setAge] = useState('');
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');
  const [goal, setGoal] = useState('recomp');
  const [activity, setActivity] = useState('moderate');

  const steps = ['Привет!', 'О тебе', 'Параметры', 'Цель', 'Активность'];

  const handleFinish = async () => {
    const selectedActivity = ACTIVITY_LEVELS.find(a => a.key === activity);
    const goals = calculateGoals(
      parseFloat(weight),
      parseFloat(height),
      parseInt(age),
      gender,
      goal,
      selectedActivity.multiplier
    );

    await saveUserProfile({
      name,
      gender,
      age: parseInt(age),
      weight: parseFloat(weight),
      height: parseFloat(height),
      goal,
      activity,
      goals,
    });
    await completeOnboarding();
    onDone();
  };

  const canNext = () => {
    if (step === 0) return name.trim().length > 0;
    if (step === 2) return weight && height && age;
    return true;
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>

        {/* Прогресс */}
        <View style={styles.progressRow}>
          {steps.map((_, i) => (
            <View key={i} style={[styles.progressDot, i <= step && styles.progressDotActive]} />
          ))}
        </View>

        {/* Шаг 0 — Имя */}
        {step === 0 && (
          <View style={styles.stepBox}>
            <Text style={styles.emoji}>👋</Text>
            <Text style={styles.stepTitle}>Привет! Как тебя зовут?</Text>
            <Text style={styles.stepDesc}>Это поможет персонализировать рекомендации</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Твоё имя"
              autoFocus
            />
          </View>
        )}

        {/* Шаг 1 — Пол */}
        {step === 1 && (
          <View style={styles.stepBox}>
            <Text style={styles.emoji}>⚧</Text>
            <Text style={styles.stepTitle}>Твой пол</Text>
            <Text style={styles.stepDesc}>Влияет на расчёт калорий</Text>
            <View style={styles.genderRow}>
              <TouchableOpacity
                style={[styles.genderBtn, gender === 'male' && styles.genderBtnActive]}
                onPress={() => setGender('male')}
              >
                <Text style={styles.genderIcon}>👨</Text>
                <Text style={styles.genderLabel}>Мужчина</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.genderBtn, gender === 'female' && styles.genderBtnActive]}
                onPress={() => setGender('female')}
              >
                <Text style={styles.genderIcon}>👩</Text>
                <Text style={styles.genderLabel}>Женщина</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Шаг 2 — Параметры */}
        {step === 2 && (
          <View style={styles.stepBox}>
            <Text style={styles.emoji}>📏</Text>
            <Text style={styles.stepTitle}>Твои параметры</Text>
            <Text style={styles.stepDesc}>Нужны для точного расчёта нормы калорий</Text>
            <Text style={styles.inputLabel}>Возраст</Text>
            <TextInput
              style={styles.input}
              value={age}
              onChangeText={setAge}
              placeholder="25"
              keyboardType="numeric"
            />
            <Text style={styles.inputLabel}>Вес (кг)</Text>
            <TextInput
              style={styles.input}
              value={weight}
              onChangeText={setWeight}
              placeholder="74"
              keyboardType="numeric"
            />
            <Text style={styles.inputLabel}>Рост (см)</Text>
            <TextInput
              style={styles.input}
              value={height}
              onChangeText={setHeight}
              placeholder="176"
              keyboardType="numeric"
            />
          </View>
        )}

        {/* Шаг 3 — Цель */}
        {step === 3 && (
          <View style={styles.stepBox}>
            <Text style={styles.emoji}>🎯</Text>
            <Text style={styles.stepTitle}>Твоя цель</Text>
            {GOALS.map(g => (
              <TouchableOpacity
                key={g.key}
                style={[styles.optionCard, goal === g.key && styles.optionCardActive]}
                onPress={() => setGoal(g.key)}
              >
                <Text style={styles.optionLabel}>{g.label}</Text>
                <Text style={styles.optionDesc}>{g.desc}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Шаг 4 — Активность */}
        {step === 4 && (
          <View style={styles.stepBox}>
            <Text style={styles.emoji}>🏃</Text>
            <Text style={styles.stepTitle}>Уровень активности</Text>
            <Text style={styles.stepDesc}>В среднем за неделю</Text>
            {ACTIVITY_LEVELS.map(a => (
              <TouchableOpacity
                key={a.key}
                style={[styles.optionCard, activity === a.key && styles.optionCardActive]}
                onPress={() => setActivity(a.key)}
              >
                <Text style={styles.optionLabel}>{a.label}</Text>
                <Text style={styles.optionDesc}>{a.desc}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Кнопки навигации */}
        <View style={styles.navRow}>
          {step > 0 && (
            <TouchableOpacity style={styles.backBtn} onPress={() => setStep(s => s - 1)}>
              <Text style={styles.backBtnText}>← Назад</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.nextBtn, !canNext() && styles.nextBtnDisabled, step === 0 && { flex: 1 }]}
            onPress={() => step < 4 ? setStep(s => s + 1) : handleFinish()}
            disabled={!canNext()}
          >
            <Text style={styles.nextBtnText}>
              {step === 4 ? '🚀 Начать!' : 'Далее →'}
            </Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 24, paddingTop: 60, gap: 24 },
  progressRow: { flexDirection: 'row', gap: 8, justifyContent: 'center' },
  progressDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#eee' },
  progressDotActive: { backgroundColor: '#4CAF50', width: 24 },
  stepBox: { gap: 12 },
  emoji: { fontSize: 48, textAlign: 'center' },
  stepTitle: { fontSize: 24, fontWeight: 'bold', color: '#1a1a1a', textAlign: 'center' },
  stepDesc: { fontSize: 14, color: '#888', textAlign: 'center' },
  inputLabel: { fontSize: 14, color: '#888' },
  input: {
    borderWidth: 1, borderColor: '#ddd', borderRadius: 12,
    padding: 14, fontSize: 16, backgroundColor: '#f9f9f9',
  },
  genderRow: { flexDirection: 'row', gap: 12 },
  genderBtn: {
    flex: 1, padding: 20, borderRadius: 16, alignItems: 'center',
    borderWidth: 2, borderColor: '#eee', backgroundColor: '#f9f9f9', gap: 8,
  },
  genderBtnActive: { borderColor: '#4CAF50', backgroundColor: '#f0f9f0' },
  genderIcon: { fontSize: 32 },
  genderLabel: { fontSize: 15, fontWeight: '600', color: '#1a1a1a' },
  optionCard: {
    padding: 16, borderRadius: 12, borderWidth: 2,
    borderColor: '#eee', backgroundColor: '#f9f9f9', gap: 4,
  },
  optionCardActive: { borderColor: '#4CAF50', backgroundColor: '#f0f9f0' },
  optionLabel: { fontSize: 15, fontWeight: '600', color: '#1a1a1a' },
  optionDesc: { fontSize: 13, color: '#888' },
  navRow: { flexDirection: 'row', gap: 12, marginTop: 8 },
  backBtn: {
    padding: 16, borderRadius: 12, alignItems: 'center',
    backgroundColor: '#f5f5f5', paddingHorizontal: 20,
  },
  backBtnText: { fontSize: 15, color: '#888', fontWeight: '600' },
  nextBtn: {
    flex: 1, backgroundColor: '#4CAF50', borderRadius: 12,
    padding: 16, alignItems: 'center',
  },
  nextBtnDisabled: { backgroundColor: '#ccc' },
  nextBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});