import {
  View, Text, TouchableOpacity, Image, StyleSheet,
  ActivityIndicator, ScrollView, TextInput, KeyboardAvoidingView, Platform
} from 'react-native';
import { useState, useEffect } from 'react';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { analyzeFood, getFoodVariants, analyzeCustomFood } from '../utils/api';
import { getApiKey, saveMeal, addFavorite } from '../utils/storage';
import { recalcByPortion, variantToPortion } from '../utils/helpers';
import { AMINO_LABELS } from '../utils/constants';
import { useTheme, SHADOW } from '../utils/theme';
import { useToast } from '../utils/toast';

const CONFIDENCE = {
  high: { label: 'высокая', colorKey: 'primary' },
  medium: { label: 'средняя', colorKey: 'fat' },
  low: { label: 'низкая', colorKey: 'danger' },
};

export default function CameraScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const showToast = useToast();

  const [image, setImage] = useState(null);
  const [result, setResult] = useState(null);
  const [original, setOriginal] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingVariants, setLoadingVariants] = useState(false);
  const [loadingCustom, setLoadingCustom] = useState(false);
  const [variants, setVariants] = useState([]);
  const [variantsLoaded, setVariantsLoaded] = useState(false);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [showAmino, setShowAmino] = useState(false);
  const [editedName, setEditedName] = useState('');
  const [editedPortion, setEditedPortion] = useState('');
  const [customOpen, setCustomOpen] = useState(false);
  const [customText, setCustomText] = useState('');
  const [customApplied, setCustomApplied] = useState(false);

  // Запрос вариантов блюда после успешного анализа
  useEffect(() => {
    if (result && original && result.name && !variantsLoaded && !loadingVariants) {
      setVariantsLoaded(true);
      getApiKey().then(apiKey => {
        if (apiKey) fetchVariants(original.name, apiKey);
      });
    }
  }, [result]);

  const resetState = () => {
    setImage(null);
    setResult(null);
    setOriginal(null);
    setVariants([]);
    setVariantsLoaded(false);
    setSelectedVariant(null);
    setShowAmino(false);
    setCustomOpen(false);
    setCustomText('');
    setCustomApplied(false);
  };

  const pickImage = async (fromCamera) => {
    const { status } = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (status !== 'granted') {
      showToast('Разрешите доступ к камере/галерее');
      return;
    }

    const pickerResult = fromCamera
      ? await ImagePicker.launchCameraAsync({ base64: true, quality: 0.7 })
      : await ImagePicker.launchImageLibraryAsync({ base64: true, quality: 0.7 });

    if (!pickerResult.canceled) {
      const img = pickerResult.assets[0];
      resetState();
      setImage(img);
      analyze(img);
    }
  };

  const analyze = async (img) => {
    const apiKey = await getApiKey();
    if (!apiKey) { showToast('Добавьте API-ключ в Настройках'); setImage(null); return; }

    setLoading(true);
    try {
      const data = await analyzeFood(img.base64, apiKey);
      setResult(data);
      setOriginal(data);
      setEditedName(data.name);
      setEditedPortion(String(data.portion_g));
    } catch (e) {
      showToast(`Ошибка анализа: ${e.message}`);
      setImage(null);
    } finally {
      setLoading(false);
    }
  };

  const fetchVariants = async (foodName, apiKey) => {
    setLoadingVariants(true);
    try {
      const vars = await getFoodVariants(foodName, apiKey);
      setVariants(vars);
    } catch (e) {
      console.log('Ошибка вариантов:', e.message);
    } finally {
      setLoadingVariants(false);
    }
  };

  // Выбор чипа-предположения (данные на 100г → пересчёт под порцию)
  const selectVariant = (variant) => {
    setSelectedVariant(variant.name);
    setCustomOpen(false);
    setCustomApplied(false);
    const updated = variantToPortion(variant, original.portion_g, original.confidence);
    setResult(updated);
    setOriginal(updated);
    setEditedName(variant.name);
    setEditedPortion(String(original.portion_g));
  };

  const applyCustomName = () => {
    const t = customText.trim();
    setCustomOpen(false);
    if (t) {
      setEditedName(t);
      setSelectedVariant(null);
      setCustomApplied(true);
    }
  };

  // Изменение граммовки → пропорциональный пересчёт
  const handlePortionChange = (val) => {
    setEditedPortion(val);
    const newPortion = parseFloat(val);
    if (!newPortion || !original) return;
    setResult(recalcByPortion(original, newPortion));
  };

  const adjustPortion = (delta) => {
    const next = Math.max(0, Math.round((parseFloat(editedPortion) || 0) + delta));
    handlePortionChange(String(next));
  };

  // Пересчёт КБЖУ под своё название блюда (новый запрос к Claude)
  const recalculateCustom = async () => {
    const apiKey = await getApiKey();
    if (!apiKey || !editedName.trim()) return;

    setLoadingCustom(true);
    try {
      const data = await analyzeCustomFood(editedName, parseFloat(editedPortion) || 280, apiKey);
      setResult(data);
      setOriginal(data);
      setCustomApplied(false);
    } catch (e) {
      showToast(`Ошибка пересчёта: ${e.message}`);
    } finally {
      setLoadingCustom(false);
    }
  };

  const handleSave = async () => {
    const finalResult = {
      ...result,
      name: editedName,
      portion_g: parseFloat(editedPortion) || result.portion_g,
    };
    await saveMeal(finalResult);
    showToast('Сохранено в историю');
    resetState();
    navigation.navigate('Главная');
  };

  const handleAddFavorite = async () => {
    await addFavorite({
      ...result,
      name: editedName,
      portion_g: parseFloat(editedPortion) || result.portion_g,
    });
    showToast('Добавлено в «Мои продукты»');
  };

  const conf = result ? (CONFIDENCE[result.confidence] || CONFIDENCE.medium) : null;
  const confColor = conf ? colors[conf.colorKey] : colors.primary;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>

        {!image && (
          <>
            <Text style={styles.title}>Добавить еду</Text>
            <View style={styles.entryButtons}>
              <TouchableOpacity style={styles.entryBtn} onPress={() => pickImage(true)}>
                <Ionicons name="camera" size={32} color={colors.primary} />
                <Text style={styles.entryBtnText}>Камера</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.entryBtn} onPress={() => pickImage(false)}>
                <Ionicons name="images" size={32} color={colors.primary} />
                <Text style={styles.entryBtnText}>Галерея</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity style={styles.favLink} onPress={() => navigation.navigate('MyFoods')}>
              <Ionicons name="star" size={16} color={colors.primary} />
              <Text style={styles.favLinkText}>Мои продукты</Text>
            </TouchableOpacity>
          </>
        )}

        {image && loading && (
          <View>
            <View style={styles.analyzeWrap}>
              <Image source={{ uri: image.uri }} style={styles.analyzePhoto} />
              <View style={styles.analyzeDim}>
                <ActivityIndicator size="large" color="#fff" />
              </View>
            </View>
            <Text style={styles.analyzeText}>Анализируем блюдо...</Text>
          </View>
        )}

        {image && result && !loading && (
          <View style={{ gap: 14 }}>
            <Image source={{ uri: image.uri }} style={styles.resultPhoto} />

            <View style={styles.resultCard}>
              <View style={styles.confRow}>
                <View style={[styles.confDot, { backgroundColor: confColor }]} />
                <Text style={[styles.confText, { color: confColor }]}>Уверенность: {conf.label}</Text>
              </View>

              <TextInput
                style={styles.nameInput}
                value={editedName}
                onChangeText={(v) => { setEditedName(v); setSelectedVariant(null); }}
                placeholder="Название блюда"
                placeholderTextColor={colors.textLight}
              />

              {loadingVariants && (
                <View style={styles.variantsLoading}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={styles.variantsLoadingText}>Подбираем варианты...</Text>
                </View>
              )}

              {variants.length > 0 && !loadingVariants && (
                <View style={{ gap: 8 }}>
                  <Text style={styles.hintLabel}>Похоже на:</Text>
                  <View style={styles.chipsRow}>
                    {variants.map((v, i) => {
                      const active = selectedVariant === v.name;
                      return (
                        <TouchableOpacity
                          key={i}
                          style={[styles.chip, active && styles.chipActive]}
                          onPress={() => selectVariant(v)}
                        >
                          <Text style={[styles.chipText, active && styles.chipTextActive]}>{v.name}</Text>
                        </TouchableOpacity>
                      );
                    })}
                    {!customOpen ? (
                      <TouchableOpacity style={styles.chipDashed} onPress={() => { setCustomOpen(true); setCustomText(''); }}>
                        <Text style={styles.chipText}>Свой вариант</Text>
                      </TouchableOpacity>
                    ) : (
                      <View style={styles.customRow}>
                        <TextInput
                          style={styles.customInput}
                          value={customText}
                          onChangeText={setCustomText}
                          placeholder="Свой вариант названия"
                          placeholderTextColor={colors.textLight}
                          autoFocus
                        />
                        <TouchableOpacity style={styles.customOk} onPress={applyCustomName}>
                          <Text style={styles.customOkText}>OK</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                </View>
              )}

              {customApplied && (
                <TouchableOpacity style={styles.recalcBtn} onPress={recalculateCustom} disabled={loadingCustom}>
                  <Text style={styles.recalcBtnText}>
                    {loadingCustom ? 'Считаем КБЖУ...' : 'Пересчитать КБЖУ под новое название'}
                  </Text>
                </TouchableOpacity>
              )}

              <View style={styles.gramsRow}>
                <Text style={styles.gramsLabel}>Граммовка</Text>
                <View style={styles.stepper}>
                  <TouchableOpacity style={styles.stepBtn} onPress={() => adjustPortion(-10)}>
                    <Text style={styles.stepBtnText}>−</Text>
                  </TouchableOpacity>
                  <TextInput
                    style={styles.gramsInput}
                    value={editedPortion}
                    onChangeText={handlePortionChange}
                    keyboardType="numeric"
                  />
                  <Text style={styles.gramsUnit}>г</Text>
                  <TouchableOpacity style={styles.stepBtn} onPress={() => adjustPortion(10)}>
                    <Text style={styles.stepBtnText}>+</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.macroGrid}>
                {[
                  { label: 'ккал', value: result.calories, color: colors.primary },
                  { label: 'белки', value: `${result.protein_g} г`, color: colors.protein },
                  { label: 'жиры', value: `${result.fat_g} г`, color: colors.fat },
                  { label: 'углеводы', value: `${result.carbs_g} г`, color: colors.carbs },
                ].map(({ label, value, color }) => (
                  <View key={label} style={styles.macroCell}>
                    <Text style={[styles.macroCellValue, { color }]}>{value}</Text>
                    <Text style={styles.macroCellLabel}>{label}</Text>
                  </View>
                ))}
              </View>

              <TouchableOpacity style={styles.aminoToggle} onPress={() => setShowAmino(v => !v)}>
                <Text style={styles.aminoToggleText}>Аминокислоты</Text>
                <Ionicons name={showAmino ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textGray} />
              </TouchableOpacity>

              {showAmino && (
                <View style={styles.aminoBox}>
                  {Object.entries(result.amino_acids || {}).map(([key, val]) => (
                    <View key={key} style={styles.aminoRow}>
                      <Text style={styles.aminoName}>{AMINO_LABELS[key] || key}</Text>
                      <Text style={styles.aminoVal}>{val} г</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>

            <View style={styles.actionRow}>
              <TouchableOpacity style={styles.favBtn} onPress={handleAddFavorite}>
                <Ionicons name="star-outline" size={16} color={colors.primary} />
                <Text style={styles.favBtnText}>В избранное</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                <Text style={styles.saveBtnText}>Сохранить</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={styles.retakeBtn} onPress={resetState}>
              <Text style={styles.retakeText}>Переснять фото</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const getStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingTop: 60, paddingBottom: 32 },
  title: { fontSize: 22, fontWeight: '800', color: colors.text, marginBottom: 18 },
  entryButtons: { flexDirection: 'row', gap: 12 },
  entryBtn: {
    flex: 1, backgroundColor: colors.card, borderRadius: 20, padding: 30,
    alignItems: 'center', gap: 10, ...SHADOW,
  },
  entryBtnText: { fontSize: 14, color: colors.primary, fontWeight: '700' },
  favLink: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, padding: 16 },
  favLinkText: { color: colors.primary, fontSize: 14, fontWeight: '600' },
  analyzeWrap: { borderRadius: 20, overflow: 'hidden' },
  analyzePhoto: { width: '100%', height: 260 },
  analyzeDim: {
    ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center', justifyContent: 'center',
  },
  analyzeText: { textAlign: 'center', marginTop: 14, fontSize: 15, color: colors.textGray, fontWeight: '600' },
  resultPhoto: { width: '100%', height: 150, borderRadius: 16 },
  resultCard: { backgroundColor: colors.card, borderRadius: 20, padding: 18, gap: 14, ...SHADOW },
  confRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  confDot: { width: 8, height: 8, borderRadius: 4 },
  confText: { fontSize: 13, fontWeight: '700' },
  nameInput: {
    fontSize: 18, fontWeight: '700', color: colors.text, paddingVertical: 8,
    borderBottomWidth: 1.5, borderBottomColor: colors.divider,
  },
  variantsLoading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  variantsLoadingText: { color: colors.textGray, fontSize: 13 },
  hintLabel: { fontSize: 13, color: colors.textGray },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20,
    backgroundColor: colors.chip,
  },
  chipActive: { backgroundColor: colors.primary },
  chipText: { fontSize: 13, color: colors.chipText, fontWeight: '500' },
  chipTextActive: { color: '#fff', fontWeight: '600' },
  chipDashed: {
    paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20,
    borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.textGray,
  },
  customRow: { flexDirection: 'row', alignItems: 'center', gap: 8, width: '100%' },
  customInput: {
    flex: 1, fontSize: 13.5, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 12,
    borderWidth: 1.5, borderColor: colors.primary, backgroundColor: colors.inputBg, color: colors.text,
  },
  customOk: { backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 16 },
  customOkText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  recalcBtn: { backgroundColor: colors.protein, borderRadius: 12, padding: 12, alignItems: 'center' },
  recalcBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  gramsRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: colors.inputBg, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 14,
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
  macroGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  macroCell: {
    width: '48%', flexGrow: 1, backgroundColor: colors.inputBg, borderRadius: 14,
    padding: 14, alignItems: 'center', gap: 2,
  },
  macroCellValue: { fontSize: 20, fontWeight: '800' },
  macroCellLabel: { fontSize: 12, color: colors.textGray },
  aminoToggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 2 },
  aminoToggleText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  aminoBox: { backgroundColor: colors.inputBg, borderRadius: 12, padding: 14, gap: 8 },
  aminoRow: { flexDirection: 'row', justifyContent: 'space-between' },
  aminoName: { fontSize: 13, color: colors.text },
  aminoVal: { fontSize: 13, fontWeight: '600', color: colors.textGray },
  actionRow: { flexDirection: 'row', gap: 10 },
  favBtn: {
    flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6,
    borderWidth: 2, borderColor: colors.primary, borderRadius: 16, paddingVertical: 15,
  },
  favBtnText: { color: colors.primary, fontSize: 14, fontWeight: '700' },
  saveBtn: {
    flex: 1.4, backgroundColor: colors.primary, borderRadius: 16,
    paddingVertical: 16, alignItems: 'center',
  },
  saveBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  retakeBtn: { alignItems: 'center', padding: 8 },
  retakeText: { color: colors.textGray, fontSize: 14, textDecorationLine: 'underline' },
});
