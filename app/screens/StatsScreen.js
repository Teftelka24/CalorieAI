import { View, Text, StyleSheet, ScrollView, Dimensions } from 'react-native';
import { useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { BarChart, LineChart } from 'react-native-chart-kit';
import { getMeals, getUserProfile, getWeightLog } from '../utils/storage';
import { getDayKey, getWeekdayLabel } from '../utils/helpers';
import { useTheme, SHADOW } from '../utils/theme';

const screenWidth = Dimensions.get('window').width;

export default function StatsScreen() {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const [weekData, setWeekData] = useState([]);
  const [weightData, setWeightData] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      loadStats();
    }, [])
  );

  const loadStats = async () => {
    setLoading(true);
    const prof = await getUserProfile();
    setProfile(prof);

    const data = [];
    for (let i = 6; i >= 0; i--) {
      const meals = await getMeals(getDayKey(i));
      const calories = meals.reduce((s, m) => s + (m.calories || 0), 0);
      const protein = meals.reduce((s, m) => s + (m.protein_g || 0), 0);
      data.push({
        label: getWeekdayLabel(i),
        calories,
        protein: Math.round(protein),
        hasMeals: meals.length > 0,
      });
    }
    setWeekData(data);

    const weightLog = await getWeightLog();
    setWeightData(weightLog.slice(-7));

    setLoading(false);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <Text style={styles.loadingText}>Считаем статистику...</Text>
      </View>
    );
  }

  const daysWithData = weekData.filter(d => d.hasMeals);
  const avgCalories = daysWithData.length
    ? Math.round(daysWithData.reduce((s, d) => s + d.calories, 0) / daysWithData.length)
    : 0;
  const avgProtein = daysWithData.length
    ? Math.round(daysWithData.reduce((s, d) => s + d.protein, 0) / daysWithData.length)
    : 0;

  const calorieGoal = profile?.goals?.calories || 2200;
  const proteinGoal = profile?.goals?.protein_g || 150;

  // "Дней в норме" — отклонение от целевых калорий не больше 10%
  const daysOnTarget = daysWithData.filter(d =>
    d.calories >= calorieGoal * 0.9 && d.calories <= calorieGoal * 1.1
  ).length;

  const baseChartConfig = {
    backgroundGradientFrom: colors.card,
    backgroundGradientTo: colors.card,
    decimalPlaces: 0,
    labelColor: () => colors.textGray,
    barPercentage: 0.6,
    propsForBackgroundLines: { stroke: colors.borderLight },
  };

  // Конвертирует hex-цвет в rgba-функцию для chart-kit
  const colorFn = (hex) => (opacity = 1) => {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${opacity})`;
  };

  const calorieChartData = {
    labels: weekData.map(d => d.label),
    datasets: [{ data: weekData.map(d => d.calories || 0) }],
  };

  const proteinChartData = {
    labels: weekData.map(d => d.label),
    datasets: [{ data: weekData.map(d => d.protein || 0) }],
  };

  const weightDelta = weightData.length > 1
    ? Math.round((weightData[weightData.length - 1].weight - weightData[0].weight) * 10) / 10
    : 0;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Статистика</Text>

      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryValue}>{avgCalories}</Text>
          <Text style={styles.summaryLabel}>сред. ккал</Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryValue}>{avgProtein}г</Text>
          <Text style={styles.summaryLabel}>сред. белок</Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryValue}>{daysOnTarget}/{daysWithData.length}</Text>
          <Text style={styles.summaryLabel}>дней в норме</Text>
        </View>
      </View>

      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>Калории за неделю</Text>
        <Text style={styles.chartSubtitle}>Норма: {calorieGoal} ккал/день</Text>
        <BarChart
          data={calorieChartData}
          width={screenWidth - 64}
          height={200}
          chartConfig={{ ...baseChartConfig, color: colorFn(colors.primary) }}
          style={styles.chart}
          fromZero
          showValuesOnTopOfBars
          yAxisLabel=""
          yAxisSuffix=""
        />
      </View>

      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>Белок за неделю</Text>
        <Text style={styles.chartSubtitle}>Норма: {proteinGoal}г/день</Text>
        <BarChart
          data={proteinChartData}
          width={screenWidth - 64}
          height={200}
          chartConfig={{ ...baseChartConfig, color: colorFn(colors.protein) }}
          style={styles.chart}
          fromZero
          showValuesOnTopOfBars
          yAxisLabel=""
          yAxisSuffix="г"
        />
      </View>

      {weightData.length > 1 && (
        <View style={styles.chartCard}>
          <View style={styles.chartHeader}>
            <Text style={styles.chartTitle}>Вес</Text>
            <Text style={[styles.weightDelta, { color: weightDelta <= 0 ? colors.primary : colors.fat }]}>
              {weightDelta > 0 ? '+' : ''}{weightDelta} кг
            </Text>
          </View>
          <Text style={styles.chartSubtitle}>Последние записи</Text>
          <LineChart
            data={{
              labels: weightData.map(w =>
                new Date(w.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
              ),
              datasets: [{ data: weightData.map(w => w.weight) }],
            }}
            width={screenWidth - 64}
            height={200}
            chartConfig={{ ...baseChartConfig, color: colorFn(colors.fat) }}
            style={styles.chart}
            bezier
          />
        </View>
      )}

      {daysWithData.length === 0 && (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>Пока нет данных за неделю</Text>
          <Text style={styles.emptyHint}>Добавляйте приёмы пищи каждый день</Text>
        </View>
      )}
    </ScrollView>
  );
}

const getStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingTop: 60, gap: 16, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  loadingText: { color: colors.textGray, fontSize: 16 },
  title: { fontSize: 22, fontWeight: '800', color: colors.text },
  summaryRow: { flexDirection: 'row', gap: 10 },
  summaryCard: {
    flex: 1, backgroundColor: colors.card, borderRadius: 16,
    padding: 16, alignItems: 'center', gap: 4, ...SHADOW,
  },
  summaryValue: { fontSize: 20, fontWeight: '800', color: colors.primary },
  summaryLabel: { fontSize: 11, color: colors.textGray, textAlign: 'center' },
  chartCard: { backgroundColor: colors.card, borderRadius: 20, padding: 16, gap: 4, ...SHADOW },
  chartHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chartTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  weightDelta: { fontSize: 14, fontWeight: '700' },
  chartSubtitle: { fontSize: 12, color: colors.textGray, marginBottom: 8 },
  chart: { borderRadius: 12, marginLeft: -16 },
  emptyBox: { alignItems: 'center', padding: 40 },
  emptyText: { fontSize: 16, color: colors.textGray, marginBottom: 6 },
  emptyHint: { fontSize: 13, color: colors.textLight },
});
