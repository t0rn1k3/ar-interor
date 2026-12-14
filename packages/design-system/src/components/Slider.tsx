import React from 'react';
import { View, StyleSheet } from 'react-native';
// `Slider` was removed from react-native core; this is its maintained successor.
import RNSlider from '@react-native-community/slider';
import { COLORS, SPACING } from '../theme';

interface SliderProps {
  value: number;
  onValueChange: (value: number) => void;
  minimumValue?: number;
  maximumValue?: number;
  step?: number;
  thumbColor?: string;
  /** Color of the filled part of the track (left of the thumb). */
  activeTrackColor?: string;
  /** Color of the unfilled part of the track (right of the thumb). */
  trackColor?: string;
}

const Slider: React.FC<SliderProps> = ({
  value,
  onValueChange,
  minimumValue = 0,
  maximumValue = 1,
  step = 0.1,
  thumbColor = COLORS.primary,
  activeTrackColor = COLORS.primary,
  trackColor = COLORS.surfaceBorder,
}) => {
  return (
    <View style={styles.container}>
      <RNSlider
        value={value}
        onValueChange={onValueChange}
        minimumValue={minimumValue}
        maximumValue={maximumValue}
        step={step}
        thumbTintColor={thumbColor}
        minimumTrackTintColor={activeTrackColor}
        maximumTrackTintColor={trackColor}
        style={styles.slider}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    marginTop: SPACING.md,
  },
  slider: {
    width: '100%',
    height: 40,
  },
});

export default Slider;
