import type { ReactNode } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useI18n } from '../../i18n/I18nProvider';
import { theme } from '../../theme/theme';

type PickerSheetProps = {
  visible: boolean;
  title: string;
  subtitle?: string;
  backLabel: string;
  onBack: () => void;
  children: ReactNode;
};

/** Bottom sheet shell shared by the camera launch pop-ups. */
const PickerSheet = ({ visible, title, subtitle, backLabel, onBack, children }: PickerSheetProps) => {
  const { t } = useI18n();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onBack}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>{title}</Text>
          {subtitle !== undefined ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          {children}
          <TouchableOpacity
            style={styles.back}
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel={backLabel}
          >
            <Text style={styles.backText}>{t('common.back')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

type PickerOptionProps = {
  label: string;
  description: string;
  accessibilityLabel: string;
  onPress: () => void;
};

export const PickerOption = ({ label, description, accessibilityLabel, onPress }: PickerOptionProps) => {
  return (
    <TouchableOpacity
      style={styles.option}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <Text style={styles.optionLabel}>{label}</Text>
      <Text style={styles.optionDescription}>{description}</Text>
    </TouchableOpacity>
  );
};

export const pickerStyles = StyleSheet.create({
  options: {
    gap: 10,
    marginTop: 14,
  },
});

const styles = StyleSheet.create({
  backdrop: {
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    flex: 1,
    justifyContent: 'flex-end',
    padding: 12,
    paddingBottom: 28,
  },
  sheet: {
    backgroundColor: 'rgba(248, 247, 244, 0.92)',
    borderColor: 'rgba(255, 255, 255, 0.85)',
    borderRadius: 16,
    borderWidth: 1,
    maxHeight: '80%',
    padding: 16,
  },
  title: {
    color: theme.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  subtitle: {
    color: theme.textSecondary,
    fontSize: 13,
    marginTop: 4,
  },
  option: {
    backgroundColor: theme.surface,
    borderColor: theme.border,
    borderRadius: theme.borderRadius,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 16,
  },
  optionLabel: {
    color: theme.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  optionDescription: {
    color: theme.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  back: {
    alignItems: 'center',
    borderRadius: theme.borderRadius,
    marginTop: 12,
    paddingVertical: 12,
  },
  backText: {
    color: theme.primary,
    fontSize: 15,
    fontWeight: '700',
  },
});

export default PickerSheet;
