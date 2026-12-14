import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS, SHADOWS, FONT_WEIGHT } from '../theme';

interface TooltipProps {
  children: React.ReactNode;
  content: string;
}

const Tooltip: React.FC<TooltipProps> = ({ children, content }) => {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <View style={styles.wrapper}>
      <TouchableOpacity
        onPress={() => setIsVisible(!isVisible)}
        style={styles.trigger}
      >
        {children}
      </TouchableOpacity>

      {isVisible && (
        // pointerEvents="none" keeps the bubble from swallowing the tap that
        // should toggle it closed again.
        <View style={styles.tooltipContainer} pointerEvents="none">
          <View style={[styles.tooltip, SHADOWS.medium]}>
            <Text style={styles.tooltipText}>{content}</Text>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    alignSelf: 'flex-start',
    zIndex: 1,
  },
  trigger: {
    padding: SPACING.xs,
  },
  tooltipContainer: {
    position: 'absolute',
    bottom: '100%',
    left: 0,
    minWidth: 160,
    marginBottom: SPACING.xs,
  },
  tooltip: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.default,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    padding: SPACING.md,
  },
  tooltipText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: FONT_WEIGHT.bold,
  },
});

export default Tooltip;
