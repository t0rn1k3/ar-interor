import React from 'react';
import { View, Slider, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS } from '../theme';

interface SliderProps {
  value: number;
  onValueChange: (value: number) => void;
  minimumValue?: number;
  maximumValue?: number;
  step?: number;
  thumbColor?: string;
  trackColor?: string;
}

const SliderComponent: React.FC<SliderProps> = ({
  value,
  onValueChange,
  minimumValue = 0,
  maximumValue = 1,
  step = 0.1,
  thumbColor = COLORS.primary,
  trackColor = COLORS.surfaceBorder,
}) => {
  return (
    <View style={styles.container}>
      <Slider
        value={value}
        onValueChange={onValueChange}
        minimumValue={minimumValue}
        maximumValue={maximumValue}
        step={step}
        thumbColor={thumbColor}
        trackColor={trackColor}
        style={styles.slider}
      >
      </Slider>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    marginTop: SPACING.md,
  },
  slider: {
    height: 4,
    borderRadius: RADIUS.default,
  },
});

export default SliderComponent;