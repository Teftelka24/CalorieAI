import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ScrollView, Share } from 'react-native';
import { useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  getApiKey, saveApiKey, getActivity, saveActivity, getUserProfile,
  addWeightEntry, exportAllData, importAllData,
} from '../utils/storage';
import { COLORS, ACTIVITY_LEVELS } from '../utils/constants';

export default function SettingsScreen() {
  const [apiKey, setApiKey] = useState('');
  const [saved, setSaved] = useState(false);
  const [activity, setActivity] = useState('normal');
  const [profile, setProfile] = useState(null);
  const [newWeight, setNewWeight] = useState('');
  const [importText, setImportText] = useState('');

  useFocusEffect(
    useCallback(() => {
      getApiKey().then(key => { if (key) setApiKey(key); });
      getActivity().then(a => setActivity(a.level));
      getUserProfile().then(p => setProfile(p));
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

  const handleAddWeight = async () => {
    const w = parseFloat(newWeight);
    if (!w || w <= 0) { Alert.alert('Ошибка', 'Введи корректный вес'); return; }
    await addWeightEntry(w);
    setNewWeight('');
    getUserProfile().then(setProfile);
    Alert.alert('✅ Сохранено', `Вес ${w}кг записан`);
  };

  const handleExport = async () => {
    const json = await exportAllData();
    await Share.share({ message: json });
  };

  const handleImport = async () => {
    if (!importText.trim()) return;
    try {
      await importAllData(importText.trim());
      setImportText('');
      Alert.alert('✅ Восстановлено', 'Данные импортированы. Перезапусти приложение, чтобы всё обновилось.');
    } catch (e) {
      Alert.alert('Ошибка', 'Не удалось разобрать данные — проверь, что текст скопирован целиком');
    }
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

      {profile && (
        <View style={styles.infoBox}>
          <Text style={styles.infoTitle}>Твои цели, {profile.name}</Text>
          <Text style={styles.infoText}>🔥 Калории: {profile.goals.calories} ккал/день</Text>
          <Text style={styles.infoText}>💪 Белок: {profile.goals.protein_g}г/день</Text>
          <Text style={styles.infoText}>🥑 Жиры: {profile.goals.fat_g}г/день</Text>
          <Text style={styles.infoText}>🍚 Углеводы: {profile.goals.carbs_g}г/день</Text>
          <Text style={styles.infoText}>⚖️ Вес: {profile.weight}кг · Рост: {profile.height}см · {profile.age} лет</Text>
        </View>
      )}

      <Text style={styles.sectionTitle}>Вес</Text>
      <Text style={styles.sectionHint}>Обновляй раз в несколько дней для графика прогресса</Text>
      <View style={styles.weightRow}>
        <TextInput
          style={[styles.input, styles.weightInput]}
          value={newWeight}
          onChangeText={setNewWeight}
          placeholder="кг"
          keyboardType="numeric"
        />
        <TouchableOpacity style={styles.weightBtn} onPress={handleAddWeight}>
          <Text style={styles.buttonText}>Записать</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>Резервная копия</Text>
      <Text style={styles.sectionHint}>API-ключ не входит в копию — вводи его заново вручную</Text>
      <TouchableOpacity style={styles.button} onPress={handleExport}>
        <Text style={styles.buttonText}>📤 Экспортировать данные</Text>
      </TouchableOpacity>
      <TextInput
        style={[styles.input, styles.importInput]}
        value={importText}
        onChangeText={setImportText}
        placeholder="Вставь сюда текст экспортированной копии"
        multiline
      />
      <TouchableOpacity style={styles.button} onPress={handleImport}>
        <Text style={styles.buttonText}>📥 Импортировать данные</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 24, paddingTop: 60, gap: 12 },
  title: { fontSize: 28, fontWeight: 'bold', color: COLORS.text, marginBottom: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '600', color: COLORS.text, marginTop: 8 },
  sectionHint: { fontSize: 13, color: COLORS.textGray, marginTop: -8 },
  input: {
    borderWidth: 1, borderColor: COLORS.border, borderRadius: 12,
    padding: 14, fontSize: 16, backgroundColor: COLORS.white,
  },
  button: { backgroundColor: COLORS.primary, borderRadius: 12, padding: 16, alignItems: 'center' },
  buttonText: { color: COLORS.white, fontSize: 16, fontWeight: '600' },
  weightRow: { flexDirection: 'row', gap: 10 },
  weightInput: { flex: 1 },
  weightBtn: {
    backgroundColor: COLORS.primary, borderRadius: 12,
    paddingHorizontal: 20, justifyContent: 'center', alignItems: 'center',
  },
  importInput: { height: 90, textAlignVertical: 'top' },
  activityCard: {
    backgroundColor: COLORS.white, borderRadius: 12, padding: 16,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    borderWidth: 2, borderColor: 'transparent',
  },
  activityCardActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  activityLeft: { gap: 2 },
  activityLabel: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  activityDesc: { fontSize: 12, color: COLORS.textGray },
  activityCal: { fontSize: 14, fontWeight: '700', color: COLORS.textLight },
  activityCalActive: { color: COLORS.primary },
  infoBox: { backgroundColor: COLORS.primaryLight, borderRadius: 12, padding: 16, gap: 8, marginTop: 8 },
  infoTitle: { fontSize: 16, fontWeight: '600', color: COLORS.text, marginBottom: 4 },
  infoText: { fontSize: 14, color: '#444' },
});