import { StyleSheet, View, Text, TouchableOpacity } from 'react-native';
import { theme } from '../theme/theme';

type ARStudioScreenProps = {
  onBack: () => void;
  onOpenCart: () => void;
  onOpenAIRedesign: () => void;
};

const ARStudioScreen = ({ onBack, onOpenCart, onOpenAIRedesign }: ARStudioScreenProps) => {
  return (
    <View style={styles.container}>
      <View style={styles.arViewport}>
        <Text style={styles.arViewportText}>AR Camera Feed</Text>
      </View>

      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.topBarButton}
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Back to home"
        >
          <Text style={styles.topBarButtonText}>Back</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.topBarButton}
          onPress={onOpenCart}
          accessibilityRole="button"
          accessibilityLabel="Open cart"
        >
          <Text style={styles.topBarButtonText}>Cart</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.floatingToolbar}>
        <TouchableOpacity style={styles.toolbarButton}>
          <Text style={styles.toolbarButtonText}>3D Furniture</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.toolbarButton}>
          <Text style={styles.toolbarButtonText}>Surface Materials</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.toolbarButton}
          onPress={onOpenAIRedesign}
          accessibilityRole="button"
          accessibilityLabel="Open AI redesign"
        >
          <Text style={styles.toolbarButtonText}>AI Redesign</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
  },
  arViewport: {
    flex: 1,
    backgroundColor: 'gray',
    justifyContent: 'center',
    alignItems: 'center',
  },
  arViewportText: {
    color: 'white',
  },
  topBar: {
    position: 'absolute',
    top: 16,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  topBarButton: {
    backgroundColor: theme.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  topBarButtonText: {
    color: theme.textPrimary,
    fontWeight: '600',
  },
  floatingToolbar: {
    position: 'absolute',
    bottom: 64,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: theme.surface,
    borderRadius: 12,
    padding: 8,
    borderWidth: 1,
    borderColor: theme.border,
  },
  toolbarButton: {
    backgroundColor: theme.surface,
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolbarButtonText: {
    color: theme.textPrimary,
    fontWeight: 'bold',
  },
});

export default ARStudioScreen;