import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Modal } from 'react-native';
import { useState, useCallback, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import * as Notifications from 'expo-notifications';
import { askClaude } from '../utils/api';
import {
  getDayStats, getMeals, getApiKey, getActivity, saveActivity,
  isDayFinished, finishDay, unfinishDay, getUserProfile
} from '../utils/storage';
import { COLORS, AMINO_GOALS, ACTIVITY_LEVELS, REMINDER_TIME } from '../utils/constants';
import { sumAminoAcids } from '../utils/helpers';

function ProgressBar({ value, max, color = COLORS.primary }) {
  const pct = Math.min((value / max) * 100, 100);
  const over = value > max;
  return (
    <View style={styles.progressBg}>
      <View style={[styles.progressFill, {
        width: `${pct}%`,
        backgroundColor: over ? COLORS.danger : color,
      }]} />
    </View>
  );
}

// Плавный скролл к рекомендации с easing
function smoothScrollTo(scrollRef, targetY) {
  const duration = 800;
  const steps = 30;
  const stepTime = duration / steps;
  let currentStep = 0;
  const startY = 0;
  const diff = targetY - 20 - startY;

  const timer = setInterval(() => {
    currentStep++;
    const progress = currentStep / steps;
    const ease = progress < 0.5
      ? 2 * progress * progress
      : -1 + (4 - 2 * progress) * progress;
    scrollRef.current?.scrollTo({ y: startY + diff * ease, animated: false });
    if (currentStep >= steps) clearInterval(timer);
  }, stepTime);
}

export default function HomeScreen({ navigation }) {
  const [stats, setStats] = useState({ calories: 0, protein_g: 0, fat_g: 0, carbs_g: 0 });
  const [meals, setMeals] = useState([]);
  const [aminoTotals, setAminoTotals] = useState({});
  const [activity, setActivity] = useState({ level: 'normal', calories: 2400 });
  const [dayFinished, setDayFinished] = useState(false);
  const [recommendation, setRecommendation] = useState('');
  const [loadingRec, setLoadingRec] = useState(false);
  const [activityModal, setActivityModal] = useState(false);
  const [selectedActivity, setSelectedActivity] = useState('normal');
  const [profile, setProfile] = useState(null);
  const [macroGoals, setMacroGoals] = useState({ protein_g: 155, fat_g: 65, carbs_g: 215 });
  const scrollRef = useRef(null);
  const recBoxY = useRef(0);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  const loadData = async () => {
    const [s, m, a, finished, prof] = await Promise.all([
      getDayStats(), getMeals(), getActivity(), isDayFinished(), getUserProfile(),
    ]);
    setStats(s);
    setMeals(m);
    setActivity(a);
    setDayFinished(finished);
    setSelectedActivity(a.level);
    setProfile(prof);
    if (prof?.goals) setMacroGoals(prof.goals);
    setAminoTotals(sumAminoAcids(m));
  };

  const scheduleNotification = async () => {
    try {
      const { status } = await Notifications.requestPermissionsAsync();
      if (status !== 'granted') return;
      await Notifications.cancelAllScheduledNotificationsAsync();
      const now = new Date();
      const trigger = new Date();
      trigger.setHours(REMINDER_TIME.hour, REMINDER_TIME.minute, 0, 0);
      if (trigger <= now) return;
      await Notifications.scheduleNotificationAsync({
        content: {
          title: '🍽 Как прошёл день?',
          body: 'Не забудь подвести итог питания за сегодня',
        },
        trigger: { date: trigger },
      });
    } catch (e) {
      console.log('Уведомления недоступны:', e.message);
    }
  };

  // Промпт для совета в течение дня
  const buildCurrentPrompt = () => `Ты диетолог. Пользователь ещё не закончил есть на сегодня.
Параметры: вес ${profile?.weight}кг, рост ${profile?.height}см, возраст ${profile?.age} лет, цель — ${profile?.goal}.
Активность: ${activity.level}, норма калорий: ${activity.calories} ккал
Съедено: ${stats.calories} ккал | Белок: ${Math.round(stats.protein_g)}г из ${macroGoals.protein_g}г | Жиры: ${Math.round(stats.fat_g)}г из ${macroGoals.fat_g}г | Углеводы: ${Math.round(stats.carbs_g)}г из ${macroGoals.carbs_g}г
Блюда: ${meals.map(m => m.name).join(', ')}

Дай 3-4 конкретных совета — что съесть в следующий приём, каких продуктов добавить. Коротко, на русском.`;

  // Промпт для итога дня
  const buildFullDayPrompt = (calGoal) => `Ты диетолог. Подведи итог питания за день.
Параметры: вес ${profile?.weight}кг, рост ${profile?.height}см, возраст ${profile?.age} лет, цель — ${profile?.goal}.
Активность: ${selectedActivity}, норма калорий: ${calGoal || activity.calories} ккал
Итог: ${stats.calories} ккал | Белок: ${Math.round(stats.protein_g)}г (норма ${macroGoals.protein_g}г) | Жиры: ${Math.round(stats.fat_g)}г (норма ${macroGoals.fat_g}г) | Углеводы: ${Math.round(stats.carbs_g)}г (норма ${macroGoals.carbs_g}г)
Аминокислоты: ${JSON.stringify(aminoTotals)}
Нормы аминокислот: ${JSON.stringify(AMINO_GOALS)}
Блюда: ${meals.map(m => m.name).join(', ')}

Дай итоговый анализ: что хорошо, чего не хватило, что улучшить завтра. 4-5 пунктов, конкретно, на русском.`;

  const runRecommendation = async (prompt) => {
    const apiKey = await getApiKey();
    if (!apiKey) { Alert.alert('Нет ключа', 'Добавь API-ключ в Настройках'); return; }
    setLoadingRec(true);
    try {
      const text = await askClaude(prompt, apiKey);
      setRecommendation(text);
      setTimeout(() => smoothScrollTo(scrollRef, recBoxY.current), 400);
    } catch (e) {
      Alert.alert('Ошибка', e.message);
    } finally {
      setLoadingRec(false);
    }
  };

  const getCurrentRecommendation = () => {
    if (meals.length === 0) { Alert.alert('Нет данных', 'Добавь хотя бы один приём пищи'); return; }
    if (recommendation) {
      Alert.alert('Обновить?', 'Рекомендация уже есть. Сгенерировать новую?', [
        { text: 'Отмена', style: 'cancel' },
        { text: 'Обновить', onPress: () => runRecommendation(buildCurrentPrompt()) },
      ]);
      return;
    }
    runRecommendation(buildCurrentPrompt());
  };

  const handleFinishDay = () => {
    if (meals.length === 0) { Alert.alert('Нет данных', 'Добавь хотя бы один приём пищи'); return; }
    setActivityModal(true);
  };

  const confirmFinishDay = async () => {
    setActivityModal(false);
    const selected = ACTIVITY_LEVELS.find(a => a.key === selectedActivity);
    await saveActivity({ level: selectedActivity, calories: selected.calories });
    setActivity({ level: selectedActivity, calories: selected.calories });
    await finishDay();
    setDayFinished(true);
    await scheduleNotification();
    runRecommendation(buildFullDayPrompt(selected.calories));
  };

  const handleUnfinishDay = () => {
    Alert.alert('Отменить завершение?', 'День снова будет считаться активным', [
      { text: 'Нет', style: 'cancel' },
      {
        text: 'Да', onPress: async () => {
          await unfinishDay();
          setDayFinished(false);
          setRecommendation('');
        }
      },
    ]);
  };

  const caloriesPct = Math.round((stats.calories / activity.calories) * 100);
  const caloriesLeft = activity.calories - stats.calories;

  return (
    <>
      <ScrollView ref={scrollRef} style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>Сегодня</Text>
          <TouchableOpacity style={styles.statsBtn} onPress={() => navigation.navigate('Stats')}>
            <Text style={styles.statsBtnText}>📊 Статистика</Text>
          </TouchableOpacity>
        </View>

        {dayFinished && (
          <View style={styles.finishedBadge}>
            <Text style={styles.finishedText}>✅ День завершён</Text>
            <TouchableOpacity onPress={handleUnfinishDay}>
              <Text style={styles.unfinishText}>Отменить</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.calorieCard}>
          <Text style={styles.calorieNum}>{stats.calories}</Text>
          <Text style={styles.calorieLabel}>/ {activity.calories} ккал</Text>
          <ProgressBar value={stats.calories} max={activity.calories} />
          <View style={styles.calorieFooter}>
            <Text style={styles.caloriePct}>{caloriesPct}% от нормы</Text>
            {caloriesLeft > 0
              ? <Text style={styles.caloriesLeft}>ещё {caloriesLeft} ккал</Text>
              : <Text style={styles.caloriesOver}>+{Math.abs(caloriesLeft)} ккал</Text>
            }
          </View>
        </View>

        <View style={styles.macroCard}>
          {[
            { key: 'protein_g', label: 'Белок', color: COLORS.protein },
            { key: 'fat_g', label: 'Жиры', color: COLORS.fat },
            { key: 'carbs_g', label: 'Углеводы', color: COLORS.carbs },
          ].map(({ key, label, color }) => (
            <View key={key} style={styles.macroRow}>
              <View style={styles.macroHeader}>
                <Text style={styles.macroLabel}>{label}</Text>
                <Text style={styles.macroVal}>{Math.round(stats[key])}г / {macroGoals[key]}г</Text>
              </View>
              <ProgressBar value={stats[key]} max={macroGoals[key]} color={color} />
            </View>
          ))}
        </View>

        {Object.keys(aminoTotals).length > 0 && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Аминокислоты за день</Text>
            {Object.entries(AMINO_GOALS).map(([key, goal]) => {
              const val = aminoTotals[key] || 0;
              return (
                <View key={key} style={styles.aminoRow}>
                  <Text style={styles.aminoName}>{key}</Text>
                  <Text style={[styles.aminoVal, val < goal && styles.aminoLow]}>
                    {val.toFixed(1)}г / {goal}г
                  </Text>
                </View>
              );
            })}
          </View>
        )}

        {meals.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Приёмы пищи</Text>
            {meals.map((meal, i) => (
              <View key={i} style={styles.mealRow}>
                <Text style={styles.mealName}>{meal.name}</Text>
                <Text style={styles.mealCal}>{meal.calories} ккал</Text>
              </View>
            ))}
          </View>
        )}

        {!dayFinished ? (
          <View style={styles.btnGroup}>
            <TouchableOpacity
              style={[styles.recBtn, loadingRec && styles.btnDisabled]}
              onPress={getCurrentRecommendation}
              disabled={loadingRec}
            >
              <Text style={styles.recBtnText}>
                {loadingRec ? '⏳ Анализирую...' : recommendation ? '🔄 Обновить совет' : '💡 Что съесть дальше?'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.finishBtn} onPress={handleFinishDay}>
              <Text style={styles.finishBtnText}>🏁 Завершить день</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={[styles.recBtn, loadingRec && styles.btnDisabled]}
            onPress={() => runRecommendation(buildFullDayPrompt())}
            disabled={loadingRec}
          >
            <Text style={styles.recBtnText}>
              {loadingRec ? '⏳ Анализирую...' : '📊 Итог дня'}
            </Text>
          </TouchableOpacity>
        )}

        {recommendation !== '' && (
          <View style={styles.recBox} onLayout={(e) => { recBoxY.current = e.nativeEvent.layout.y; }}>
            <Text style={styles.recTitle}>{dayFinished ? '📊 Итог дня' : '💡 Рекомендация'}</Text>
            <Text style={styles.recText}>{recommendation}</Text>
          </View>
        )}

        {meals.length === 0 && (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>Пока нет приёмов пищи</Text>
            <Text style={styles.emptyHint}>Сфоткай еду во вкладке Камера 📷</Text>
          </View>
        )}
      </ScrollView>

      <Modal visible={activityModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Какая была нагрузка сегодня?</Text>
            {ACTIVITY_LEVELS.map(level => (
              <TouchableOpacity
                key={level.key}
                style={[styles.activityOption, selectedActivity === level.key && styles.activityOptionActive]}
                onPress={() => setSelectedActivity(level.key)}
              >
                <Text style={styles.activityLabel}>{level.label}</Text>
                <Text style={styles.activityCal}>{level.calories} ккал</Text>
              </TouchableOpacity>
            ))}
            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.modalCancel} onPress={() => setActivityModal(false)}>
                <Text style={styles.modalCancelText}>Отмена</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalConfirm} onPress={confirmFinishDay}>
                <Text style={styles.modalConfirmText}>Завершить</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 20, paddingTop: 60, gap: 16 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 28, fontWeight: 'bold', color: COLORS.text },
  statsBtn: { backgroundColor: COLORS.primaryLight, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
  statsBtnText: { fontSize: 13, color: COLORS.primary, fontWeight: '600' },
  finishedBadge: {
    backgroundColor: COLORS.primaryBg, borderRadius: 12, padding: 12,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  finishedText: { fontSize: 15, fontWeight: '600', color: COLORS.primary },
  unfinishText: { fontSize: 13, color: COLORS.textGray, textDecorationLine: 'underline' },
  calorieCard: { backgroundColor: COLORS.white, borderRadius: 16, padding: 20, alignItems: 'center', gap: 8 },
  calorieNum: { fontSize: 56, fontWeight: 'bold', color: COLORS.primary },
  calorieLabel: { fontSize: 16, color: COLORS.textGray },
  calorieFooter: { flexDirection: 'row', justifyContent: 'space-between', width: '100%' },
  caloriePct: { fontSize: 13, color: COLORS.textGray },
  caloriesLeft: { fontSize: 13, color: COLORS.primary, fontWeight: '600' },
  caloriesOver: { fontSize: 13, color: COLORS.danger, fontWeight: '600' },
  progressBg: { width: '100%', height: 8, backgroundColor: COLORS.borderLight, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: 8, borderRadius: 4 },
  macroCard: { backgroundColor: COLORS.white, borderRadius: 16, padding: 20, gap: 14 },
  macroRow: { gap: 6 },
  macroHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  macroLabel: { fontSize: 14, color: COLORS.textGray },
  macroVal: { fontSize: 14, fontWeight: '600', color: COLORS.text },
  card: { backgroundColor: COLORS.white, borderRadius: 16, padding: 20 },
  sectionTitle: { fontSize: 16, fontWeight: '600', marginBottom: 12, color: COLORS.text },
  aminoRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: '#f0f0f0',
  },
  aminoName: { fontSize: 13, color: '#444', textTransform: 'capitalize' },
  aminoVal: { fontSize: 13, fontWeight: '500', color: COLORS.text },
  aminoLow: { color: COLORS.danger },
  mealRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f0f0f0',
  },
  mealName: { fontSize: 14, color: COLORS.text, flex: 1 },
  mealCal: { fontSize: 14, fontWeight: '600', color: COLORS.primary },
  btnGroup: { gap: 10 },
  recBtn: { backgroundColor: COLORS.primary, borderRadius: 12, padding: 16, alignItems: 'center' },
  btnDisabled: { opacity: 0.6 },
  recBtnText: { color: COLORS.white, fontSize: 16, fontWeight: '600' },
  finishBtn: {
    backgroundColor: COLORS.white, borderRadius: 12, padding: 16, alignItems: 'center',
    borderWidth: 2, borderColor: COLORS.primary,
  },
  finishBtnText: { color: COLORS.primary, fontSize: 16, fontWeight: '600' },
  recBox: { backgroundColor: COLORS.white, borderRadius: 16, padding: 20, gap: 8 },
  recTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  recText: { fontSize: 14, color: '#333', lineHeight: 22 },
  emptyBox: { alignItems: 'center', padding: 40 },
  emptyText: { fontSize: 18, color: COLORS.textGray, marginBottom: 8 },
  emptyHint: { fontSize: 14, color: COLORS.textLight },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalBox: {
    backgroundColor: COLORS.white, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, gap: 12,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  activityOption: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 14, borderRadius: 12, borderWidth: 2, borderColor: 'transparent',
    backgroundColor: COLORS.bg,
  },
  activityOptionActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  activityLabel: { fontSize: 15, fontWeight: '500', color: COLORS.text },
  activityCal: { fontSize: 14, color: COLORS.textGray },
  modalBtns: { flexDirection: 'row', gap: 10, marginTop: 8 },
  modalCancel: { flex: 1, padding: 14, borderRadius: 12, alignItems: 'center', backgroundColor: COLORS.bg },
  modalCancelText: { fontSize: 15, color: COLORS.textGray, fontWeight: '600' },
  modalConfirm: { flex: 1, padding: 14, borderRadius: 12, alignItems: 'center', backgroundColor: COLORS.primary },
  modalConfirmText: { fontSize: 15, color: COLORS.white, fontWeight: '600' },
});