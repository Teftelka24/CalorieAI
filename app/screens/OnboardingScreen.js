import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { useState } from 'react';
import { saveUserProfile, completeOnboarding } from '../utils/storage';
import { COLORS, GOALS, ONBOARDING_ACTIVITY } from '../utils/constants';

// Расчёт целей по формуле Миффлина-Сан Жеора
function calculateGoals(weight, height, age, gender, goal, activityMultiplier) {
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

  const TOTAL_STEPS = 5;

  const handleFinish = async () => {
    const selectedActivity = ONBOARDING_ACTIVITY.find(a => a.key === activity);
    const goals = calculateGoals(
      parseFloat(weight), parseFloat(height), parseInt(age),
      gender, goal, selectedActivity.multiplier
    );

    await saveUserProfile({
      name, gender,
      age: parseInt(age),
      weight: parseFloat(weight),
      height: parseFloat(height),
      goal, activity, goals,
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

        <View style={styles.progressRow}>
          {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
            <View key={i} style={[styles.progressDot, i <= step && styles.progressDotActive]} />
          ))}
        </View>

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

        {step === 2 && (
          <View style={styles.stepBox}>
            <Text style={styles.emoji}>📏</Text>
            <Text style={styles.stepTitle}>Твои параметры</Text>
            <Text style={styles.stepDesc}>Нужны для точного расчёта нормы калорий</Text>
            <Text style={styles.inputLabel}>Возраст</Text>
            <TextInput style={styles.input} value={age} onChangeText={setAge} placeholder="25" keyboardType="numeric" />
            <Text style={styles.inputLabel}>Вес (кг)</Text>
            <TextInput style={styles.input} value={weight} onChangeText={setWeight} placeholder="74" keyboardType="numeric" />
            <Text style={styles.inputLabel}>Рост (см)</Text>
            <TextInput style={styles.input} value={height} onChangeText={setHeight} placeholder="176" keyboardType="numeric" />
          </View>
        )}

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

        {step === 4 && (
          <View style={styles.stepBox}>
            <Text style={styles.emoji}>🏃</Text>
            <Text style={styles.stepTitle}>Уровень активности</Text>
            <Text style={styles.stepDesc}>В среднем за неделю</Text>
            {ONBOARDING_ACTIVITY.map(a => (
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

        <View style={styles.navRow}>
          {step > 0 && (
            <TouchableOpacity style={styles.backBtn} onPress={() => setStep(s => s - 1)}>
              <Text style={styles.backBtnText}>← Назад</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.nextBtn, !canNext() && styles.nextBtnDisabled, step === 0 && { flex: 1 }]}
            onPress={() => step < TOTAL_STEPS - 1 ? setStep(s => s + 1) : handleFinish()}
            disabled={!canNext()}
          >
            <Text style={styles.nextBtnText}>{step === TOTAL_STEPS - 1 ? '🚀 Начать!' : 'Далее →'}</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.white },
  content: { padding: 24, paddingTop: 60, gap: 24 },
  progressRow: { flexDirection: 'row', gap: 8, justifyContent: 'center' },
  progressDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.borderLight },
  progressDotActive: { backgroundColor: COLORS.primary, width: 24 },
  stepBox: { gap: 12 },
  emoji: { fontSize: 48, textAlign: 'center' },
  stepTitle: { fontSize: 24, fontWeight: 'bold', color: COLORS.text, textAlign: 'center' },
  stepDesc: { fontSize: 14, color: COLORS.textGray, textAlign: 'center' },
  inputLabel: { fontSize: 14, color: COLORS.textGray },
  input: {
    borderWidth: 1, borderColor: COLORS.border, borderRadius: 12,
    padding: 14, fontSize: 16, backgroundColor: '#f9f9f9',
  },
  genderRow: { flexDirection: 'row', gap: 12 },
  genderBtn: {
    flex: 1, padding: 20, borderRadius: 16, alignItems: 'center',
    borderWidth: 2, borderColor: COLORS.borderLight, backgroundColor: '#f9f9f9', gap: 8,
  },
  genderBtnActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  genderIcon: { fontSize: 32 },
  genderLabel: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  optionCard: {
    padding: 16, borderRadius: 12, borderWidth: 2,
    borderColor: COLORS.borderLight, backgroundColor: '#f9f9f9', gap: 4,
  },
  optionCardActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  optionLabel: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  optionDesc: { fontSize: 13, color: COLORS.textGray },
  navRow: { flexDirection: 'row', gap: 12, marginTop: 8 },
  backBtn: {
    padding: 16, borderRadius: 12, alignItems: 'center',
    backgroundColor: COLORS.bg, paddingHorizontal: 20,
  },
  backBtnText: { fontSize: 15, color: COLORS.textGray, fontWeight: '600' },
  nextBtn: { flex: 1, backgroundColor: COLORS.primary, borderRadius: 12, padding: 16, alignItems: 'center' },
  nextBtnDisabled: { backgroundColor: '#ccc' },
  nextBtnText: { color: COLORS.white, fontSize: 16, fontWeight: '600' },
});