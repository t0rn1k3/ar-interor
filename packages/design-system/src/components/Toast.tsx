import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS, SHADOWS, FONT_WEIGHT } from '../theme';

interface ToastProps {
  message: string;
  duration?: number;
}

const Toast: React.FC<ToastProps> = ({ message, duration = 3000 }) => {
  const [isVisible, setIsVisible] = useState(true);

  // Show again (and restart the timer) whenever a new message arrives.
  useEffect(() => {
    setIsVisible(true);
    const timer = setTimeout(() => {
      setIsVisible(false);
    }, duration);

    return () => clearTimeout(timer);
  }, [message, duration]);

  if (!isVisible) return null;

  return (
    <View style={styles.toastContainer} pointerEvents="none">
      <View style={[styles.toast, SHADOWS.medium]}>
        <Text style={styles.toastText}>{message}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  toastContainer: {
    position: 'absolute',
    bottom: SPACING.lg,
    left: 0,
    right: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  toast: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.default,
    padding: SPACING.md,
    maxWidth: '80%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  toastText: {
    color: COLORS.surface,
    fontSize: 16,
    fontWeight: FONT_WEIGHT.bold,
  },
});

export default Toast;
