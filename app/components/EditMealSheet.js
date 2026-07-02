import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { useState, useEffect } from 'react';
import Sheet from './Sheet';
import { recalcByPortion } from '../utils/helpers';
import { useTheme } from '../utils/theme';

// Bottom sheet редактирования приёма пищи (Главная + История):
// название, степпер граммовки ±10, live-пересчёт КБЖУ, Удалить / Сохранить.
export default function EditMealSheet({ visible, meal, onClose, onSave, onDelete }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const [name, setName] = useState('');
  const [grams, setGrams] = useState('0');

  useEffect(() => {
    if (visible && meal) {
      setName(meal.name);
      setGrams(String(meal.portion_g));
    }
  }, [visible, meal]);

  if (!meal) return null;

  const gramsNum = parseFloat(grams) || 0;
  const live = gramsNum > 0 ? recalcByPortion(meal, gramsNum) : meal;

  const adjustGrams = (delta) => {
    const next = Math.max(0, Math.round((parseFloat(grams) || 0) + delta));
    setGrams(String(next));
  };

  const handleSave = () => {
    onSave({ ...live, name, portion_g: gramsNum || meal.portion_g });
  };

  return (
    <Sheet visible={visible} onClose={onClose}>
      <Text style={styles.title}>Редактировать приём</Text>

      <TextInput
        style={styles.nameInput}
        value={name}
        onChangeText={setName}
        placeholder="Название блюда"
        placeholderTextColor={colors.textLight}
      />

      <View style={styles.gramsRow}>
        <Text style={styles.gramsLabel}>Граммовка</Text>
        <View style={styles.stepper}>
          <TouchableOpacity style={styles.stepBtn} onPress={() => adjustGrams(-10)}>
            <Text style={styles.stepBtnText}>−</Text>
          </TouchableOpacity>
          <TextInput
            style={styles.gramsInput}
            value={grams}
            onChangeText={setGrams}
            keyboardType="numeric"
          />
          <Text style={styles.gramsUnit}>г</Text>
          <TouchableOpacity style={styles.stepBtn} onPress={() => adjustGrams(10)}>
            <Text style={styles.stepBtnText}>+</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.macros}>
        {[
          { label: 'ккал', value: live.calories, color: colors.primary },
          { label: 'белки', value: `${live.protein_g}г`, color: colors.protein },
          { label: 'жиры', value: `${live.fat_g}г`, color: colors.fat },
          { label: 'углеводы', value: `${live.carbs_g}г`, color: colors.carbs },
        ].map(({ label, value, color }) => (
          <View key={label} style={styles.macroItem}>
            <Text style={[styles.macroValue, { color }]}>{value}</Text>
            <Text style={styles.macroLabel}>{label}</Text>
          </View>
        ))}
      </View>

      <View style={styles.btnRow}>
        <TouchableOpacity style={styles.deleteBtn} onPress={onDelete}>
          <Text style={styles.deleteBtnText}>Удалить</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
          <Text style={styles.saveBtnText}>Сохранить</Text>
        </TouchableOpacity>
      </View>
    </Sheet>
  );
}

const getStyles = (colors) => StyleSheet.create({
  title: { fontSize: 18, fontWeight: '700', color: colors.text, marginBottom: 16 },
  nameInput: {
    width: '100%', fontSize: 16, fontWeight: '600', color: colors.text,
    backgroundColor: colors.inputBg, borderRadius: 12, padding: 13, paddingHorizontal: 14, marginBottom: 14,
  },
  gramsRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: colors.inputBg, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 14, marginBottom: 16,
  },
  gramsLabel: { fontSize: 14, color: colors.textGray },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBtn: {
    width: 30, height: 30, borderRadius: 9, backgroundColor: colors.card,
    alignItems: 'center', justifyContent: 'center',
  },
  stepBtnText: { fontSize: 17, fontWeight: '700', color: colors.text },
  gramsInput: { minWidth: 52, textAlign: 'center', fontSize: 15, fontWeight: '700', color: colors.text, padding: 4 },
  gramsUnit: { fontSize: 14, color: colors.textGray },
  macros: {
    flexDirection: 'row', justifyContent: 'space-between',
    backgroundColor: colors.inputBg, borderRadius: 12, padding: 16, marginBottom: 18,
  },
  macroItem: { alignItems: 'center' },
  macroValue: { fontSize: 16, fontWeight: '800' },
  macroLabel: { fontSize: 11, color: colors.textGray, marginTop: 2 },
  btnRow: { flexDirection: 'row', gap: 10 },
  deleteBtn: {
    flex: 1, padding: 15, borderRadius: 14, alignItems: 'center',
    borderWidth: 2, borderColor: colors.danger,
  },
  deleteBtnText: { fontSize: 15, color: colors.danger, fontWeight: '700' },
  saveBtn: { flex: 1.5, padding: 15, borderRadius: 14, alignItems: 'center', backgroundColor: colors.primary },
  saveBtnText: { fontSize: 15, color: '#fff', fontWeight: '700' },
});
