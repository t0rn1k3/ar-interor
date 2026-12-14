import { StyleSheet, Text, View } from 'react-native';
import { theme } from '../theme/theme';

type CreditsBadgeProps = {
  /** `null` while the balance is loading. */
  credits: number | null;
};

const CreditsBadge = ({ credits }: CreditsBadgeProps) => {
  return (
    <View
      style={styles.badge}
      accessibilityRole="text"
      accessibilityLabel={credits === null ? 'AI credits loading' : `${credits} AI credits`}
    >
      <Text style={styles.count}>{credits ?? '–'}</Text>
      <Text style={styles.label}>AI credits</Text>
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
    paddingHorizontal: 12,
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
  },
});

export default CreditsBadge;
