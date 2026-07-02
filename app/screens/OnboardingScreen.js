import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { saveUserProfile, completeOnboarding } from '../utils/storage';
import { GOALS, ONBOARDING_ACTIVITY } from '../utils/constants';
import { useTheme, SHADOW } from '../utils/theme';
import { useToast } from '../utils/toast';

const GENDER_OPTIONS = [
  { key: 'male', label: 'Мужской', icon: 'male-outline' },
  { key: 'female', label: 'Женский', icon: 'female-outline' },
];

// Расчёт целей по формуле Миффлина-Сан Жеора
function calculateGoals(weight, height, age, gender, goalKey, activityMultiplier) {
  const bmr = gender === 'female'
    ? 10 * weight + 6.25 * height - 5 * age - 161
    : 10 * weight + 6.25 * height - 5 * age + 5;

  const tdee = bmr * activityMultiplier;
  const goalInfo = GOALS.find(g => g.key === goalKey) || GOALS[0];

  let calories = tdee;
  if (goalKey === 'recomp') calories = tdee - 100;
  else if (goalKey === 'lose') calories = tdee * 0.8;
  else if (goalKey === 'gain') calories = tdee * 1.15;
  calories = Math.round(calories / 10) * 10;

  const protein_g = Math.round(weight * goalInfo.proteinPerKg);
  const fat_g = Math.round((calories * 0.27) / 9);
  const carbs_g = Math.max(0, Math.round((calories - protein_g * 4 - fat_g * 9) / 4));

  // protein_g/fat_g/carbs_g — имена полей исторически сложились в проекте
  // (HomeScreen/SettingsScreen/StatsScreen читают profile.goals.protein_g и т.д.)
  return { bmr: Math.round(bmr), tdee: Math.round(tdee), calories, protein_g, fat_g, carbs_g };
}

