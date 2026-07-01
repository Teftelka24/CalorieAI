import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { getFavorites, removeFavorite, saveMeal } from '../utils/storage';
import { COLORS } from '../utils/constants';

export default function MyFoodsScreen({ navigation }) {
  const [favorites, setFavorites] = useState([]);

  useFocusEffect(
    useCallback(() => {
      getFavorites().then(setFavorites);
    }, [])
  );

  const logFood = (food) => {
    Alert.alert('Добавить?', `${food.name} — ${food.calories} ккал`, [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Добавить', onPress: async () => {
          await saveMeal(food);
          Alert.alert('✅ Сохранено', `${food.name} добавлен в историю`);
          navigation.goBack();
        },
      },
    ]);
  };

  const confirmRemove = (name) => {
    Alert.alert('Удалить из избранного?', name, [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Удалить', style: 'destructive',
        onPress: async () => {
          await removeFavorite(name);
          setFavorites(await getFavorites());
        },
      },
    ]);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Мои продукты</Text>
      </View>

      {favorites.length === 0 && (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>Пока нет избранного</Text>
          <Text style={styles.emptyHint}>Сохраняй часто съедаемые блюда со страницы анализа</Text>
        </View>
      )}

      {favorites.map((food, i) => (
        <TouchableOpacity key={i} style={styles.card} onPress={() => logFood(food)} activeOpacity={0.7}>
          <View style={styles.cardTop}>
            <Text style={styles.foodName}>{food.name}</Text>
            <TouchableOpacity
              onPress={(e) => { e.stopPropagation(); confirmRemove(food.name); }}
              style={styles.deleteBtn}
            >
              <Text style={styles.deleteIcon}>🗑</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.portion}>{food.portion_g}г</Text>
          <View style={styles.macros}>
            <Text style={styles.macroCal}>{food.calories} ккал</Text>
            <Text style={styles.macro}>Б: {food.protein_g}г</Text>
            <Text style={styles.macro}>Ж: {food.fat_g}г</Text>
            <Text style={styles.macro}>У: {food.carbs_g}г</Text>
          </View>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 20, paddingTop: 60, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backBtn: { padding: 4 },
  backIcon: { fontSize: 24, color: COLORS.text },
  title: { fontSize: 28, fontWeight: 'bold', color: COLORS.text },
  emptyBox: { alignItems: 'center', padding: 40 },
  emptyText: { fontSize: 18, color: COLORS.textGray, marginBottom: 8 },
  emptyHint: { fontSize: 14, color: COLORS.textLight, textAlign: 'center' },
  card: { backgroundColor: COLORS.white, borderRadius: 14, padding: 16, gap: 8 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  foodName: { fontSize: 15, fontWeight: '600', color: COLORS.text, flex: 1 },
  deleteBtn: { padding: 4 },
  deleteIcon: { fontSize: 16 },
  portion: { fontSize: 12, color: COLORS.textLight },
  macros: { flexDirection: 'row', gap: 12 },
  macroCal: { fontSize: 14, fontWeight: '700', color: COLORS.primary },
  macro: { fontSize: 13, color: '#666' },
});