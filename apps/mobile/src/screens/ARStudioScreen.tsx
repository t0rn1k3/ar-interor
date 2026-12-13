import { StyleSheet, View, Text, TouchableOpacity, Image, ScrollView } from 'react-native';
import React from 'react';
import { theme } from '../theme/theme';

const ARStudioScreen: React.FC = () => {
  return (
    <View style={styles.container}>
      {/* AR Viewport - This would be implemented with ARCore/ARKit integration */}
      <View style={styles.arViewport}>
        <Text style={styles.arViewportText}>AR Camera Feed</Text>
      </View>
      
      {/* Floating Toolbar */}
      <View style={styles.floatingToolbar}>
        <TouchableOpacity style={styles.toolbarButton}>
          <Text style={styles.toolbarButtonText}>3D Furniture</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.toolbarButton}>
          <Text style={styles.toolbarButtonText}>Surface Materials</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.toolbarButton}>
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