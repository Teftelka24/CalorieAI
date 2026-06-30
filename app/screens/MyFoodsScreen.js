import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { getFoodBase, saveMeal, saveFoodToBase, deleteFoodFromBase } from '../utils/storage';
import { COLORS } from '../utils/constants';

export default function MyFoodsScreen({ navigation }) {
  const [foods, setFoods] = useState([]);

  useFocusEffect(
    useCallback(() => {
      loadFoods();
    }, [])
  );

  const loadFoods = async () => {
    const base = await getFoodBase();
    base.sort((a, b) => (b.usedCount || 0) - (a.usedCount || 0));
    setFoods(base);
  };

  const quickAdd = (food) => {
    Alert.alert(
      food.name,
      `Добавить в сегодняшнюю историю?\n${food.calories} ккал · ${food.portion_g}г`,
      [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'Добавить', onPress: async () => {
            await saveMeal(food);
            await saveFoodToBase(food);
            loadFoods();
            Alert.alert('✅ Добавлено', `${food.name} в истории`);
          }
        },
      ]
    );
  };

  const confirmDelete = (name) => {
    Alert.alert('Удалить из базы?', `Убрать "${name}" из моих блюд?`, [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Удалить', style: 'destructive',
        onPress: async () => {
          await deleteFoodFromBase(name);
          loadFoods();
        }
      },
    ]);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Мои блюда</Text>
      </View>

      {foods.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>База пуста</Text>
          <Text style={styles.emptyHint}>Сохраняй блюда через камеру — они появятся здесь для быстрого добавления</Text>
        </View>
      ) : (
        <>
          <Text style={styles.subtitle}>Отсортировано по частоте использования</Text>
          {foods.map((food, i) => (
            <View key={i} style={styles.foodCard}>
              <TouchableOpacity
                style={styles.foodMain}
                onPress={() => quickAdd(food)}
                activeOpacity={0.7}
              >
                <View style={styles.foodInfo}>
                  <View style={styles.foodNameRow}>
                    <Text style={styles.foodName}>{food.name}</Text>
                    {food.usedCount > 1 && (
                      <View style={styles.countBadge}>
                        <Text style={styles.countText}>×{food.usedCount}</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.foodMacros}>
                    {food.calories} ккал · {food.portion_g}г · Б{food.protein_g} Ж{food.fat_g} У{food.carbs_g}
                  </Text>
                </View>
                <Text style={styles.addIcon}>+</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.deleteBtn}
                onPress={() => confirmDelete(food.name)}
              >
                <Text style={styles.deleteIcon}>🗑</Text>
              </TouchableOpacity>
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 20, paddingTop: 60, gap: 12, paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  backBtn: { padding: 4 },
  backIcon: { fontSize: 24, color: COLORS.text },
  title: { fontSize: 28, fontWeight: 'bold', color: COLORS.text },
  subtitle: { fontSize: 13, color: COLORS.textGray, marginBottom: 4 },
  emptyBox: { alignItems: 'center', padding: 40, gap: 8 },
  emptyText: { fontSize: 18, color: COLORS.textGray },
  emptyHint: { fontSize: 14, color: COLORS.textLight, textAlign: 'center' },
  foodCard: {
    backgroundColor: COLORS.white, borderRadius: 12,
    flexDirection: 'row', alignItems: 'center',
  },
  foodMain: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', padding: 16,
  },
  foodInfo: { flex: 1 },
  foodNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  foodName: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  countBadge: {
    backgroundColor: COLORS.primaryLight, borderRadius: 10,
    paddingHorizontal: 8, paddingVertical: 2,
  },
  countText: { fontSize: 11, color: COLORS.primary, fontWeight: '700' },
  foodMacros: { fontSize: 12, color: COLORS.textGray, marginTop: 3 },
  addIcon: { fontSize: 28, color: COLORS.primary, fontWeight: '300', width: 36, textAlign: 'center' },
  deleteBtn: { padding: 16 },
  deleteIcon: { fontSize: 16 },
});