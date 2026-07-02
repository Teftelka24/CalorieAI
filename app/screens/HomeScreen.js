import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import { askClaude } from '../utils/api';
import {
  getDayStats, getMeals, getApiKey, saveActivity, updateMeal, deleteMeal,
  isDayFinished, finishDay, unfinishDay, getUserProfile,
} from '../utils/storage';
import { AMINO_GOALS, AMINO_LABELS, ONBOARDING_ACTIVITY, REMINDER_TIME } from '../utils/constants';
import { sumAminoAcids, getDayKey, formatTime } from '../utils/helpers';
import { useTheme, SHADOW } from '../utils/theme';
import { useToast } from '../utils/toast';
import ProgressRing from '../components/ProgressRing';
import EditMealSheet from '../components/EditMealSheet';
import FinishDaySheet from '../components/FinishDaySheet';

const DEFAULT_GOALS = { calories: 2200, protein_g: 150, fat_g: 65, carbs_g: 250 };

function MacroBar({ value, goal, color, colors }) {
  const pct = goal > 0 ? Math.min((value / goal) * 100, 100) : 0;
  const over = value > goal;
  return (
    <View style={{ width: '100%', height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: colors.track }}>
      <View style={{ width: `${pct}%`, height: 8, borderRadius: 4, backgroundColor: over ? colors.danger : color }} />
    </View>
  );
}

