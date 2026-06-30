import {
  View, Text, TouchableOpacity, Image, StyleSheet,
  Alert, ActivityIndicator, ScrollView, TextInput, KeyboardAvoidingView, Platform
} from 'react-native';
import { useState, useEffect } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { analyzeFood, getFoodVariants, analyzeCustomFood } from '../utils/api';
import { getApiKey, saveMeal } from '../utils/storage';

const CONFIDENCE_CONFIG = {
  high: { label: '✅ Высокая уверенность', color: '#4CAF50', bg: '#f0f9f0' },
  medium: { label: '⚠️ Средняя уверенность', color: '#FF9800', bg: '#fff8f0' },
  low: { label: '❌ Низкая уверенность', color: '#f44336', bg: '#fff0f0' },
};

export default function CameraScreen() {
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

  useEffect(() => {
    if (result && original && result.name && !variantsLoaded && !loadingVariants) {
      setVariantsLoaded(true);
      getApiKey().then(apiKey => {
        if (apiKey) fetchVariants(original.name, apiKey);
      });
    }
  }, [result]);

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
      setImage(img);
      setResult(null);
      setOriginal(null);
      setVariants([]);
      setVariantsLoaded(false);
      setSelectedVariant(null);
      setCustomVariant(false);
      setShowAmino(false);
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

  const selectVariant = (variant) => {
    setSelectedVariant(variant.name);
    setCustomVariant(false);
    const ratio = original.portion_g / 100;
    const updated = {
      ...result,
      name: variant.name,
      portion_g: original.portion_g,
      calories: Math.round(variant.calories * ratio),
      protein_g: Math.round(variant.protein_g * ratio * 10) / 10,
      fat_g: Math.round(variant.fat_g * ratio * 10) / 10,
      carbs_g: Math.round(variant.carbs_g * ratio * 10) / 10,
      amino_acids: Object.fromEntries(
        Object.entries(variant.amino_acids || {}).map(([k, v]) => [k, Math.round(v * ratio * 10) / 10])
      ),
      confidence: original.confidence,
    };
    setResult(updated);
    setEditedName(variant.name);
    setEditedPortion(String(original.portion_g));
  };

  const handlePortionChange = (val) => {
    setEditedPortion(val);
    const newPortion = parseFloat(val);
    if (!newPortion || !original) return;
    const ratio = newPortion / original.portion_g;
    setResult(prev => ({
      ...prev,
      portion_g: newPortion,
      calories: Math.round(original.calories * ratio),
      protein_g: Math.round(original.protein_g * ratio * 10) / 10,
      fat_g: Math.round(original.fat_g * ratio * 10) / 10,
      carbs_g: Math.round(original.carbs_g * ratio * 10) / 10,
      amino_acids: Object.fromEntries(
        Object.entries(original.amino_acids || {}).map(([k, v]) => [k, Math.round(v * ratio * 10) / 10])
      ),
    }));
  };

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
    setImage(null);
    setResult(null);
    setVariants([]);
    setVariantsLoaded(false);
    setOriginal(null);
    setCustomVariant(false);
  };

  const confidence = result ? CONFIDENCE_CONFIG[result.confidence] || CONFIDENCE_CONFIG.medium : null;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Text style={styles.title}>Добавить еду</Text>

        {!image && (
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
        )}

        {image && (
          <View>
            <Image source={{ uri: image.uri }} style={styles.preview} />
            <TouchableOpacity style={styles.retakeBtn} onPress={() => {
              setImage(null); setResult(null); setVariants([]); setVariantsLoaded(false); setOriginal(null);
            }}>
              <Text style={styles.retakeText}>🔄 Переснять</Text>
            </TouchableOpacity>
          </View>
        )}

        {loading && (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color="#4CAF50" />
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
                <ActivityIndicator size="small" color="#4CAF50" />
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
                { label: 'ккал', value: result.calories, color: '#4CAF50' },
                { label: 'белок', value: `${result.protein_g}г`, color: '#2196F3' },
                { label: 'жиры', value: `${result.fat_g}г`, color: '#FF9800' },
                { label: 'углеводы', value: `${result.carbs_g}г`, color: '#9C27B0' },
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
  container: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 24, paddingTop: 60, gap: 16 },
  title: { fontSize: 28, fontWeight: 'bold', color: '#1a1a1a' },
  buttons: { flexDirection: 'row', gap: 12 },
  btn: {
    flex: 1, backgroundColor: '#f0f9f0', borderRadius: 16,
    padding: 20, alignItems: 'center', borderWidth: 1, borderColor: '#4CAF50',
  },
  btnIcon: { fontSize: 32, marginBottom: 8 },
  btnText: { fontSize: 14, color: '#4CAF50', fontWeight: '600' },
  preview: { width: '100%', height: 220, borderRadius: 16 },
  retakeBtn: { alignItems: 'center', padding: 10 },
  retakeText: { color: '#888', fontSize: 14 },
  loadingBox: { alignItems: 'center', padding: 32, gap: 12 },
  loadingText: { color: '#888', fontSize: 16 },
  resultBox: { gap: 12 },
  confidenceBadge: { borderRadius: 10, padding: 10, alignItems: 'center' },
  confidenceText: { fontSize: 13, fontWeight: '600' },
  fieldLabel: { fontSize: 13, color: '#888' },
  nameInput: {
    borderWidth: 1, borderColor: '#ddd', borderRadius: 12,
    padding: 14, fontSize: 16, backgroundColor: '#f9f9f9',
  },
  inputWarning: { borderColor: '#f44336' },
  variantsLoading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  variantsLoadingText: { color: '#888', fontSize: 13 },
  variantsBox: { gap: 8 },
  variantsTitle: { fontSize: 13, color: '#888' },
  variantsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  variantChip: {
    paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20,
    backgroundColor: '#f5f5f5', borderWidth: 1.5, borderColor: '#eee',
  },
  variantChipActive: { backgroundColor: '#f0f9f0', borderColor: '#4CAF50' },
  variantChipText: { fontSize: 13, color: '#666', fontWeight: '500' },
  variantChipTextActive: { color: '#4CAF50' },
  recalcBtn: {
    backgroundColor: '#2196F3', borderRadius: 12,
    padding: 12, alignItems: 'center',
  },
  recalcBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  portionRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  portionInput: {
    flex: 1, borderWidth: 1, borderColor: '#ddd', borderRadius: 12,
    padding: 14, fontSize: 18, fontWeight: '600', backgroundColor: '#f9f9f9',
  },
  portionUnit: { fontSize: 18, color: '#888' },
  portionHint: { fontSize: 12, color: '#aaa' },
  macros: {
    flexDirection: 'row', justifyContent: 'space-between',
    backgroundColor: '#f9f9f9', borderRadius: 12, padding: 16,
  },
  macroItem: { alignItems: 'center' },
  macroValue: { fontSize: 18, fontWeight: 'bold' },
  macroLabel: { fontSize: 11, color: '#888', marginTop: 2 },
  aminoToggle: { alignItems: 'center', padding: 8 },
  aminoToggleText: { color: '#4CAF50', fontSize: 13, fontWeight: '500' },
  aminoBox: { backgroundColor: '#f9f9f9', borderRadius: 12, padding: 12, gap: 2 },
  aminoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  aminoName: { fontSize: 13, color: '#444', textTransform: 'capitalize' },
  aminoVal: { fontSize: 13, fontWeight: '500' },
  saveBtn: {
    backgroundColor: '#4CAF50', borderRadius: 12,
    padding: 16, alignItems: 'center', marginTop: 8,
  },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});