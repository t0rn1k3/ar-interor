import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import AIDesignerBottomSheet from '../screens/AIDesignerBottomSheet';
import { theme } from '../theme/theme';

export default function AIDesignerRoute() {
  const router = useRouter();

  return (
    <View style={styles.backdrop}>
      <Pressable
        style={styles.dismissArea}
        onPress={() => router.back()}
        accessibilityRole="button"
        accessibilityLabel="Close AI designer"
      />
      <View style={styles.sheet}>
        <Pressable
          onPress={() => router.back()}
          style={styles.closeButton}
          accessibilityRole="button"
          accessibilityLabel="Close AI designer"
        >
          <Text style={styles.closeText}>Close</Text>
        </Pressable>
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
  closeButton: {
    alignSelf: 'flex-end',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
  },
  closeText: {
    color: theme.primary,
    fontSize: 16,
    fontWeight: '600',
  },
});
