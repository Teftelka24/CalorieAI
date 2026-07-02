import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { getMeals, updateMeal, deleteMeal } from '../utils/storage';
import { getDayKey, getDayLabel, formatTime } from '../utils/helpers';
import { useTheme, SHADOW } from '../utils/theme';
import { useToast } from '../utils/toast';
import EditMealSheet from '../components/EditMealSheet';

export default function HistoryScreen() {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const showToast = useToast();
  const [days, setDays] = useState([]);
  const [editing, setEditing] = useState(null); // { dayKey, index, meal }

  useFocusEffect(
    useCallback(() => {
      loadHistory();
    }, [])
  );

  const loadHistory = async () => {
    const result = [];
    for (let i = 0; i < 7; i++) {
      const dayKey = getDayKey(i);
      const meals = await getMeals(dayKey);
      if (meals.length > 0) {
        const totalCal = meals.reduce((s, m) => s + (m.calories || 0), 0);
        result.push({ label: getDayLabel(i), dayKey, meals, totalCal });
      }
    }
    setDays(result);
  };

  const saveEdited = async (finalMeal) => {
    await updateMeal(editing.dayKey, editing.index, finalMeal);
    setEditing(null);
    loadHistory();
    showToast('Изменения сохранены');
  };

  const deleteEdited = async () => {
    await deleteMeal(editing.dayKey, editing.index);
    setEditing(null);
    loadHistory();
    showToast('Приём пищи удалён');
  };

  if (days.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>История пуста</Text>
        <Text style={styles.emptyHint}>Добавляйте еду через кнопку камеры внизу</Text>
      </View>
    );
  }

  return (
    <>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Text style={styles.title}>История</Text>

        {days.map((day) => (
          <View key={day.dayKey} style={styles.dayBlock}>
            <View style={styles.dayHeader}>
              <Text style={styles.dayLabel}>{day.label}</Text>
              <Text style={styles.dayTotal}>{Math.round(day.totalCal)} ккал</Text>
            </View>

            {day.meals.map((meal, index) => (
              <TouchableOpacity
                key={index}
                style={styles.mealCard}
                onPress={() => setEditing({ dayKey: day.dayKey, index, meal })}
                activeOpacity={0.7}
              >
                <View style={[styles.mealIcon, { backgroundColor: colors.track }]}>
                  <Ionicons name="restaurant-outline" size={18} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.mealName}>{meal.name}</Text>
                  <Text style={styles.mealMeta}>
                    {meal.time ? `${formatTime(meal.time)} · ` : ''}{meal.portion_g}г
                    {'  ·  '}Б{Math.round(meal.protein_g)} Ж{Math.round(meal.fat_g)} У{Math.round(meal.carbs_g)}
                  </Text>
                </View>
                <Text style={styles.mealCal}>{meal.calories} ккал</Text>
              </TouchableOpacity>
            ))}
          </View>
        ))}
      </ScrollView>

      <EditMealSheet
        visible={editing !== null}
        meal={editing?.meal}
        onClose={() => setEditing(null)}
        onSave={saveEdited}
        onDelete={deleteEdited}
      />
    </>
  );
}

const getStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingTop: 60, paddingBottom: 32, gap: 20 },
  title: { fontSize: 22, fontWeight: '800', color: colors.text },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.bg },
  emptyText: { fontSize: 18, color: colors.textGray },
  emptyHint: { fontSize: 14, color: colors.textLight },
  dayBlock: { gap: 10 },
  dayHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dayLabel: { fontSize: 16, fontWeight: '700', color: colors.text },
  dayTotal: { fontSize: 13, color: colors.primary, fontWeight: '600' },
  mealCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: colors.card, borderRadius: 16, padding: 14, ...SHADOW,
  },
  mealIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  mealName: { fontSize: 14.5, fontWeight: '600', color: colors.text },
  mealMeta: { fontSize: 12, color: colors.textLight, marginTop: 2 },
  mealCal: { fontSize: 14, fontWeight: '700', color: colors.primary },
});
