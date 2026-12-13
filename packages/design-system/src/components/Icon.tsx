import React from 'react';
import { View, StyleSheet } from 'react-native';
import { COLORS } from '../theme';

interface IconProps {
  name: string;
  size?: number;
  color?: string;
}

const Icon: React.FC<IconProps> = ({ name, size = 24, color = COLORS.primary }) => {
  // In a real implementation, this would render an icon from a library
  // For demonstration, we'll use a placeholder view with the specified color
  return (
    <View
      style={[
        styles.iconContainer,
        {
          width: size,
          height: size,
          backgroundColor: color,
        },
      ]}
    >
      {/* Placeholder for actual icon component */}
    </View>
  );
};

const styles = StyleSheet.create({
  iconContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
  },
});

export default Icon;