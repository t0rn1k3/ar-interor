import { CameraView, useCameraPermissions } from 'expo-camera';
import { useIsFocused } from 'expo-router';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { theme } from '../../theme/theme';

const CameraViewport = () => {
  const focused = useIsFocused();
  const [permission, requestPermission] = useCameraPermissions();
  const showCamera = focused && permission?.granted === true;

  return (
    <View style={styles.viewport}>
      {showCamera ? <CameraView style={styles.camera} facing="back" /> : null}
      {permission?.granted === true ? null : (
        <View style={styles.permission}>
          <Text style={styles.permissionText}>
            {permission === null
              ? 'Opening the camera…'
              : 'The room scan uses your camera. You can still place furniture and price surfaces while it is off.'}
          </Text>
          {permission !== null && permission.granted === false ? (
            <TouchableOpacity
              style={styles.permissionButton}
              onPress={() => {
                void requestPermission();
              }}
              accessibilityRole="button"
              accessibilityLabel="Enable camera"
            >
              <Text style={styles.permissionButtonText}>Enable camera</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  viewport: {
    backgroundColor: '#2A2A28',
    flex: 1,
  },
  camera: {
    flex: 1,
  },
  permission: {
    alignItems: 'center',
    bottom: 0,
    justifyContent: 'center',
    left: 0,
    paddingHorizontal: 32,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  permissionText: {
    color: '#F8F7F4',
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  permissionButton: {
    backgroundColor: theme.primary,
    borderRadius: 12,
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  permissionButtonText: {
    color: theme.surface,
    fontWeight: '700',
  },
});

export default CameraViewport;
