import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { getFavorites, removeFavorite, saveMeal } from '../utils/storage';
import { useTheme, SHADOW } from '../utils/theme';
import { useToast } from '../utils/toast';

export default function MyFoodsScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const showToast = useToast();
  const [favorites, setFavorites] = useState([]);

  useFocusEffect(
    useCallback(() => {
      getFavorites().then(setFavorites);
    }, [])
  );

  // Тап по продукту сразу пишет его в сегодняшний день — без похода к Claude
  const logFood = async (food) => {
    await saveMeal(food);
    showToast(`«${food.name}» добавлено в историю`);
  };

  const removeFood = async (name) => {
    await removeFavorite(name);
    setFavorites(await getFavorites());
    showToast('Удалено из избранного');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Мои продукты</Text>
      </View>

      {favorites.length === 0 && (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>Пока нет избранного</Text>
          <Text style={styles.emptyHint}>Сохраняйте часто съедаемые блюда с экрана анализа</Text>
        </View>
      )}

      {favorites.map((food, i) => (
        <TouchableOpacity key={i} style={styles.card} onPress={() => logFood(food)} activeOpacity={0.7}>
          <View style={[styles.starIcon, { backgroundColor: colors.primary + '26' }]}>
            <Ionicons name="star" size={18} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.foodName}>{food.name}</Text>
            <Text style={styles.foodMeta}>
              {food.portion_g}г · {food.calories} ккал · белок {Math.round(food.protein_g)}г
            </Text>
          </View>
          <TouchableOpacity
            onPress={(e) => { e.stopPropagation(); removeFood(food.name); }}
            style={styles.deleteBtn}
          >
            <Ionicons name="trash-outline" size={18} color={colors.danger} />
          </TouchableOpacity>
        </TouchableOpacity>
      ))}

      {favorites.length > 0 && (
        <View style={styles.hintBox}>
          <Ionicons name="information-circle-outline" size={16} color={colors.textGray} />
          <Text style={styles.hintText}>
            Нажмите на продукт, чтобы сразу записать его в сегодняшний день
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const getStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingTop: 60, paddingBottom: 32, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backBtn: { padding: 4 },
  title: { fontSize: 22, fontWeight: '800', color: colors.text },
  emptyBox: { alignItems: 'center', padding: 40 },
  emptyText: { fontSize: 18, color: colors.textGray, marginBottom: 8 },
  emptyHint: { fontSize: 14, color: colors.textLight, textAlign: 'center' },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: colors.card, borderRadius: 16, padding: 14, ...SHADOW,
  },
  starIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  foodName: { fontSize: 14.5, fontWeight: '600', color: colors.text },
  foodMeta: { fontSize: 12, color: colors.textLight, marginTop: 2 },
  deleteBtn: { padding: 6 },
  hintBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: colors.inputBg, borderRadius: 12, padding: 12, marginTop: 4,
  },
  hintText: { flex: 1, fontSize: 12.5, color: colors.textGray, lineHeight: 17 },
});
