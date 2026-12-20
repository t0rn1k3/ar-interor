import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useI18n } from '../i18n/I18nProvider';
import { theme } from '../theme/theme';

type LanguageSwitchProps = {
  compact?: boolean;
};

const LanguageSwitch = ({ compact = false }: LanguageSwitchProps) => {
  const { locale, setLocale, t } = useI18n();

  return (
    <View
      style={[styles.row, compact && styles.rowCompact]}
      accessibilityRole="tablist"
      accessibilityLabel={t('language.label')}
    >
      <TouchableOpacity
        style={[styles.option, locale === 'en' && styles.optionSelected]}
        onPress={() => setLocale('en')}
        accessibilityRole="button"
        accessibilityState={{ selected: locale === 'en' }}
        accessibilityLabel={t('language.switchToEnglish')}
      >
        <Text style={[styles.label, locale === 'en' && styles.labelSelected]}>{t('language.english')}</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.option, locale === 'ka' && styles.optionSelected]}
        onPress={() => setLocale('ka')}
        accessibilityRole="button"
        accessibilityState={{ selected: locale === 'ka' }}
        accessibilityLabel={t('language.switchToGeorgian')}
      >
        <Text style={[styles.label, locale === 'ka' && styles.labelSelected]}>{t('language.georgian')}</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    backgroundColor: theme.surface,
    borderColor: theme.border,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  rowCompact: {
    backgroundColor: 'rgba(248, 247, 244, 0.9)',
    borderColor: 'rgba(255, 255, 255, 0.85)',
  },
  option: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  optionSelected: {
    backgroundColor: theme.primary,
  },
  label: {
    color: theme.textPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  labelSelected: {
    color: theme.surface,
  },
});

export default LanguageSwitch;
