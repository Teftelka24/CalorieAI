import {
  View, Text, TouchableOpacity, Image, StyleSheet,
  Alert, ActivityIndicator, ScrollView, TextInput, KeyboardAvoidingView, Platform
} from 'react-native';
import { useState, useEffect } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { analyzeFood, getFoodVariants, analyzeCustomFood } from '../utils/api';
import { getApiKey, saveMeal, addFavorite } from '../utils/storage';
import { COLORS, CONFIDENCE_CONFIG } from '../utils/constants';
import { recalcByPortion, variantToPortion } from '../utils/helpers';

export default function CameraScreen({ navigation }) {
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
  const [customVariant, setCustomVariant] = useState(false);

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
    setCustomVariant(false);
    setShowAmino(false);
  };

  const pickImage = async (fromCamera) => {
    const { status } = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (status !== 'granted') {
      Alert.alert('Нет доступа', 'Разреши доступ к камере/галерее');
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
    if (!apiKey) { Alert.alert('Нет ключа', 'Добавь API-ключ в Настройках'); return; }

    setLoading(true);
    try {
      const data = await analyzeFood(img.base64, apiKey);
      setResult(data);
      setOriginal(data);
      setEditedName(data.name);
      setEditedPortion(String(data.portion_g));
    } catch (e) {
      Alert.alert('Ошибка анализа', e.message);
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

  // Выбор готового варианта блюда (данные на 100г → пересчёт под порцию)
  const selectVariant = (variant) => {
    setSelectedVariant(variant.name);
    setCustomVariant(false);
    const updated = variantToPortion(variant, original.portion_g, original.confidence);
    setResult(updated);
    setEditedName(variant.name);
    setEditedPortion(String(original.portion_g));
  };

  // Изменение граммовки → пропорциональный пересчёт
  const handlePortionChange = (val) => {
    setEditedPortion(val);
    const newPortion = parseFloat(val);
    if (!newPortion || !original) return;
    setResult(recalcByPortion(original, newPortion));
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
    } catch (e) {
      Alert.alert('Ошибка пересчёта', e.message);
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
    Alert.alert('✅ Сохранено', `${finalResult.name} добавлен в историю`);
    resetState();
  };

  const handleAddFavorite = async () => {
    await addFavorite({
      ...result,
      name: editedName,
      portion_g: parseFloat(editedPortion) || result.portion_g,
    });
    Alert.alert('⭐ Добавлено', `${editedName} сохранён в Мои продукты`);
  };

  const confidence = result ? CONFIDENCE_CONFIG[result.confidence] || CONFIDENCE_CONFIG.medium : null;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Text style={styles.title}>Добавить еду</Text>

        {!image && (
          <>
            <View style={styles.buttons}>
              <TouchableOpacity style={styles.btn} onPress={() => pickImage(true)}>
                <Text style={styles.btnIcon}>📷</Text>
                <Text style={styles.btnText}>Камера</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.btn} onPress={() => pickImage(false)}>
                <Text style={styles.btnIcon}>🖼️</Text>
                <Text style={styles.btnText}>Галерея</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity style={styles.favoritesBtn} onPress={() => navigation.navigate('MyFoods')}>
              <Text style={styles.favoritesBtnText}>⭐ Мои продукты</Text>
            </TouchableOpacity>
          </>
        )}

        {image && (
          <View>
            <Image source={{ uri: image.uri }} style={styles.preview} />
            <TouchableOpacity style={styles.retakeBtn} onPress={resetState}>
              <Text style={styles.retakeText}>🔄 Переснять</Text>
            </TouchableOpacity>
          </View>
        )}

        {loading && (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.loadingText}>Анализирую блюдо...</Text>
          </View>
        )}

        {result && !loading && (
          <View style={styles.resultBox}>

            <View style={[styles.confidenceBadge, { backgroundColor: confidence.bg }]}>
              <Text style={[styles.confidenceText, { color: confidence.color }]}>
                {confidence.label}
              </Text>
            </View>

            <Text style={styles.fieldLabel}>Название блюда</Text>
            <TextInput
              style={[styles.nameInput, result.confidence === 'low' && styles.inputWarning]}
              value={editedName}
              onChangeText={setEditedName}
              placeholder="Название блюда"
            />

            {loadingVariants && (
              <View style={styles.variantsLoading}>
                <ActivityIndicator size="small" color={COLORS.primary} />
                <Text style={styles.variantsLoadingText}>Подбираю варианты...</Text>
              </View>
            )}

            {variants.length > 0 && !loadingVariants && (
              <View style={styles.variantsBox}>
                <Text style={styles.variantsTitle}>Уточни блюдо:</Text>
                <View style={styles.variantsRow}>
                  {variants.map((v, i) => (
                    <TouchableOpacity
                      key={i}
                      style={[styles.variantChip, selectedVariant === v.name && styles.variantChipActive]}
                      onPress={() => selectVariant(v)}
                    >
                      <Text style={[styles.variantChipText, selectedVariant === v.name && styles.variantChipTextActive]}>
                        {v.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                  <TouchableOpacity
                    style={[styles.variantChip, customVariant && styles.variantChipActive]}
                    onPress={() => { setCustomVariant(true); setSelectedVariant(null); }}
                  >
                    <Text style={[styles.variantChipText, customVariant && styles.variantChipTextActive]}>
                      ✏️ Свой вариант
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {customVariant && (
              <TouchableOpacity
                style={styles.recalcBtn}
                onPress={recalculateCustom}
                disabled={loadingCustom}
              >
                <Text style={styles.recalcBtnText}>
                  {loadingCustom ? '⏳ Считаю КБЖУ...' : '🔄 Пересчитать КБЖУ под новое название'}
                </Text>
              </TouchableOpacity>
            )}

            <Text style={styles.fieldLabel}>Граммовка</Text>
            <View style={styles.portionRow}>
              <TextInput
                style={styles.portionInput}
                value={editedPortion}
                onChangeText={handlePortionChange}
                keyboardType="numeric"
              />
              <Text style={styles.portionUnit}>г</Text>
            </View>
            <Text style={styles.portionHint}>Измени граммовку — калории пересчитаются автоматически</Text>

            <View style={styles.macros}>
              {[
                { label: 'ккал', value: result.calories, color: COLORS.primary },
                { label: 'белок', value: `${result.protein_g}г`, color: COLORS.protein },
                { label: 'жиры', value: `${result.fat_g}г`, color: COLORS.fat },
                { label: 'углеводы', value: `${result.carbs_g}г`, color: COLORS.carbs },
              ].map(({ label, value, color }) => (
                <View key={label} style={styles.macroItem}>
                  <Text style={[styles.macroValue, { color }]}>{value}</Text>
                  <Text style={styles.macroLabel}>{label}</Text>
                </View>
              ))}
            </View>

            <TouchableOpacity style={styles.aminoToggle} onPress={() => setShowAmino(v => !v)}>
              <Text style={styles.aminoToggleText}>
                {showAmino ? '▲ Скрыть аминокислоты' : '▼ Показать аминокислоты'}
              </Text>
            </TouchableOpacity>

            {showAmino && (
              <View style={styles.aminoBox}>
                {Object.entries(result.amino_acids || {}).map(([key, val]) => (
                  <View key={key} style={styles.aminoRow}>
                    <Text style={styles.aminoName}>{key}</Text>
                    <Text style={styles.aminoVal}>{val}г</Text>
                  </View>
                ))}
              </View>
            )}

            <TouchableOpacity style={styles.favoriteBtn} onPress={handleAddFavorite}>
              <Text style={styles.favoriteBtnText}>⭐ Сохранить в избранное</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
              <Text style={styles.saveBtnText}>💾 Сохранить в историю</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.white },
  content: { padding: 24, paddingTop: 60, gap: 16 },
  title: { fontSize: 28, fontWeight: 'bold', color: COLORS.text },
  buttons: { flexDirection: 'row', gap: 12 },
  btn: {
    flex: 1, backgroundColor: COLORS.primaryLight, borderRadius: 16,
    padding: 20, alignItems: 'center', borderWidth: 1, borderColor: COLORS.primary,
  },
  btnIcon: { fontSize: 32, marginBottom: 8 },
  btnText: { fontSize: 14, color: COLORS.primary, fontWeight: '600' },
  favoritesBtn: { alignItems: 'center', padding: 12 },
  favoritesBtnText: { color: COLORS.primary, fontSize: 14, fontWeight: '600' },
  preview: { width: '100%', height: 220, borderRadius: 16 },
  retakeBtn: { alignItems: 'center', padding: 10 },
  retakeText: { color: COLORS.textGray, fontSize: 14 },
  loadingBox: { alignItems: 'center', padding: 32, gap: 12 },
  loadingText: { color: COLORS.textGray, fontSize: 16 },
  resultBox: { gap: 12 },
  confidenceBadge: { borderRadius: 10, padding: 10, alignItems: 'center' },
  confidenceText: { fontSize: 13, fontWeight: '600' },
  fieldLabel: { fontSize: 13, color: COLORS.textGray },
  nameInput: {
    borderWidth: 1, borderColor: COLORS.border, borderRadius: 12,
    padding: 14, fontSize: 16, backgroundColor: '#f9f9f9',
  },
  inputWarning: { borderColor: COLORS.danger },
  variantsLoading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  variantsLoadingText: { color: COLORS.textGray, fontSize: 13 },
  variantsBox: { gap: 8 },
  variantsTitle: { fontSize: 13, color: COLORS.textGray },
  variantsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  variantChip: {
    paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20,
    backgroundColor: COLORS.bg, borderWidth: 1.5, borderColor: COLORS.borderLight,
  },
  variantChipActive: { backgroundColor: COLORS.primaryLight, borderColor: COLORS.primary },
  variantChipText: { fontSize: 13, color: '#666', fontWeight: '500' },
  variantChipTextActive: { color: COLORS.primary },
  recalcBtn: { backgroundColor: COLORS.protein, borderRadius: 12, padding: 12, alignItems: 'center' },
  recalcBtnText: { color: COLORS.white, fontSize: 14, fontWeight: '600' },
  portionRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  portionInput: {
    flex: 1, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12,
    padding: 14, fontSize: 18, fontWeight: '600', backgroundColor: '#f9f9f9',
  },
  portionUnit: { fontSize: 18, color: COLORS.textGray },
  portionHint: { fontSize: 12, color: COLORS.textLight },
  macros: {
    flexDirection: 'row', justifyContent: 'space-between',
    backgroundColor: '#f9f9f9', borderRadius: 12, padding: 16,
  },
  macroItem: { alignItems: 'center' },
  macroValue: { fontSize: 18, fontWeight: 'bold' },
  macroLabel: { fontSize: 11, color: COLORS.textGray, marginTop: 2 },
  aminoToggle: { alignItems: 'center', padding: 8 },
  aminoToggleText: { color: COLORS.primary, fontSize: 13, fontWeight: '500' },
  aminoBox: { backgroundColor: '#f9f9f9', borderRadius: 12, padding: 12, gap: 2 },
  aminoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  aminoName: { fontSize: 13, color: '#444', textTransform: 'capitalize' },
  aminoVal: { fontSize: 13, fontWeight: '500' },
  favoriteBtn: {
    backgroundColor: COLORS.white, borderRadius: 12, padding: 14, alignItems: 'center',
    borderWidth: 2, borderColor: COLORS.primary, marginTop: 8,
  },
  favoriteBtnText: { color: COLORS.primary, fontSize: 15, fontWeight: '600' },
  saveBtn: {
    backgroundColor: COLORS.primary, borderRadius: 12,
    padding: 16, alignItems: 'center',
  },
  saveBtnText: { color: COLORS.white, fontSize: 16, fontWeight: '600' },
});