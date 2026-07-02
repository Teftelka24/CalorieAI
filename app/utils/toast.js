import { createContext, useContext, useState, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { useTheme } from './theme';

const ToastContext = createContext({ showToast: () => {} });

export function ToastProvider({ children }) {
  const [message, setMessage] = useState(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const hideTimer = useRef(null);

  const showToast = (text) => {
    clearTimeout(hideTimer.current);
    setMessage(text);
    opacity.setValue(0);
    Animated.timing(opacity, { toValue: 1, duration: 150, useNativeDriver: true }).start();
    hideTimer.current = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => setMessage(null));
    }, 2400);
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {message && <ToastView message={message} opacity={opacity} />}
    </ToastContext.Provider>
  );
}

function ToastView({ message, opacity }) {
  const { colors } = useTheme();
  return (
    <Animated.View pointerEvents="none" style={[styles.wrap, { opacity }]}>
      <View style={[styles.bubble, { backgroundColor: colors.toastBg }]}>
        <Text style={[styles.text, { color: colors.toastText }]}>{message}</Text>
      </View>
    </Animated.View>
  );
}

export function useToast() {
  return useContext(ToastContext).showToast;
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute', left: 24, right: 24, bottom: 90,
    alignItems: 'center', zIndex: 999,
  },
  bubble: { borderRadius: 14, paddingVertical: 12, paddingHorizontal: 18, maxWidth: '100%' },
  text: { fontSize: 14, fontWeight: '600', textAlign: 'center' },
});
