import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useState, useEffect } from 'react';
import { Ionicons } from '@expo/vector-icons';
import Sheet from './Sheet';
import { ONBOARDING_ACTIVITY } from '../utils/constants';
import { useTheme } from '../utils/theme';

// Bottom sheet завершения дня: шаг 1 — выбор активности (радио-карточки),
// шаг 2 — саммари дня с вердиктом по калориям и белку.
export default function FinishDaySheet({ visible, onClose, stats, goals, onConfirm }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const [step, setStep] = useState('activity');
  const [activity, setActivity] = useState(null);

  useEffect(() => {
    if (visible) { setStep('activity'); setActivity(null); }
  }, [visible]);

  const handleConfirm = async () => {
    if (!activity) return;
    await onConfirm(activity);
    setStep('summary');
  };

  const kcal = Math.round(stats.calories);
  const norm = goals.calories;
  const kcalPct = norm > 0 ? kcal / norm : 0;
  const kcalVerdict = kcalPct > 1.1
    ? { icon: 'alert-circle', color: colors.danger, text: `Перебор на ${kcal - norm} ккал` }
    : kcalPct < 0.9
      ? { icon: 'remove-circle-outline', color: colors.fat, text: `Недобор ${norm - kcal} ккал` }
      : { icon: 'checkmark-circle', color: colors.primary, text: 'Калории в норме' };

  const protein = Math.round(stats.protein_g);
  const proteinGoal = goals.protein_g;
  const proteinOk = proteinGoal > 0 && protein >= proteinGoal * 0.9;
  const proteinVerdict = proteinOk
    ? { icon: 'checkmark-circle', color: colors.primary, text: 'Белка достаточно' }
    : { icon: 'alert-circle', color: colors.fat, text: `Белка не хватило: ${protein} из ${proteinGoal} г` };

  return (
    <Sheet visible={visible} onClose={onClose}>
      {step === 'activity' ? (
        <>
          <Text style={styles.title}>Какая была активность сегодня?</Text>
          <View style={{ gap: 10, marginBottom: 18 }}>
            {ONBOARDING_ACTIVITY.map(a => {
              const selected = activity === a.key;
              return (
                <TouchableOpacity
                  key={a.key}
                  style={[styles.option, selected && styles.optionActive]}
                  onPress={() => setActivity(a.key)}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.optionLabel}>{a.label}</Text>
                    <Text style={styles.optionDesc}>{a.desc}</Text>
                  </View>
                  {selected && <Ionicons name="checkmark-circle" size={22} color={colors.primary} />}
                </TouchableOpacity>
              );
            })}
          </View>
          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: activity ? colors.primary : colors.textGray }]}
            onPress={handleConfirm}
          >
            <Text style={styles.primaryBtnText}>Готово</Text>
          </TouchableOpacity>
        </>
      ) : (
        <>
          <View style={styles.summaryHead}>
            <View style={styles.checkAvatar}>
              <Ionicons name="checkmark" size={30} color="#fff" />
            </View>
            <Text style={styles.summaryTitle}>День завершён</Text>
            <Text style={styles.summaryKcal}>
              {kcal} <Text style={styles.summaryKcalNorm}>из {norm} ккал</Text>
            </Text>
          </View>
          <View style={{ gap: 12, marginBottom: 20 }}>
            {[kcalVerdict, proteinVerdict].map((v, i) => (
              <View key={i} style={styles.verdictRow}>
                <Ionicons name={v.icon} size={20} color={v.color} />
                <Text style={[styles.verdictText, { color: colors.text }]}>{v.text}</Text>
              </View>
            ))}
          </View>
          <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: colors.primary }]} onPress={onClose}>
            <Text style={styles.primaryBtnText}>Готово</Text>
          </TouchableOpacity>
        </>
      )}
    </Sheet>
  );
}

const getStyles = (colors) => StyleSheet.create({
  title: { fontSize: 18, fontWeight: '700', color: colors.text, marginBottom: 16 },
  option: {
    flexDirection: 'row', alignItems: 'center', padding: 14, paddingHorizontal: 16,
    borderRadius: 16, borderWidth: 2, borderColor: 'transparent', backgroundColor: colors.inputBg,
  },
  optionActive: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  optionLabel: { fontSize: 15, fontWeight: '700', color: colors.text },
  optionDesc: { fontSize: 12.5, color: colors.textGray, marginTop: 2, lineHeight: 17 },
  primaryBtn: { borderRadius: 16, paddingVertical: 16, alignItems: 'center' },
  primaryBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  summaryHead: { alignItems: 'center', marginBottom: 20 },
  checkAvatar: {
    width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center', marginBottom: 14,
  },
  summaryTitle: { fontSize: 20, fontWeight: '800', color: colors.text, marginBottom: 6 },
  summaryKcal: { fontSize: 28, fontWeight: '800', color: colors.text },
  summaryKcalNorm: { fontSize: 14, fontWeight: '500', color: colors.textGray },
  verdictRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: colors.inputBg, borderRadius: 12, padding: 14,
  },
  verdictText: { fontSize: 14, fontWeight: '600', flex: 1 },
});
