import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ScrollView } from 'react-native';
import { useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { getApiKey, saveApiKey, getActivity, saveActivity, getUserProfile } from '../utils/storage';
import { COLORS, ACTIVITY_LEVELS } from '../utils/constants';

export default function SettingsScreen() {
  const [apiKey, setApiKey] = useState('');
  const [saved, setSaved] = useState(false);
  const [activity, setActivity] = useState('normal');
  const [profile, setProfile] = useState(null);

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