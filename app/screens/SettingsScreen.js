import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ScrollView } from 'react-native';
import { useState, useEffect, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { getApiKey, saveApiKey, getActivity, saveActivity } from '../utils/storage';

const ACTIVITY_LEVELS = [
  { key: 'rest', label: '🛋 Отдых', desc: 'Дома, без нагрузок', calories: 2100 },
  { key: 'normal', label: '🚶 Обычный день', desc: 'Работа, прогулки', calories: 2400 },
  { key: 'light', label: '🏃 Лёгкая тренировка', desc: 'Пробежка, зал', calories: 2700 },
  { key: 'intense', label: '💪 Интенсивная', desc: 'Серьёзная нагрузка', calories: 3100 },
];

export default function SettingsScreen() {
  const [apiKey, setApiKey] = useState('');
  const [saved, setSaved] = useState(false);
  const [activity, setActivity] = useState('normal');

  useFocusEffect(
    useCallback(() => {
      getApiKey().then(key => { if (key) setApiKey(key); });
      getActivity().then(a => setActivity(a.level));
    }, [])
  );

  const handleSave = async () => {
    if (!apiKey.trim()) {
      Alert.alert('Ошибка', 'Введи API-ключ');
      return;
    }
    await saveApiKey(apiKey.trim());
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleActivity = async (level) => {
    const selected = ACTIVITY_LEVELS.find(a => a.key === level);
    setActivity(level);
    await saveActivity({ level, calories: selected.calories });
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Настройки</Text>

      <Text style={styles.sectionTitle}>API-ключ ProxyAPI</Text>
      <TextInput
        style={styles.input}
        value={apiKey}
        onChangeText={setApiKey}
        placeholder="sk-..."
        secureTextEntry
        autoCapitalize="none"
      />
      <TouchableOpacity style={styles.button} onPress={handleSave}>
        <Text style={styles.buttonText}>{saved ? '✅ Сохранено!' : 'Сохранить ключ'}</Text>
      </TouchableOpacity>

      <Text style={styles.sectionTitle}>Активность на сегодня</Text>
      <Text style={styles.sectionHint}>Влияет на норму калорий</Text>

      {ACTIVITY_LEVELS.map(level => (
        <TouchableOpacity
          key={level.key}
          style={[styles.activityCard, activity === level.key && styles.activityCardActive]}
          onPress={() => handleActivity(level.key)}
        >
          <View style={styles.activityLeft}>
            <Text style={styles.activityLabel}>{level.label}</Text>
            <Text style={styles.activityDesc}>{level.desc}</Text>
          </View>
          <Text style={[styles.activityCal, activity === level.key && styles.activityCalActive]}>
            {level.calories} ккал
          </Text>
        </TouchableOpacity>
      ))}

      <View style={styles.infoBox}>
        <Text style={styles.infoTitle}>Твои цели (базовые)</Text>
        <Text style={styles.infoText}>💪 Белок: 148-160г/день</Text>
        <Text style={styles.infoText}>🥑 Жиры: 60-70г/день</Text>
        <Text style={styles.infoText}>🍚 Углеводы: 200-230г/день</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  content: { padding: 24, paddingTop: 60, gap: 12 },
  title: { fontSize: 28, fontWeight: 'bold', color: '#1a1a1a', marginBottom: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '600', color: '#1a1a1a', marginTop: 8 },
  sectionHint: { fontSize: 13, color: '#888', marginTop: -8 },
  input: {
    borderWidth: 1, borderColor: '#ddd', borderRadius: 12,
    padding: 14, fontSize: 16, backgroundColor: '#fff',
  },
  button: {
    backgroundColor: '#4CAF50', borderRadius: 12,
    padding: 16, alignItems: 'center',
  },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  activityCard: {
    backgroundColor: '#fff', borderRadius: 12, padding: 16,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    borderWidth: 2, borderColor: 'transparent',
  },
  activityCardActive: { borderColor: '#4CAF50', backgroundColor: '#f0f9f0' },
  activityLeft: { gap: 2 },
  activityLabel: { fontSize: 15, fontWeight: '600', color: '#1a1a1a' },
  activityDesc: { fontSize: 12, color: '#888' },
  activityCal: { fontSize: 14, fontWeight: '700', color: '#aaa' },
  activityCalActive: { color: '#4CAF50' },
  infoBox: {
    backgroundColor: '#f0f9f0', borderRadius: 12,
    padding: 16, gap: 8, marginTop: 8,
  },
  infoTitle: { fontSize: 16, fontWeight: '600', color: '#1a1a1a', marginBottom: 4 },
  infoText: { fontSize: 14, color: '#444' },
});