import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Modal, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { getMeals, updateMeal, deleteMeal } from '../utils/storage';
import { COLORS } from '../utils/constants';
import { getDayKey, getDayLabel, formatTime, recalcByPortion } from '../utils/helpers';

export default function HistoryScreen() {
  const [days, setDays] = useState([]);
  const [editModal, setEditModal] = useState(false);
  const [editingMeal, setEditingMeal] = useState(null);
  const [editingDayKey, setEditingDayKey] = useState(null);
  const [editingMealIndex, setEditingMealIndex] = useState(null);
  const [editName, setEditName] = useState('');
  const [editPortion, setEditPortion] = useState('');
  const [editOriginal, setEditOriginal] = useState(null);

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
        const totalProtein = meals.reduce((s, m) => s + (m.protein_g || 0), 0);
        result.push({ label: getDayLabel(i), dayKey, meals, totalCal, totalProtein });
      }
    }
    setDays(result);
  };

  const confirmDelete = (dayKey, mealIndex) => {
    Alert.alert('Удалить?', 'Убрать этот приём пищи?', [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Удалить', style: 'destructive',
        onPress: async () => {
          await deleteMeal(dayKey, mealIndex);
          loadHistory();
        },
      },
    ]);
  };

  const openEdit = (dayKey, mealIndex, meal) => {
    setEditingDayKey(dayKey);
    setEditingMealIndex(mealIndex);
    setEditingMeal(meal);
    setEditOriginal(meal);
    setEditName(meal.name);
    setEditPortion(String(meal.portion_g));
    setEditModal(true);
  };

  const handlePortionChange = (val) => {
    setEditPortion(val);
    const newPortion = parseFloat(val);
    if (!newPortion || !editOriginal) return;
    setEditingMeal(recalcByPortion(editOriginal, newPortion));
  };

  const saveEdit = async () => {
    const finalMeal = {
      ...editingMeal,
      name: editName,
      portion_g: parseFloat(editPortion) || editingMeal.portion_g,
    };
    await updateMeal(editingDayKey, editingMealIndex, finalMeal);
    setEditModal(false);
    loadHistory();
  };

  if (days.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>История пуста</Text>
        <Text style={styles.emptyHint}>Начни добавлять еду через вкладку Камера 📷</Text>
      </View>
    );
  }

  return (
    <>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Text style={styles.title}>История</Text>

        {days.map((day, dayIndex) => (
          <View key={dayIndex} style={styles.dayBlock}>
            <View style={styles.dayHeader}>
              <Text style={styles.dayLabel}>{day.label}</Text>
              <View style={styles.dayStats}>
                <Text style={styles.dayStat}>{Math.round(day.totalCal)} ккал</Text>
                <Text style={styles.dayStatSep}>·</Text>
                <Text style={styles.dayStat}>{Math.round(day.totalProtein)}г белка</Text>
              </View>
            </View>

            {day.meals.map((meal, mealIndex) => (
              <TouchableOpacity
                key={mealIndex}
                style={styles.mealCard}
                onPress={() => openEdit(day.dayKey, mealIndex, meal)}
                activeOpacity={0.7}
              >
                <View style={styles.mealTop}>
                  <View style={styles.mealInfo}>
                    <Text style={styles.mealName}>{meal.name}</Text>
                    <Text style={styles.mealTime}>{formatTime(meal.time)} · ✏️ нажми чтобы изменить</Text>
                  </View>
                  <TouchableOpacity
                    onPress={(e) => { e.stopPropagation(); confirmDelete(day.dayKey, mealIndex); }}
                    style={styles.deleteBtn}
                  >
                    <Text style={styles.deleteIcon}>🗑</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.mealMacros}>
                  <Text style={styles.mealCal}>{meal.calories} ккал</Text>
                  <Text style={styles.mealMacro}>Б: {meal.protein_g}г</Text>
                  <Text style={styles.mealMacro}>Ж: {meal.fat_g}г</Text>
                  <Text style={styles.mealMacro}>У: {meal.carbs_g}г</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        ))}
      </ScrollView>

      <Modal visible={editModal} transparent animationType="slide">
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Редактировать приём</Text>

            <Text style={styles.fieldLabel}>Название</Text>
            <TextInput style={styles.input} value={editName} onChangeText={setEditName} />

            <Text style={styles.fieldLabel}>Граммовка</Text>
            <View style={styles.portionRow}>
              <TextInput
                style={styles.portionInput}
                value={editPortion}
                onChangeText={handlePortionChange}
                keyboardType="numeric"
              />
              <Text style={styles.portionUnit}>г</Text>
            </View>

            {editingMeal && (
              <View style={styles.macrosPreview}>
                {[
                  { label: 'ккал', value: editingMeal.calories },
                  { label: 'белок', value: `${editingMeal.protein_g}г` },
                  { label: 'жиры', value: `${editingMeal.fat_g}г` },
                  { label: 'углеводы', value: `${editingMeal.carbs_g}г` },
                ].map(({ label, value }) => (
                  <View key={label} style={styles.macroItem}>
                    <Text style={styles.macroValue}>{value}</Text>
                    <Text style={styles.macroLabel}>{label}</Text>
                  </View>
                ))}
              </View>
            )}

            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.modalCancel} onPress={() => setEditModal(false)}>
                <Text style={styles.modalCancelText}>Отмена</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalConfirm} onPress={saveEdit}>
                <Text style={styles.modalConfirmText}>Сохранить</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 20, paddingTop: 60, gap: 20 },
  title: { fontSize: 28, fontWeight: 'bold', color: COLORS.text },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  emptyText: { fontSize: 18, color: COLORS.textGray },
  emptyHint: { fontSize: 14, color: COLORS.textLight },
  dayBlock: { gap: 10 },
  dayHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dayLabel: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  dayStats: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dayStat: { fontSize: 13, color: COLORS.primary, fontWeight: '600' },
  dayStatSep: { color: '#ccc' },
  mealCard: { backgroundColor: COLORS.white, borderRadius: 14, padding: 16, gap: 10 },
  mealTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  mealInfo: { flex: 1 },
  mealName: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  mealTime: { fontSize: 11, color: COLORS.textLight, marginTop: 2 },
  deleteBtn: { padding: 4 },
  deleteIcon: { fontSize: 16 },
  mealMacros: { flexDirection: 'row', gap: 12 },
  mealCal: { fontSize: 14, fontWeight: '700', color: COLORS.primary },
  mealMacro: { fontSize: 13, color: '#666' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalBox: {
    backgroundColor: COLORS.white, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, gap: 12,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text },
  fieldLabel: { fontSize: 13, color: COLORS.textGray },
  input: {
    borderWidth: 1, borderColor: COLORS.border, borderRadius: 12,
    padding: 14, fontSize: 16, backgroundColor: '#f9f9f9',
  },
  portionRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  portionInput: {
    flex: 1, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12,
    padding: 14, fontSize: 16, fontWeight: '600', backgroundColor: '#f9f9f9',
  },
  portionUnit: { fontSize: 16, color: COLORS.textGray },
  macrosPreview: {
    flexDirection: 'row', justifyContent: 'space-between',
    backgroundColor: '#f9f9f9', borderRadius: 12, padding: 16,
  },
  macroItem: { alignItems: 'center' },
  macroValue: { fontSize: 16, fontWeight: 'bold', color: COLORS.primary },
  macroLabel: { fontSize: 11, color: COLORS.textGray, marginTop: 2 },
  modalBtns: { flexDirection: 'row', gap: 10, marginTop: 8 },
  modalCancel: { flex: 1, padding: 14, borderRadius: 12, alignItems: 'center', backgroundColor: COLORS.bg },
  modalCancelText: { fontSize: 15, color: COLORS.textGray, fontWeight: '600' },
  modalConfirm: { flex: 1, padding: 14, borderRadius: 12, alignItems: 'center', backgroundColor: COLORS.primary },
  modalConfirmText: { fontSize: 15, color: COLORS.white, fontWeight: '600' },
});