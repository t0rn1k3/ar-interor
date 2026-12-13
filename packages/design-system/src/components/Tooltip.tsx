import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../theme';

interface TooltipProps {
  children: React.ReactNode;
  content: string;
}

const Tooltip: React.FC<TooltipProps> = ({ children, content }) => {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <View>
      <TouchableOpacity
        onPress={> setIsVisible(!isVisible)}
        style={styles.trigger}
      >
        {children}
      </TouchableOpacity>
      
      {isVisible && (
        <View style={styles.tooltipContainer}>
          <View
            style={[
              styles.tooltip,
              {
                shadowColor: COLORS.textPrimary,
                ...SHADOWS.medium,
              },
            ]}
          >
            <Text style={styles.tooltipText}>{content}>
            </Text>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  trigger: {
    padding: SPACING.xs,
  },
  tooltipContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tooltip: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.default,
    padding: SPACING.md,
    maxWidth: '80%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tooltipText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontFamily: 'SystemBold',
  },
});

export default Tooltip;