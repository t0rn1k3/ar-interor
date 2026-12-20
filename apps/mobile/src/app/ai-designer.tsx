import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import LanguageSwitch from '../components/LanguageSwitch';
import { useI18n } from '../i18n/I18nProvider';
import AIDesignerBottomSheet from '../screens/AIDesignerBottomSheet';
import { theme } from '../theme/theme';

export default function AIDesignerRoute() {
  const router = useRouter();
  const { t } = useI18n();

  return (
    <View style={styles.backdrop}>
      <Pressable
        style={styles.dismissArea}
        onPress={() => router.back()}
        accessibilityRole="button"
        accessibilityLabel={t('ai.close')}
      />
      <View style={styles.sheet}>
        <View style={styles.sheetHeader}>
          <LanguageSwitch />
          <Pressable
            onPress={() => router.back()}
            style={styles.closeButton}
            accessibilityRole="button"
            accessibilityLabel={t('ai.close')}
          >
            <Text style={styles.closeText}>{t('common.close')}</Text>
          </Pressable>
        </View>
        <AIDesignerBottomSheet onAddedToCart={() => router.replace('/cart')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(28, 28, 28, 0.4)',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    height: '72%',
    backgroundColor: theme.surface,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    overflow: 'hidden',
  },
  sheetHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
  },
  closeButton: {
    paddingVertical: 4,
  },
  closeText: {
    color: theme.primary,
    fontSize: 16,
    fontWeight: '600',
  },
});
