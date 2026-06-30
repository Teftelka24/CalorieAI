import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Dimensions } from 'react-native';
import { useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { BarChart } from 'react-native-chart-kit';
import { getMeals, getUserProfile } from '../utils/storage';

const screenWidth = Dimensions.get('window').width;

function getDayKey(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return `meals_${d.getFullYear()}_${d.getMonth()}_${d.getDate()}`;
}

function getDayLabel(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toLocaleDateString('ru-RU', { weekday: 'short' });
}

export default function StatsScreen({ navigation }) {
  const [weekData, setWeekData] = useState([]);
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
        label: getDayLabel(i),
        calories,
        protein: Math.round(protein),
        hasMeals: meals.length > 0,
      });
    }
    setWeekData(data);
    setLoading(false);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <Text style={styles.loadingText}>Считаю статистику...</Text>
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

  const daysOnTarget = daysWithData.filter(d =>
    d.calories <= calorieGoal * 1.1 && d.calories >= calorieGoal * 0.8
  ).length;

  const chartConfig = {
    backgroundGradientFrom: '#fff',
    backgroundGradientTo: '#fff',
    decimalPlaces: 0,
    color: (opacity = 1) => `rgba(76, 175, 80, ${opacity})`,
    labelColor: () => '#888',
    barPercentage: 0.6,
    propsForBackgroundLines: { stroke: '#f0f0f0' },
  };

  const calorieChartData = {
    labels: weekData.map(d => d.label),
    datasets: [{ data: weekData.map(d => d.calories || 0) }],
  };

  const proteinChartData = {
    labels: weekData.map(d => d.label),
    datasets: [{ data: weekData.map(d => d.protein || 0) }],
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Статистика</Text>
      </View>

      {/* Сводка */}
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

      {/* График калорий */}
      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>Калории за неделю</Text>
        <Text style={styles.chartSubtitle}>Норма: {calorieGoal} ккал/день</Text>
        <BarChart
          data={calorieChartData}
          width={screenWidth - 64}
          height={200}
          chartConfig={chartConfig}
          style={styles.chart}
          fromZero
          showValuesOnTopOfBars
          yAxisLabel=""
          yAxisSuffix=""
        />
      </View>

      {/* График белка */}
      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>Белок за неделю</Text>
        <Text style={styles.chartSubtitle}>Норма: {proteinGoal}г/день</Text>
        <BarChart
          data={proteinChartData}
          width={screenWidth - 64}
          height={200}
          chartConfig={{
            ...chartConfig,
            color: (opacity = 1) => `rgba(33, 150, 243, ${opacity})`,
          }}
          style={styles.chart}
          fromZero
          showValuesOnTopOfBars
          yAxisLabel=""
          yAxisSuffix="г"
        />
      </View>

      {daysWithData.length === 0 && (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>Пока нет данных за неделю</Text>
          <Text style={styles.emptyHint}>Добавляй приёмы пищи каждый день</Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  content: { padding: 20, paddingTop: 60, gap: 16, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadingText: { color: '#888', fontSize: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backBtn: { padding: 4 },
  backIcon: { fontSize: 24, color: '#1a1a1a' },
  title: { fontSize: 28, fontWeight: 'bold', color: '#1a1a1a' },
  summaryRow: { flexDirection: 'row', gap: 10 },
  summaryCard: {
    flex: 1, backgroundColor: '#fff', borderRadius: 16,
    padding: 16, alignItems: 'center', gap: 4,
  },
  summaryValue: { fontSize: 20, fontWeight: 'bold', color: '#4CAF50' },
  summaryLabel: { fontSize: 11, color: '#888', textAlign: 'center' },
  chartCard: { backgroundColor: '#fff', borderRadius: 16, padding: 16, gap: 4 },
  chartTitle: { fontSize: 16, fontWeight: '600', color: '#1a1a1a' },
  chartSubtitle: { fontSize: 12, color: '#888', marginBottom: 8 },
  chart: { borderRadius: 12, marginLeft: -16 },
  emptyBox: { alignItems: 'center', padding: 40 },
  emptyText: { fontSize: 16, color: '#888', marginBottom: 6 },
  emptyHint: { fontSize: 13, color: '#aaa' },
});