import { StyleSheet, View, Text, TouchableOpacity, Image, ScrollView } from 'react-native';
import { theme } from '../theme/theme';

type HomeScreenProps = {
  onStartScan: () => void;
  onOpenCart: () => void;
};

const HomeScreen = ({ onStartScan, onOpenCart }: HomeScreenProps) => {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerText}>AR Interior Design</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity
            onPress={onOpenCart}
            accessibilityRole="button"
            accessibilityLabel="Open cart"
          >
            <Text style={styles.headerAction}>Cart</Text>
          </TouchableOpacity>
          <View style={styles.aiCreditsBadge}>
            <Text style={styles.aiCreditsText}>AI Credits: 12</Text>
          </View>
        </View>
      </View>
      
      <ScrollView contentContainerStyle={styles.contentContainer}>
        <View style={styles.categoryPills}>
          <Text style={styles.categoryPill}>Wallpaper</Text>
          <Text style={styles.categoryPill}>Flooring</Text>
          <Text style={styles.categoryPill}>Sofa</Text>
          <Text style={styles.categoryPill}>Lighting</Text>
          <Text style={styles.categoryPill}>Decor</Text>
        </View>
        
        <View style={styles.featuredProductsGrid}>
          <View style={styles.productCard}>
            <Image source={{uri: 'https://example.com/wallpaper1.jpg'}} style={styles.productImage} />
            <Text style={styles.productTitle}>Scandinavian Wallpaper</Text>
            <Text style={styles.productPrice}>$19.99/sqm</Text>
          </View>
          <View style={styles.productCard}>
            <Image source={{uri: 'https://example.com/flooring1.jpg'}} style={styles.productImage} />
            <Text style={styles.productTitle}>Oak Flooring</Text>
            <Text style={styles.productPrice}>$79.99/sqm</Text>
          </View>
          <View style={styles.productCard}>
            <Image source={{uri: 'https://example.com/sofa1.jpg'}} style={styles.productImage} />
            <Text style={styles.productTitle}>Minimalist Sofa</Text>
            <Text style={styles.productPrice}>$499.99/piece</Text>
          </View>
        </View>
        
        <TouchableOpacity
          style={styles.ctaButton}
          onPress={onStartScan}
          accessibilityRole="button"
          accessibilityLabel="Start AR room scan"
        >
          <Text style={styles.ctaButtonText}>Start AR Room Scan</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: theme.border,
  },
  headerText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: theme.textPrimary,
    flexShrink: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerAction: {
    color: theme.primary,
    fontSize: 16,
    fontWeight: '600',
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  aiCreditsBadge: {
    backgroundColor: theme.surface,
    padding: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
  },
  aiCreditsText: {
    color: theme.textPrimary,
  },
  contentContainer: {
    padding: 16,
  },
  categoryPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
  },
  categoryPill: {
    backgroundColor: theme.surface,
    padding: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
    marginRight: 8,
    marginBottom: 8,
    color: theme.textSecondary,
  },
  featuredProductsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  productCard: {
    backgroundColor: theme.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
    padding: 8,
    marginBottom: 8,
    // Two columns: 48% + 48% with the remaining 4% as the gutter (handled by
    // `space-between` on the grid). An extra horizontal margin would push the
    // second card onto its own row on phones narrower than ~430dp.
    width: '48%',
  },
  productImage: {
    width: '100%',
    height: 150,
    borderRadius: 8,
    marginBottom: 8,
  },
  productTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: theme.textPrimary,
    marginBottom: 4,
  },
  productPrice: {
    color: theme.textSecondary,
  },
  ctaButton: {
    backgroundColor: theme.primary,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  ctaButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
});

export default HomeScreen;