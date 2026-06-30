import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Modal, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getMeals, updateMeal } from '../utils/storage';

function getDayKey(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return `meals_${d.getFullYear()}_${d.getMonth()}_${d.getDate()}`;
}

function getDayLabel(daysAgo) {
  if (daysAgo === 0) return 'Сегодня';
  if (daysAgo === 1) return 'Вчера';
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}

function formatTime(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

export default function HistoryScreen() {
  const [days, setDays] = useState([]);
  const [editModal, setEditModal] = useState(false);
  const [editingMeal, setEditingMeal] = useState(null);
  const [editingDayIndex, setEditingDayIndex] = useState(null);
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
      const meals = await getMeals(getDayKey(i));
      if (meals.length > 0) {
        const totalCal = meals.reduce((s, m) => s + (m.calories || 0), 0);
        const totalProtein = meals.reduce((s, m) => s + (m.protein_g || 0), 0);
        result.push({ label: getDayLabel(i), daysAgo: i, meals, totalCal, totalProtein });
      }
    }
    setDays(result);
  };

  const deleteMeal = async (dayIndex, mealIndex) => {
    Alert.alert('Удалить?', 'Убрать этот приём пищи?', [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Удалить', style: 'destructive',
        onPress: async () => {
          const key = getDayKey(dayIndex);
          const meals = await getMeals(key);
          meals.splice(mealIndex, 1);
          await AsyncStorage.setItem(key, JSON.stringify(meals));
          loadHistory();
        },
      },
    ]);
  };

  const openEdit = (dayIndex, mealIndex, meal) => {
    setEditingDayIndex(dayIndex);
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
    const ratio = newPortion / editOriginal.portion_g;
    setEditingMeal({
      ...editOriginal,
      portion_g: newPortion,
      calories: Math.round(editOriginal.calories * ratio),
      protein_g: Math.round(editOriginal.protein_g * ratio * 10) / 10,
      fat_g: Math.round(editOriginal.fat_g * ratio * 10) / 10,
      carbs_g: Math.round(editOriginal.carbs_g * ratio * 10) / 10,
      amino_acids: Object.fromEntries(
        Object.entries(editOriginal.amino_acids || {}).map(([k, v]) => [k, Math.round(v * ratio * 10) / 10])
      ),
    });
  };

  const saveEdit = async () => {
    const dayKey = getDayKey(editingDayIndex);
    const finalMeal = {
      ...editingMeal,
      name: editName,
      portion_g: parseFloat(editPortion) || editingMeal.portion_g,
    };
    await updateMeal(dayKey, editingMealIndex, finalMeal);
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
                onPress={() => openEdit(day.daysAgo, mealIndex, meal)}
                activeOpacity={0.7}
              >
                <View style={styles.mealTop}>
                  <View style={styles.mealInfo}>
                    <Text style={styles.mealName}>{meal.name}</Text>
                    <Text style={styles.mealTime}>{formatTime(meal.time)} · ✏️ нажми чтобы изменить</Text>
                  </View>
                  <TouchableOpacity
                    onPress={(e) => { e.stopPropagation(); deleteMeal(day.daysAgo, mealIndex); }}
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

      {/* Модалка редактирования */}
      <Modal visible={editModal} transparent animationType="slide">
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Редактировать приём</Text>

            <Text style={styles.fieldLabel}>Название</Text>
            <TextInput
              style={styles.input}
              value={editName}
              onChangeText={setEditName}
            />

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
                <View style={styles.macroItem}>
                  <Text style={styles.macroValue}>{editingMeal.calories}</Text>
                  <Text style={styles.macroLabel}>ккал</Text>
                </View>
                <View style={styles.macroItem}>
                  <Text style={styles.macroValue}>{editingMeal.protein_g}г</Text>
                  <Text style={styles.macroLabel}>белок</Text>
                </View>
                <View style={styles.macroItem}>
                  <Text style={styles.macroValue}>{editingMeal.fat_g}г</Text>
                  <Text style={styles.macroLabel}>жиры</Text>
                </View>
                <View style={styles.macroItem}>
                  <Text style={styles.macroValue}>{editingMeal.carbs_g}г</Text>
                  <Text style={styles.macroLabel}>углеводы</Text>
                </View>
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
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  content: { padding: 20, paddingTop: 60, gap: 20 },
  title: { fontSize: 28, fontWeight: 'bold', color: '#1a1a1a' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  emptyText: { fontSize: 18, color: '#888' },
  emptyHint: { fontSize: 14, color: '#aaa' },
  dayBlock: { gap: 10 },
  dayHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dayLabel: { fontSize: 16, fontWeight: '700', color: '#1a1a1a' },
  dayStats: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dayStat: { fontSize: 13, color: '#4CAF50', fontWeight: '600' },
  dayStatSep: { color: '#ccc' },
  mealCard: { backgroundColor: '#fff', borderRadius: 14, padding: 16, gap: 10 },
  mealTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  mealInfo: { flex: 1 },
  mealName: { fontSize: 15, fontWeight: '600', color: '#1a1a1a' },
  mealTime: { fontSize: 11, color: '#aaa', marginTop: 2 },
  deleteBtn: { padding: 4 },
  deleteIcon: { fontSize: 16 },
  mealMacros: { flexDirection: 'row', gap: 12 },
  mealCal: { fontSize: 14, fontWeight: '700', color: '#4CAF50' },
  mealMacro: { fontSize: 13, color: '#666' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalBox: {
    backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, gap: 12,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#1a1a1a' },
  fieldLabel: { fontSize: 13, color: '#888' },
  input: {
    borderWidth: 1, borderColor: '#ddd', borderRadius: 12,
    padding: 14, fontSize: 16, backgroundColor: '#f9f9f9',
  },
  portionRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  portionInput: {
    flex: 1, borderWidth: 1, borderColor: '#ddd', borderRadius: 12,
    padding: 14, fontSize: 16, fontWeight: '600', backgroundColor: '#f9f9f9',
  },
  portionUnit: { fontSize: 16, color: '#888' },
  macrosPreview: {
    flexDirection: 'row', justifyContent: 'space-between',
    backgroundColor: '#f9f9f9', borderRadius: 12, padding: 16,
  },
  macroItem: { alignItems: 'center' },
  macroValue: { fontSize: 16, fontWeight: 'bold', color: '#4CAF50' },
  macroLabel: { fontSize: 11, color: '#888', marginTop: 2 },
  modalBtns: { flexDirection: 'row', gap: 10, marginTop: 8 },
  modalCancel: { flex: 1, padding: 14, borderRadius: 12, alignItems: 'center', backgroundColor: '#f5f5f5' },
  modalCancelText: { fontSize: 15, color: '#888', fontWeight: '600' },
  modalConfirm: { flex: 1, padding: 14, borderRadius: 12, alignItems: 'center', backgroundColor: '#4CAF50' },
  modalConfirmText: { fontSize: 15, color: '#fff', fontWeight: '600' },
});