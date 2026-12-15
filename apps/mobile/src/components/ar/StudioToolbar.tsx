import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { theme } from '../../theme/theme';

export type StudioMode = 'furniture' | 'surfaces' | 'measure';

type StudioToolbarProps = {
  mode: StudioMode;
  onChangeMode: (mode: StudioMode) => void;
  onOpenAIRedesign: () => void;
};

const StudioToolbar = ({ mode, onChangeMode, onOpenAIRedesign }: StudioToolbarProps) => {
  return (
    <View style={styles.bar}>
      <ToolButton
        label="Furniture"
        selected={mode === 'furniture'}
        accessibilityLabel="Place 3D furniture"
        onPress={() => onChangeMode('furniture')}
      />
      <ToolButton
        label="Surfaces"
        selected={mode === 'surfaces'}
        accessibilityLabel="Apply wallpaper and flooring"
        onPress={() => onChangeMode('surfaces')}
      />
      <ToolButton
        label="Measure"
        selected={mode === 'measure'}
        accessibilityLabel="Measure the room from a video"
        onPress={() => onChangeMode('measure')}
      />
      <ToolButton
        label="AI Redesign"
        selected={false}
        accessibilityLabel="Open AI redesign"
        onPress={onOpenAIRedesign}
      />
    </View>
  );
};

type ToolButtonProps = {
  label: string;
  selected: boolean;
  accessibilityLabel: string;
  onPress: () => void;
};

const ToolButton = ({ label, selected, accessibilityLabel, onPress }: ToolButtonProps) => {
  return (
    <TouchableOpacity
      style={[styles.button, selected && styles.buttonSelected]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel}
    >
      <Text style={[styles.label, selected && styles.labelSelected]}>{label}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  bar: {
    backgroundColor: 'rgba(248, 247, 244, 0.9)',
    borderColor: 'rgba(255, 255, 255, 0.8)',
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    padding: 6,
  },
  button: {
    alignItems: 'center',
    borderRadius: 12,
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 6,
    paddingVertical: 12,
  },
  buttonSelected: {
    backgroundColor: theme.primary,
  },
  label: {
    color: theme.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  labelSelected: {
    color: theme.surface,
  },
});

export default StudioToolbar;
