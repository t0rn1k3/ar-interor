import { StyleSheet, View, Text, TouchableOpacity, ScrollView } from 'react-native';
import React from 'react';
import { theme } from '../theme/theme';

const AIDesignerBottomSheet: React.FC = () => {
  return (
    <View style={styles.container}>
      <ScrollView style={styles.content}>
        <View style={styles.stylePicker}>
          <Text style={styles.stylePickerLabel}>Choose a Style:</Text>
          <View style={styles.styleOptions}>
            <TouchableOpacity style={styles.styleOption}>
              <Text style={styles.styleOptionText}>Scandinavian</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.styleOption}>
              <Text style={styles.styleOptionText}>Japandi</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.styleOption}>
              <Text style={styles.styleOptionText}>Minimalist</Text>
            </TouchableOpacity>
          </View>
        </View>
        
        <TouchableOpacity style={styles.aiCreditButton}>
          <Text style={styles.aiCreditButtonText}>Spend 1 AI Credit</Text>
        </TouchableOpacity>
        
        <View style={styles.aiBundlePreview}>
          <Text style={styles.aiBundleTitle}>AIBundle: Scandinavian Minimalist</Text>
          <Text style={styles.aiBundlePrice}>Total: $999.99</Text>
          <TouchableOpacity style={styles.addToCartButton}>
            <Text style={styles.addToCartButtonText}>Add All to Cart</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'white',
  },
  content: {
    padding: 16,
  },
  stylePicker: {
    marginBottom: 16,
  },
  stylePickerLabel: {
    fontSize: 16,
    fontWeight: 'bold',
    color: theme.textPrimary,
    marginBottom: 8,
  },
  styleOptions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  styleOption: {
    backgroundColor: theme.surface,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
  },
  styleOptionText: {
    color: theme.textPrimary,
    fontWeight: 'bold',
  },
  aiCreditButton: {
    backgroundColor: theme.primary,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 16,
  },
  aiCreditButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  aiBundlePreview: {
    backgroundColor: theme.surface,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.border,
  },
  aiBundleTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: theme.textPrimary,
    marginBottom: 8,
  },
  aiBundlePrice: {
    color: theme.textSecondary,
    marginBottom: 16,
  },
  addToCartButton: {
    backgroundColor: theme.primary,
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  addToCartButtonText: {
    color: 'white',
    fontWeight: 'bold',
  },
});

export default AIDesignerBottomSheet;