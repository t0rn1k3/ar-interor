import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useI18n } from '../../i18n/I18nProvider';
import { theme } from '../../theme/theme';

export type StudioMode = 'furniture' | 'surfaces';

type StudioToolbarProps = {
  mode: StudioMode;
  onChangeMode: (mode: StudioMode) => void;
  onOpenAIRedesign: () => void;
};

const StudioToolbar = ({ mode, onChangeMode, onOpenAIRedesign }: StudioToolbarProps) => {
  const { t } = useI18n();

  return (
    <View style={styles.bar}>
      <ToolButton
        label={t('toolbar.furniture')}
        selected={mode === 'furniture'}
        accessibilityLabel={t('toolbar.furnitureA11y')}
        onPress={() => onChangeMode('furniture')}
      />
      <ToolButton
        label={t('toolbar.surfaces')}
        selected={mode === 'surfaces'}
        accessibilityLabel={t('toolbar.surfacesA11y')}
        onPress={() => onChangeMode('surfaces')}
      />
      <ToolButton
        label={t('toolbar.aiRedesign')}
        selected={false}
        accessibilityLabel={t('toolbar.aiRedesignA11y')}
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
