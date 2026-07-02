import { View, StyleSheet } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '../utils/theme';

// Кольцо прогресса с Главной (вариант A хендоффа): 196×196, радиус 86, обводка 14.
export default function ProgressRing({ size = 196, radius = 86, strokeWidth = 14, progress, color, children }) {
  const { colors } = useTheme();
  const c = size / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(progress, 1));

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle cx={c} cy={c} r={radius} fill="none" stroke={colors.track} strokeWidth={strokeWidth} />
        <Circle
          cx={c} cy={c} r={radius} fill="none"
          stroke={color} strokeWidth={strokeWidth} strokeLinecap="round"
          strokeDasharray={`${circumference * clamped} ${circumference}`}
          rotation={-90} origin={`${c}, ${c}`}
        />
      </Svg>
      <View style={styles.center}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
});
