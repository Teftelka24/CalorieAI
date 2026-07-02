import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Share } from 'react-native';
import { useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import {
  getApiKey, saveApiKey, getActivity, getUserProfile,
  addWeightEntry, exportAllData, importAllData,
} from '../utils/storage';
import { ONBOARDING_ACTIVITY } from '../utils/constants';
import { useTheme, SHADOW } from '../utils/theme';
import { useToast } from '../utils/toast';

const THEME_OPTIONS = [
  { key: 'system', label: 'Система', icon: 'phone-portrait-outline' },
  { key: 'light', label: 'Светлая', icon: 'sunny-outline' },
  { key: 'dark', label: 'Тёмная', icon: 'moon-outline' },
];

export default function SettingsScreen() {
  const { colors, themeMode, setThemeMode } = useTheme();
  const styles = getStyles(colors);
  const showToast = useToast();

  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [activity, setActivity] = useState(null);
  const [profile, setProfile] = useState(null);
  const [newWeight, setNewWeight] = useState('');
  const [importText, setImportText] = useState('');

  useFocusEffect(
    useCallback(() => {
      getApiKey().then(key => { if (key) setApiKey(key); });
      getActivity().then(a => setActivity(a));
      getUserProfile().then(p => setProfile(p));
    }, [])
  );

  const handleSaveKey = async () => {
    if (!apiKey.trim()) { showToast('Введите API-ключ'); return; }
    await saveApiKey(apiKey.trim());
    showToast('Ключ сохранён');
  };

  const handleAddWeight = async () => {
    const w = parseFloat(newWeight);
    if (!w || w <= 0 || w > 400) { showToast('Введите корректный вес'); return; }
    await addWeightEntry(w);
    setNewWeight('');
    getUserProfile().then(setProfile);
    showToast('Вес сохранён');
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
      showToast('Данные импортированы. Перезапустите приложение');
    } catch (e) {
      showToast('Ошибка: некорректный формат данных');
    }
  };

  const activityInfo = activity ? ONBOARDING_ACTIVITY.find(a => a.key === activity.level) : null;
  const goals = profile?.goals;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Настройки</Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Тема оформления</Text>
        <View style={styles.themeRow}>
          {THEME_OPTIONS.map(opt => {
            const active = themeMode === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                style={[styles.themeOption, active && styles.themeOptionActive]}
                onPress={() => setThemeMode(opt.key)}
              >
                <Ionicons name={opt.icon} size={18} color={active ? '#fff' : colors.textGray} />
                <Text style={[styles.themeOptionText, active && styles.themeOptionTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {goals && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Ваши цели{profile.name ? `, ${profile.name}` : ''}</Text>
          <View style={styles.goalsGrid}>
            <View style={styles.goalCell}>
              <Text style={[styles.goalValue, { color: colors.primary }]}>{goals.calories}</Text>
              <Text style={styles.goalLabel}>ккал</Text>
            </View>
            <View style={styles.goalCell}>
              <Text style={[styles.goalValue, { color: colors.protein }]}>{goals.protein_g}г</Text>
              <Text style={styles.goalLabel}>белки</Text>
            </View>
            <View style={styles.goalCell}>
              <Text style={[styles.goalValue, { color: colors.fat }]}>{goals.fat_g}г</Text>
              <Text style={styles.goalLabel}>жиры</Text>
            </View>
            <View style={styles.goalCell}>
              <Text style={[styles.goalValue, { color: colors.carbs }]}>{goals.carbs_g}г</Text>
              <Text style={styles.goalLabel}>углеводы</Text>
            </View>
          </View>
          {goals.bmr && goals.tdee ? (
            <Text style={styles.goalsMeta}>BMR: {goals.bmr} ккал · Расход: {goals.tdee} ккал</Text>
          ) : null}
        </View>
      )}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Активность на сегодня</Text>
        <Text style={styles.activityLabel}>
          {activityInfo ? activityInfo.label : 'Не указана — заполнится после завершения дня'}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Вес</Text>
        <Text style={styles.cardHint}>Обновляйте раз в несколько дней для графика прогресса</Text>
        <View style={styles.inlineRow}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            value={newWeight}
            onChangeText={setNewWeight}
            placeholder="Новый вес, кг"
            placeholderTextColor={colors.textLight}
            keyboardType="numeric"
          />
          <TouchableOpacity style={styles.inlineBtn} onPress={handleAddWeight}>
            <Text style={styles.btnText}>Сохранить</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>API-ключ Claude</Text>
        <View style={styles.inlineRow}>
          <View style={[styles.input, styles.keyRow, { flex: 1 }]}>
            <TextInput
              style={styles.keyInput}
              value={apiKey}
              onChangeText={setApiKey}
              placeholder="sk-..."
              placeholderTextColor={colors.textLight}
              secureTextEntry={!showKey}
              autoCapitalize="none"
            />
            <TouchableOpacity onPress={() => setShowKey(v => !v)}>
              <Ionicons name={showKey ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.textGray} />
            </TouchableOpacity>
          </View>
          <TouchableOpacity style={styles.inlineBtn} onPress={handleSaveKey}>
            <Text style={styles.btnText}>Сохранить</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Данные</Text>
        <Text style={styles.cardHint}>API-ключ не входит в резервную копию</Text>
        <TouchableOpacity style={styles.wideBtn} onPress={handleExport}>
          <Ionicons name="share-outline" size={17} color="#fff" />
          <Text style={styles.btnText}>Экспортировать данные</Text>
        </TouchableOpacity>
        <TextInput
          style={[styles.input, styles.importInput]}
          value={importText}
          onChangeText={setImportText}
          placeholder="Вставьте сюда экспортированные данные..."
          placeholderTextColor={colors.textLight}
          multiline
        />
        <TouchableOpacity style={styles.wideBtn} onPress={handleImport}>
          <Ionicons name="download-outline" size={17} color="#fff" />
          <Text style={styles.btnText}>Импортировать данные</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const getStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingTop: 60, paddingBottom: 32, gap: 14 },
  title: { fontSize: 22, fontWeight: '800', color: colors.text },
  card: { backgroundColor: colors.card, borderRadius: 20, padding: 18, gap: 12, ...SHADOW },
  cardTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  cardHint: { fontSize: 12.5, color: colors.textGray, marginTop: -6 },
  themeRow: { flexDirection: 'row', gap: 8 },
  themeOption: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: colors.inputBg, borderRadius: 12, paddingVertical: 11,
  },
  themeOptionActive: { backgroundColor: colors.primary },
  themeOptionText: { fontSize: 12.5, color: colors.textGray, fontWeight: '600' },
  themeOptionTextActive: { color: '#fff' },
  goalsGrid: { flexDirection: 'row', justifyContent: 'space-between' },
  goalCell: { alignItems: 'center', gap: 2 },
  goalValue: { fontSize: 18, fontWeight: '800' },
  goalLabel: { fontSize: 11.5, color: colors.textGray },
  goalsMeta: { fontSize: 12.5, color: colors.textGray },
  activityLabel: { fontSize: 13.5, color: colors.text },
  inlineRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  input: {
    backgroundColor: colors.inputBg, borderRadius: 12, padding: 12, paddingHorizontal: 14,
    fontSize: 14, color: colors.text,
  },
  keyRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 0 },
  keyInput: { flex: 1, fontSize: 14, color: colors.text, paddingVertical: 12 },
  inlineBtn: {
    backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16,
  },
  wideBtn: {
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8,
    backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 13,
  },
  btnText: { color: '#fff', fontSize: 13.5, fontWeight: '700' },
  importInput: { height: 90, textAlignVertical: 'top' },
});