export default function HomeScreen() {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const showToast = useToast();

  const [stats, setStats] = useState({ calories: 0, protein_g: 0, fat_g: 0, carbs_g: 0 });
  const [meals, setMeals] = useState([]);
  const [aminoTotals, setAminoTotals] = useState({});
  const [profile, setProfile] = useState(null);
  const [dayFinished, setDayFinished] = useState(false);
  const [showRec, setShowRec] = useState(false);
  const [recText, setRecText] = useState('');
  const [loadingRec, setLoadingRec] = useState(false);
  const [finishSheet, setFinishSheet] = useState(false);
  const [editingIndex, setEditingIndex] = useState(null);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  const loadData = async () => {
    const [s, m, finished, prof] = await Promise.all([
      getDayStats(), getMeals(), isDayFinished(), getUserProfile(),
    ]);
    setStats(s);
    setMeals(m);
    setDayFinished(finished);
    setProfile(prof);
    setAminoTotals(sumAminoAcids(m));
  };

  const goals = profile?.goals || DEFAULT_GOALS;
  const kcal = Math.round(stats.calories);
  const pct = goals.calories > 0 ? stats.calories / goals.calories : 0;
  const over = stats.calories > goals.calories;
  const ringColor = over ? colors.danger : colors.primary;
  const kcalLeft = goals.calories - kcal;

  const dateLabel = (() => {
    const s = new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
    return s.charAt(0).toUpperCase() + s.slice(1);
  })();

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

  const buildPrompt = () => {
    const base = `Параметры: вес ${profile?.weight}кг, рост ${profile?.height}см, возраст ${profile?.age} лет, цель — ${profile?.goal}.
Съедено: ${kcal} ккал из ${goals.calories} | Белок: ${Math.round(stats.protein_g)}г из ${goals.protein_g}г | Жиры: ${Math.round(stats.fat_g)}г из ${goals.fat_g}г | Углеводы: ${Math.round(stats.carbs_g)}г из ${goals.carbs_g}г
Блюда: ${meals.map(m => m.name).join(', ')}`;
    if (dayFinished) {
      return `Ты диетолог. Подведи итог питания за день.
${base}
Аминокислоты: ${JSON.stringify(aminoTotals)}
Нормы аминокислот: ${JSON.stringify(AMINO_GOALS)}

Дай итоговый анализ: что хорошо, чего не хватило, что улучшить завтра. 4-5 пунктов, конкретно, на русском.`;
    }
    return `Ты диетолог. Пользователь ещё не закончил есть на сегодня.
${base}

Дай 3-4 конкретных совета — что съесть в следующий приём, каких продуктов добавить. Коротко, на русском.`;
  };

  const toggleRecommendation = async () => {
    if (showRec) { setShowRec(false); return; }
    if (meals.length === 0) { showToast('Добавьте хотя бы один приём пищи'); return; }
    const apiKey = await getApiKey();
    if (!apiKey) { showToast('Добавьте API-ключ в Настройках'); return; }
    setShowRec(true);
    setLoadingRec(true);
    setRecText('');
    try {
      const text = await askClaude(buildPrompt(), apiKey);
      setRecText(text);
    } catch (e) {
      setRecText(`Не удалось получить рекомендацию: ${e.message}`);
    } finally {
      setLoadingRec(false);
    }
  };

  const handleOpenFinish = () => {
    if (meals.length === 0) { showToast('Добавьте хотя бы один приём пищи'); return; }
    setFinishSheet(true);
  };

  const confirmFinishDay = async (activityKey) => {
    await saveActivity({ level: activityKey });
    await finishDay();
    setDayFinished(true);
    await scheduleNotification();
  };

  const handleUnfinish = async () => {
    await unfinishDay();
    setDayFinished(false);
    setShowRec(false);
    showToast('День снова активен');
  };

  const editingMeal = editingIndex !== null ? meals[editingIndex] : null;

  const saveEditedMeal = async (finalMeal) => {
    await updateMeal(getDayKey(), editingIndex, finalMeal);
    setEditingIndex(null);
    loadData();
    showToast('Изменения сохранены');
  };

  const deleteEditedMeal = async () => {
    await deleteMeal(getDayKey(), editingIndex);
    setEditingIndex(null);
    loadData();
    showToast('Приём пищи удалён');
  };

  return (
    <>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.title}>Привет, {profile?.name || 'друг'}!</Text>
            <Text style={styles.dateLabel}>{dateLabel}</Text>
          </View>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(profile?.name || '?').charAt(0).toUpperCase()}</Text>
          </View>
        </View>

        {dayFinished && (
          <View style={styles.finishedBadge}>
            <View style={styles.finishedTextRow}>
              <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
              <Text style={styles.finishedText}>День завершён</Text>
            </View>
            <TouchableOpacity onPress={handleUnfinish}>
              <Text style={styles.unfinishText}>Отменить</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.ringWrap}>
          <ProgressRing progress={pct} color={ringColor}>
            <Text style={styles.ringKcal}>{kcal}</Text>
            <Text style={styles.ringNorm}>из {goals.calories} ккал</Text>
          </ProgressRing>
          <View style={styles.ringBarWrap}>
            <MacroBar value={stats.calories} goal={goals.calories} color={colors.primary} colors={colors} />
            <Text style={[styles.ringBarLabel, over && { color: colors.danger }]}>
              {kcalLeft >= 0 ? `Осталось ${kcalLeft} ккал` : `Превышение на ${-kcalLeft} ккал`}
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          {[
            { key: 'protein_g', label: 'Белки', color: colors.protein },
            { key: 'fat_g', label: 'Жиры', color: colors.fat },
            { key: 'carbs_g', label: 'Углеводы', color: colors.carbs },
          ].map(({ key, label, color }) => (
            <View key={key} style={styles.macroRow}>
              <View style={styles.macroHeader}>
                <Text style={styles.macroLabel}>{label}</Text>
                <Text style={styles.macroVal}>{Math.round(stats[key])}г / {goals[key]}г</Text>
              </View>
              <MacroBar value={stats[key]} goal={goals[key]} color={color} colors={colors} />
            </View>
          ))}
        </View>

        {Object.keys(aminoTotals).length > 0 && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Аминокислоты за день</Text>
            <View style={{ gap: 10 }}>
              {Object.entries(AMINO_GOALS).map(([key, goal]) => {
                const val = aminoTotals[key] || 0;
                const low = val < goal * 0.8;
                const aminoPct = Math.min((val / goal) * 100, 100);
                return (
                  <View key={key}>
                    <View style={styles.aminoHeader}>
                      <Text style={styles.aminoName}>{AMINO_LABELS[key] || key}</Text>
                      <View style={styles.aminoValRow}>
                        {low && <Ionicons name="alert-circle" size={13} color={colors.danger} />}
                        <Text style={[styles.aminoVal, low && { color: colors.danger }]}>
                          {val.toFixed(1)} / {goal} г
                        </Text>
                      </View>
                    </View>
                    <View style={[styles.aminoTrack, { backgroundColor: colors.track }]}>
                      <View style={{
                        width: `${aminoPct}%`, height: 6, borderRadius: 3,
                        backgroundColor: low ? colors.danger : colors.primary,
                      }} />
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {meals.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Приёмы пищи</Text>
            <View style={{ gap: 10 }}>
              {meals.map((meal, i) => (
                <TouchableOpacity key={i} style={styles.mealRow} onPress={() => setEditingIndex(i)} activeOpacity={0.7}>
                  <View style={[styles.mealIcon, { backgroundColor: colors.track }]}>
                    <Ionicons name="restaurant-outline" size={18} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.mealName}>{meal.name}</Text>
                    <Text style={styles.mealMeta}>
                      {meal.time ? `${formatTime(meal.time)} · ` : ''}{meal.portion_g}г
                    </Text>
                  </View>
                  <Text style={styles.mealCal}>{meal.calories} ккал</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ) : (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>Пока нет приёмов пищи</Text>
            <Text style={styles.emptyHint}>Сфотографируйте еду через кнопку камеры внизу</Text>
          </View>
        )}

        <TouchableOpacity style={styles.recBtn} onPress={toggleRecommendation}>
          <Ionicons name="sparkles-outline" size={18} color={colors.primary} />
          <Text style={styles.recBtnText}>{dayFinished ? 'Итог дня' : 'Что доесть сегодня?'}</Text>
          <Ionicons name={showRec ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textGray} />
        </TouchableOpacity>

        {showRec && (
          <View style={styles.recBox}>
            {loadingRec ? (
              <View style={styles.recLoading}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={styles.recLoadingText}>Анализирую ваш день...</Text>
              </View>
            ) : (
              <Text style={styles.recText}>{recText}</Text>
            )}
          </View>
        )}

        {!dayFinished && (
          <TouchableOpacity style={[styles.finishBtn, { backgroundColor: ringColor }]} onPress={handleOpenFinish}>
            <Text style={styles.finishBtnText}>Завершить день</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      <EditMealSheet
        visible={editingIndex !== null}
        meal={editingMeal}
        onClose={() => setEditingIndex(null)}
        onSave={saveEditedMeal}
        onDelete={deleteEditedMeal}
      />

      <FinishDaySheet
        visible={finishSheet}
        onClose={() => { setFinishSheet(false); loadData(); }}
        stats={stats}
        goals={goals}
        onConfirm={confirmFinishDay}
      />
    </>
  );
}

const getStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingTop: 60, paddingBottom: 32, gap: 16 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '800', color: colors.text },
  dateLabel: { fontSize: 13.5, color: colors.textGray, marginTop: 2 },
  avatar: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  finishedBadge: {
    backgroundColor: colors.primaryBg, borderRadius: 12, padding: 12,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  finishedTextRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  finishedText: { fontSize: 15, fontWeight: '600', color: colors.primary },
  unfinishText: { fontSize: 13, color: colors.textGray, textDecorationLine: 'underline' },
  ringWrap: { alignItems: 'center', paddingTop: 6 },
  ringKcal: { fontSize: 38, fontWeight: '800', color: colors.text, lineHeight: 42 },
  ringNorm: { fontSize: 12.5, color: colors.textGray, marginTop: 6 },
  ringBarWrap: { width: '100%', marginTop: 18, gap: 8 },
  ringBarLabel: { fontSize: 13, fontWeight: '600', color: colors.primary, textAlign: 'center' },
  card: { backgroundColor: colors.card, borderRadius: 20, padding: 20, gap: 14, ...SHADOW },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  macroRow: { gap: 6 },
  macroHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  macroLabel: { fontSize: 14, color: colors.textGray },
  macroVal: { fontSize: 14, fontWeight: '600', color: colors.text },
  aminoHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  aminoName: { fontSize: 13, color: colors.text },
  aminoValRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  aminoVal: { fontSize: 12.5, fontWeight: '600', color: colors.textGray },
  aminoTrack: { width: '100%', height: 6, borderRadius: 3, overflow: 'hidden' },
  mealRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mealIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  mealName: { fontSize: 14.5, fontWeight: '600', color: colors.text },
  mealMeta: { fontSize: 12, color: colors.textLight, marginTop: 2 },
  mealCal: { fontSize: 14, fontWeight: '700', color: colors.primary },
  emptyBox: { alignItems: 'center', padding: 32 },
  emptyText: { fontSize: 16, color: colors.textGray, marginBottom: 6 },
  emptyHint: { fontSize: 13, color: colors.textLight, textAlign: 'center' },
  recBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderWidth: 2, borderColor: colors.primary, borderRadius: 16, paddingVertical: 15,
  },
  recBtnText: { fontSize: 15, fontWeight: '700', color: colors.primary },
  recBox: { backgroundColor: colors.card, borderRadius: 20, padding: 20, ...SHADOW },
  recLoading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  recLoadingText: { fontSize: 14, color: colors.textGray },
  recText: { fontSize: 14, color: colors.text, lineHeight: 22 },
  finishBtn: { borderRadius: 16, paddingVertical: 17, alignItems: 'center' },
  finishBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
});
