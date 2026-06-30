import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Modal } from 'react-native';
import { useState, useCallback, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import * as Notifications from 'expo-notifications';
import { getDayStats, getMeals, getApiKey, getActivity, saveActivity, isDayFinished, finishDay, unfinishDay, getUserProfile } from '../utils/storage';

const AMINO_GOALS = {
  valine: 3.5, leucine: 5.5, isoleucine: 2.8, lysine: 4.5,
  methionine: 1.8, threonine: 2.5, tryptophan: 0.9,
  phenylalanine: 3.5, histidine: 1.5,
};

const ACTIVITY_LEVELS = [
  { key: 'rest', label: '🛋 Отдых', calories: 2100 },
  { key: 'normal', label: '🚶 Обычный день', calories: 2400 },
  { key: 'light', label: '🏃 Лёгкая тренировка', calories: 2700 },
  { key: 'intense', label: '💪 Интенсивная', calories: 3100 },
];

function ProgressBar({ value, max, color = '#4CAF50' }) {
  const pct = Math.min((value / max) * 100, 100);
  const over = value > max;
  return (
    <View style={styles.progressBg}>
      <View style={[styles.progressFill, {
        width: `${pct}%`,
        backgroundColor: over ? '#f44336' : color,
      }]} />
    </View>
  );
}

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

    scrollRef.current?.scrollTo({
      y: startY + diff * ease,
      animated: false,
    });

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
    if (prof?.goals) {
      setMacroGoals(prof.goals);
    }

    const amino = {};
    m.forEach(meal => {
      Object.entries(meal.amino_acids || {}).forEach(([k, v]) => {
        amino[k] = (amino[k] || 0) + v;
      });
    });
    setAminoTotals(amino);
  };

  const scheduleNotification = async () => {
    try {
      const { status } = await Notifications.requestPermissionsAsync();
      if (status !== 'granted') return;
      await Notifications.cancelAllScheduledNotificationsAsync();
      const now = new Date();
      const trigger = new Date();
      trigger.setHours(21, 0, 0, 0);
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

  const callClaude = async (prompt) => {
    const apiKey = await getApiKey();
    if (!apiKey) { Alert.alert('Нет ключа', 'Добавь API-ключ в Настройках'); return null; }

    const response = await fetch('https://api.proxyapi.ru/anthropic/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 1024,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message || 'Ошибка API');
    return data.content[0].text;
  };

  const getCurrentRecommendation = async () => {
    if (meals.length === 0) { Alert.alert('Нет данных', 'Добавь хотя бы один приём пищи'); return; }

    if (recommendation) {
      Alert.alert('Обновить?', 'Рекомендация уже есть. Сгенерировать новую?', [
        { text: 'Отмена', style: 'cancel' },
        { text: 'Обновить', onPress: () => fetchCurrentRec() },
      ]);
      return;
    }
    fetchCurrentRec();
  };

  const fetchCurrentRec = async () => {
    setLoadingRec(true);
    try {
      const text = await callClaude(
        `Ты диетолог. Пользователь ещё не закончил есть на сегодня.
Параметры: вес ${profile?.weight}кг, рост ${profile?.height}см, возраст ${profile?.age} лет, цель — ${profile?.goal}.
Активность: ${activity.level}, норма калорий: ${activity.calories} ккал
Съедено: ${stats.calories} ккал | Белок: ${Math.round(stats.protein_g)}г из ${macroGoals.protein_g}г | Жиры: ${Math.round(stats.fat_g)}г из ${macroGoals.fat_g}г | Углеводы: ${Math.round(stats.carbs_g)}г из ${macroGoals.carbs_g}г
Блюда: ${meals.map(m => m.name).join(', ')}

Дай 3-4 конкретных совета — что съесть в следующий приём, каких продуктов добавить. Коротко, на русском.`
      );
      setRecommendation(text);
      setTimeout(() => smoothScrollTo(scrollRef, recBoxY.current), 400);
    } catch (e) {
      Alert.alert('Ошибка', e.message);
    } finally {
      setLoadingRec(false);
    }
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
    fetchFullDayRec(selected.calories);
  };

  const fetchFullDayRec = async (calGoal) => {
    setLoadingRec(true);
    try {
      const text = await callClaude(
        `Ты диетолог. Подведи итог питания за день.
Параметры: вес ${profile?.weight}кг, рост ${profile?.height}см, возраст ${profile?.age} лет, цель — ${profile?.goal}.
Активность: ${selectedActivity}, норма калорий: ${calGoal || activity.calories} ккал
Итог: ${stats.calories} ккал | Белок: ${Math.round(stats.protein_g)}г (норма ${macroGoals.protein_g}г) | Жиры: ${Math.round(stats.fat_g)}г (норма ${macroGoals.fat_g}г) | Углеводы: ${Math.round(stats.carbs_g)}г (норма ${macroGoals.carbs_g}г)
Аминокислоты: ${JSON.stringify(aminoTotals)}
Нормы аминокислот: ${JSON.stringify(AMINO_GOALS)}
Блюда: ${meals.map(m => m.name).join(', ')}

Дай итоговый анализ: что хорошо, чего не хватило, что улучшить завтра. 4-5 пунктов, конкретно, на русском.`
      );
      setRecommendation(text);
      setTimeout(() => smoothScrollTo(scrollRef, recBoxY.current), 400);
    } catch (e) {
      Alert.alert('Ошибка', e.message);
    } finally {
      setLoadingRec(false);
    }
  };

  const handleUnfinishDay = () => {
    Alert.alert(
      'Отменить завершение?',
      'День снова будет считаться активным',
      [
        { text: 'Нет', style: 'cancel' },
        {
          text: 'Да', onPress: async () => {
            await unfinishDay();
            setDayFinished(false);
            setRecommendation('');
          }
        },
      ]
    );
  };

  const caloriesPct = Math.round((stats.calories / activity.calories) * 100);
  const caloriesLeft = activity.calories - stats.calories;

  return (
    <>
      <ScrollView ref={scrollRef} style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>Сегодня</Text>
          <TouchableOpacity
            style={styles.statsBtn}
            onPress={() => navigation.navigate('Stats')}
          >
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

        {/* Калории */}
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

        {/* БЖУ */}
        <View style={styles.macroCard}>
          {[
            { key: 'protein_g', label: 'Белок', color: '#2196F3' },
            { key: 'fat_g', label: 'Жиры', color: '#FF9800' },
            { key: 'carbs_g', label: 'Углеводы', color: '#9C27B0' },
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

        {/* Аминокислоты */}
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

        {/* Приёмы пищи */}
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

        {/* Кнопки */}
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
            onPress={() => fetchFullDayRec()}
            disabled={loadingRec}
          >
            <Text style={styles.recBtnText}>
              {loadingRec ? '⏳ Анализирую...' : '📊 Итог дня'}
            </Text>
          </TouchableOpacity>
        )}

        {recommendation !== '' && (
          <View
            style={styles.recBox}
            onLayout={(e) => { recBoxY.current = e.nativeEvent.layout.y; }}
          >
            <Text style={styles.recTitle}>
              {dayFinished ? '📊 Итог дня' : '💡 Рекомендация'}
            </Text>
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

      {/* Модалка выбора активности */}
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
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  content: { padding: 20, paddingTop: 60, gap: 16 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 28, fontWeight: 'bold', color: '#1a1a1a' },
  statsBtn: {
    backgroundColor: '#f0f9f0', borderRadius: 20,
    paddingHorizontal: 14, paddingVertical: 8,
  },
  statsBtnText: { fontSize: 13, color: '#4CAF50', fontWeight: '600' },
  finishedBadge: {
    backgroundColor: '#e8f5e9', borderRadius: 12, padding: 12,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  finishedText: { fontSize: 15, fontWeight: '600', color: '#4CAF50' },
  unfinishText: { fontSize: 13, color: '#888', textDecorationLine: 'underline' },
  calorieCard: {
    backgroundColor: '#fff', borderRadius: 16, padding: 20, alignItems: 'center', gap: 8,
  },
  calorieNum: { fontSize: 56, fontWeight: 'bold', color: '#4CAF50' },
  calorieLabel: { fontSize: 16, color: '#888' },
  calorieFooter: { flexDirection: 'row', justifyContent: 'space-between', width: '100%' },
  caloriePct: { fontSize: 13, color: '#888' },
  caloriesLeft: { fontSize: 13, color: '#4CAF50', fontWeight: '600' },
  caloriesOver: { fontSize: 13, color: '#f44336', fontWeight: '600' },
  progressBg: { width: '100%', height: 8, backgroundColor: '#eee', borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: 8, borderRadius: 4 },
  macroCard: { backgroundColor: '#fff', borderRadius: 16, padding: 20, gap: 14 },
  macroRow: { gap: 6 },
  macroHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  macroLabel: { fontSize: 14, color: '#888' },
  macroVal: { fontSize: 14, fontWeight: '600', color: '#1a1a1a' },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 20 },
  sectionTitle: { fontSize: 16, fontWeight: '600', marginBottom: 12, color: '#1a1a1a' },
  aminoRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: '#f0f0f0',
  },
  aminoName: { fontSize: 13, color: '#444', textTransform: 'capitalize' },
  aminoVal: { fontSize: 13, fontWeight: '500', color: '#1a1a1a' },
  aminoLow: { color: '#f44336' },
  mealRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f0f0f0',
  },
  mealName: { fontSize: 14, color: '#1a1a1a', flex: 1 },
  mealCal: { fontSize: 14, fontWeight: '600', color: '#4CAF50' },
  btnGroup: { gap: 10 },
  recBtn: { backgroundColor: '#4CAF50', borderRadius: 12, padding: 16, alignItems: 'center' },
  btnDisabled: { opacity: 0.6 },
  recBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  finishBtn: {
    backgroundColor: '#fff', borderRadius: 12, padding: 16, alignItems: 'center',
    borderWidth: 2, borderColor: '#4CAF50',
  },
  finishBtnText: { color: '#4CAF50', fontSize: 16, fontWeight: '600' },
  recBox: { backgroundColor: '#fff', borderRadius: 16, padding: 20, gap: 8 },
  recTitle: { fontSize: 16, fontWeight: '700', color: '#1a1a1a' },
  recText: { fontSize: 14, color: '#333', lineHeight: 22 },
  emptyBox: { alignItems: 'center', padding: 40 },
  emptyText: { fontSize: 18, color: '#888', marginBottom: 8 },
  emptyHint: { fontSize: 14, color: '#aaa' },
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalBox: {
    backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, gap: 12,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#1a1a1a', marginBottom: 4 },
  activityOption: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 14, borderRadius: 12, borderWidth: 2, borderColor: 'transparent',
    backgroundColor: '#f5f5f5',
  },
  activityOptionActive: { borderColor: '#4CAF50', backgroundColor: '#f0f9f0' },
  activityLabel: { fontSize: 15, fontWeight: '500', color: '#1a1a1a' },
  activityCal: { fontSize: 14, color: '#888' },
  modalBtns: { flexDirection: 'row', gap: 10, marginTop: 8 },
  modalCancel: {
    flex: 1, padding: 14, borderRadius: 12, alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  modalCancelText: { fontSize: 15, color: '#888', fontWeight: '600' },
  modalConfirm: {
    flex: 1, padding: 14, borderRadius: 12, alignItems: 'center',
    backgroundColor: '#4CAF50',
  },
  modalConfirmText: { fontSize: 15, color: '#fff', fontWeight: '600' },
});