function StepperRow({ label, value, unit, onDec, onInc, styles }) {
  return (
    <View style={styles.statRow}>
      <View>
        <Text style={styles.statLabel}>{label}</Text>
        <Text style={styles.statValue}>
          {value} <Text style={styles.statUnit}>{unit}</Text>
        </Text>
      </View>
      <View style={styles.stepperButtons}>
        <TouchableOpacity style={styles.stepBtn} onPress={onDec}>
          <Text style={styles.stepBtnText}>−</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.stepBtn} onPress={onInc}>
          <Text style={styles.stepBtnText}>+</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function GoalCard({ icon, iconColor, value, label, styles }) {
  return (
    <View style={styles.goalCard}>
      <Ionicons name={icon} size={20} color={iconColor} />
      <Text style={styles.goalValue}>{value}</Text>
      <Text style={styles.goalLabel}>{label}</Text>
    </View>
  );
}

export default function OnboardingScreen({ onDone }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const showToast = useToast();

  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [gender, setGender] = useState(null);
  const [age, setAge] = useState('28');
  const [weight, setWeight] = useState('75');
  const [height, setHeight] = useState('178');
  const [goal, setGoal] = useState(null);
  const [activity, setActivity] = useState(null);

  const adjust = (setter, current, delta, min, max) => {
    const cur = parseFloat(current) || 0;
    let next = Math.round((cur + delta) * 10) / 10;
    next = Math.max(min, Math.min(max, next));
    setter(String(next));
  };

  const canProceed = () => {
    if (step === 0) return name.trim().length > 0;
    if (step === 1) return !!gender;
    if (step === 2) return parseFloat(age) > 0 && parseFloat(weight) > 0 && parseFloat(height) > 0;
    if (step === 3) return !!goal;
    if (step === 4) return !!activity;
    return true;
  };

  const activityInfo = ONBOARDING_ACTIVITY.find(a => a.key === activity) || ONBOARDING_ACTIVITY[2];
  const goals = calculateGoals(
    parseFloat(weight) || 75, parseFloat(height) || 178, parseFloat(age) || 28,
    gender, goal, activityInfo.multiplier
  );

  const handleNext = async () => {
    if (step <= 4 && !canProceed()) {
      showToast('Заполните это поле, чтобы продолжить');
      return;
    }
    if (step === 5) {
      await saveUserProfile({
        name, gender,
        age: parseInt(age, 10),
        weight: parseFloat(weight),
        height: parseFloat(height),
        goal, activity, goals,
      });
      await completeOnboarding();
      onDone();
      return;
    }
    setStep(s => s + 1);
  };

  const handleBack = () => { if (step > 0) setStep(s => s - 1); };

  const primaryLabel = step === 5 ? 'Перейти в приложение' : step === 4 ? 'Завершить' : 'Далее';

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {step <= 4 && (
        <View style={styles.topRow}>
          <TouchableOpacity
            onPress={handleBack}
            style={[styles.backBtn, { opacity: step === 0 ? 0 : 1 }]}
            disabled={step === 0}
          >
            <Ionicons name="chevron-back" size={20} color={colors.text} />
          </TouchableOpacity>
          <View style={styles.dotsRow}>
            {[0, 1, 2, 3, 4].map(i => (
              <View key={i} style={[styles.dot, { backgroundColor: i <= step ? colors.primary : colors.divider }]} />
            ))}
          </View>
        </View>
      )}

      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        {step === 0 && (
          <View style={styles.stepBox}>
            <View style={styles.avatarCircle}>
              <Ionicons name="person-outline" size={28} color="#fff" />
            </View>
            <Text style={styles.stepTitle}>Как вас зовут?</Text>
            <Text style={styles.stepDesc}>Так мы будем обращаться к вам в приложении</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Например, Александр"
              placeholderTextColor={colors.textLight}
              autoFocus
            />
          </View>
        )}

        {step === 1 && (
          <View style={styles.stepBox}>
            <Text style={styles.stepTitle}>Укажите ваш пол</Text>
            <Text style={styles.stepDesc}>Это нужно для точного расчёта нормы калорий</Text>
            <View style={styles.genderRow}>
              {GENDER_OPTIONS.map(opt => {
                const selected = gender === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={[styles.genderCard, selected ? styles.cardSelected : styles.cardUnselected]}
                    onPress={() => setGender(opt.key)}
                  >
                    <Ionicons name={opt.icon} size={30} color={selected ? colors.primary : colors.textGray} />
                    <Text style={[styles.genderLabel, { color: selected ? colors.text : colors.textGray }]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {step === 2 && (
          <View style={styles.stepBox}>
            <Text style={styles.stepTitle}>Расскажите о себе</Text>
            <Text style={styles.stepDesc}>Эти данные нужны для формулы Миффлина-Сан Жеора</Text>
            <View style={{ gap: 14 }}>
              <StepperRow
                label="Возраст" value={age} unit="лет" styles={styles}
                onDec={() => adjust(setAge, age, -1, 10, 100)}
                onInc={() => adjust(setAge, age, 1, 10, 100)}
              />
              <StepperRow
                label="Вес" value={weight} unit="кг" styles={styles}
                onDec={() => adjust(setWeight, weight, -0.5, 30, 250)}
                onInc={() => adjust(setWeight, weight, 0.5, 30, 250)}
              />
              <StepperRow
                label="Рост" value={height} unit="см" styles={styles}
                onDec={() => adjust(setHeight, height, -1, 100, 230)}
                onInc={() => adjust(setHeight, height, 1, 100, 230)}
              />
            </View>
          </View>
        )}

        {step === 3 && (
          <View style={styles.stepBox}>
            <Text style={styles.stepTitle}>Какая у вас цель?</Text>
            <Text style={styles.stepDesc}>Подберём норму КБЖУ под неё</Text>
            <View style={{ gap: 10 }}>
              {GOALS.map(g => {
                const selected = goal === g.key;
                return (
                  <TouchableOpacity
                    key={g.key}
                    style={[styles.rowCard, selected ? styles.cardSelected : styles.cardUnselected]}
                    onPress={() => setGoal(g.key)}
                  >
                    <View style={[styles.iconWrap, { backgroundColor: selected ? colors.primary + '26' : colors.track }]}>
                      <Ionicons name={g.icon} size={20} color={selected ? colors.primary : colors.textGray} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowLabel}>{g.label}</Text>
                      <Text style={styles.rowDesc}>{g.desc}</Text>
                    </View>
                    {selected && <Ionicons name="checkmark-circle" size={22} color={colors.primary} />}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {step === 4 && (
          <View style={styles.stepBox}>
            <Text style={styles.stepTitle}>Уровень активности</Text>
            <Text style={styles.stepDesc}>Как часто вы тренируетесь?</Text>
            <View style={{ gap: 10 }}>
              {ONBOARDING_ACTIVITY.map(a => {
                const selected = activity === a.key;
                return (
                  <TouchableOpacity
                    key={a.key}
                    style={[styles.rowCard, selected ? styles.cardSelected : styles.cardUnselected]}
                    onPress={() => setActivity(a.key)}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowLabel}>{a.label}</Text>
                      <Text style={styles.rowDesc}>{a.desc}</Text>
                    </View>
                    {selected && (
                      <Ionicons name="checkmark-circle" size={22} color={colors.primary} style={{ marginLeft: 10 }} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {step === 5 && (
          <View style={styles.resultBox}>
            <View style={styles.checkAvatar}>
              <Ionicons name="checkmark" size={36} color="#fff" />
            </View>
            <Text style={styles.resultTitle}>Готово, {name}!</Text>
            <Text style={[styles.stepDesc, { textAlign: 'center' }]}>Ваш персональный план на день готов</Text>
            <View style={styles.resultGrid}>
              <GoalCard icon="flame" iconColor={colors.primary} value={`${goals.calories}`} label="ккал в день" styles={styles} />
              <GoalCard icon="fish-outline" iconColor={colors.protein} value={`${goals.protein_g} г`} label="белка" styles={styles} />
              <GoalCard icon="water-outline" iconColor={colors.fat} value={`${goals.fat_g} г`} label="жиров" styles={styles} />
              <GoalCard icon="leaf-outline" iconColor={colors.carbs} value={`${goals.carbs_g} г`} label="углеводов" styles={styles} />
            </View>
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.primaryBtn} onPress={handleNext}>
          <Text style={styles.primaryBtnText}>{primaryLabel}</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const getStyles = (colors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  topRow: { flexShrink: 0, paddingHorizontal: 24, paddingTop: 8, paddingBottom: 4, flexDirection: 'row', alignItems: 'center', gap: 14 },
  backBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  dotsRow: { flex: 1, flexDirection: 'row', gap: 6 },
  dot: { flex: 1, height: 4, borderRadius: 2 },
  container: { flex: 1 },
  content: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 12 },
  stepBox: { paddingTop: 24 },
  stepTitle: { fontSize: 26, fontWeight: '800', color: colors.text, marginBottom: 8, letterSpacing: -0.3 },
  stepDesc: { fontSize: 15, color: colors.textGray, marginBottom: 32, lineHeight: 21 },
  avatarCircle: {
    width: 56, height: 56, borderRadius: 18, backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center', marginBottom: 24,
  },
  input: {
    width: '100%', fontSize: 19, fontWeight: '600', color: colors.text,
    backgroundColor: colors.inputBg, borderRadius: 14, padding: 16,
  },
  genderRow: { flexDirection: 'row', gap: 12 },
  genderCard: {
    flex: 1, alignItems: 'center', gap: 10, paddingVertical: 26, paddingHorizontal: 12,
    borderRadius: 16, borderWidth: 2,
  },
  genderLabel: { fontSize: 15, fontWeight: '700' },
  cardSelected: { backgroundColor: colors.card, borderColor: colors.primary, ...SHADOW },
  cardUnselected: { backgroundColor: colors.inputBg, borderColor: 'transparent' },
  statRow: {
    backgroundColor: colors.card, borderRadius: 16, padding: 14, paddingHorizontal: 18,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', ...SHADOW,
  },
  statLabel: { fontSize: 13, color: colors.textGray, marginBottom: 2 },
  statValue: { fontSize: 22, fontWeight: '700', color: colors.text },
  statUnit: { fontSize: 14, fontWeight: '500', color: colors.textGray },
  stepperButtons: { flexDirection: 'row', gap: 8 },
  stepBtn: {
    width: 32, height: 32, borderRadius: 10, backgroundColor: colors.inputBg,
    alignItems: 'center', justifyContent: 'center',
  },
  stepBtnText: { fontSize: 18, fontWeight: '700', color: colors.text },
  rowCard: {
    flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, paddingHorizontal: 16,
    borderRadius: 16, borderWidth: 2,
  },
  iconWrap: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { fontSize: 15.5, fontWeight: '700', color: colors.text },
  rowDesc: { fontSize: 12.5, color: colors.textGray, marginTop: 2, lineHeight: 17 },
  resultBox: { paddingTop: 36, alignItems: 'center' },
  checkAvatar: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center', marginBottom: 20,
  },
  resultTitle: { fontSize: 24, fontWeight: '800', color: colors.text, marginBottom: 6 },
  resultGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, width: '100%' },
  goalCard: {
    width: '47%', backgroundColor: colors.card, borderRadius: 16, padding: 16, gap: 8, ...SHADOW,
  },
  goalValue: { fontSize: 22, fontWeight: '800', color: colors.text },
  goalLabel: { fontSize: 12.5, color: colors.textGray },
  footer: { flexShrink: 0, paddingHorizontal: 24, paddingTop: 12, paddingBottom: 28 },
  primaryBtn: { backgroundColor: colors.primary, borderRadius: 16, paddingVertical: 17, alignItems: 'center' },
  primaryBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
