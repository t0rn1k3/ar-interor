import { StyleSheet, Text, View } from 'react-native';
import { useI18n } from '../i18n/I18nProvider';
import { theme } from '../theme/theme';

type CreditsBadgeProps = {
  /** `null` while the balance is loading. */
  credits: number | null;
};

const CreditsBadge = ({ credits }: CreditsBadgeProps) => {
  const { t } = useI18n();

  return (
    <View
      style={styles.badge}
      accessibilityRole="text"
      accessibilityLabel={credits === null ? t('credits.loading') : t('credits.count', { count: credits })}
    >
      <Text style={styles.count}>{credits ?? '–'}</Text>
      <Text style={styles.label}>{t('credits.label')}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    backgroundColor: theme.surface,
    borderColor: theme.border,
    borderRadius: theme.borderRadius,
    borderWidth: 1,
    maxWidth: 92,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  count: {
    color: theme.primary,
    fontSize: 16,
    fontWeight: '700',
  },
  label: {
    color: theme.textSecondary,
    fontSize: 11,
    textAlign: 'center',
  },
});

export default CreditsBadge;
