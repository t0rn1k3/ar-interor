import { CameraView, useCameraPermissions } from 'expo-camera';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { theme } from '../../theme/theme';

const MAX_SECONDS = 60;
// Shorter clips rarely show every wall, so the worker cannot close the room.
const MIN_SECONDS = 10;

type RoomMeasureRecorderProps = {
  /** True while a recorded video is uploading or being measured. */
  busy: boolean;
  /** Progress or error line from the measurement, shown under the button. */
  status: string | null;
  /** Space to leave under the controls for the studio toolbar. */
  bottomInset: number;
  onRecorded: (videoUri: string) => void;
};

const RoomMeasureRecorder = ({ busy, status, bottomInset, onRecorded }: RoomMeasureRecorderProps) => {
  const focused = useIsFocused();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const live = useRef(false);
  const durationRef = useRef(0);
  const [ready, setReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [hint, setHint] = useState<string | null>(null);
  const showCamera = focused && permission?.granted === true;

  useEffect(() => {
    live.current = showCamera;
    return () => {
      live.current = false;
      setReady(false);
      setRecording(false);
    };
  }, [showCamera]);

  const startRecording = async () => {
    const camera = cameraRef.current;
    if (camera === null) {
      return;
    }
    durationRef.current = 0;
    setSeconds(0);
    setHint(null);
    setRecording(true);
    try {
      const video = await camera.recordAsync({ maxDuration: MAX_SECONDS });
      // Leaving the screen stops the preview, which also ends the recording;
      // that clip is dropped rather than uploaded behind the user's back.
      if (!live.current || video === undefined) {
        return;
      }
      if (durationRef.current < MIN_SECONDS) {
        setHint(`Record for at least ${MIN_SECONDS} seconds so every wall is in the video.`);
        return;
      }
      onRecorded(video.uri);
    } catch (error) {
      if (live.current) {
        setHint(error instanceof Error ? error.message : 'Recording failed. Please try again.');
      }
    } finally {
      if (live.current) {
        setRecording(false);
      }
    }
  };

  const onPressRecord = () => {
    if (recording) {
      cameraRef.current?.stopRecording();
    } else {
      void startRecording();
    }
  };

  const message = recording
    ? `Recording ${formatSeconds(seconds)} / ${formatSeconds(MAX_SECONDS)}`
    : (hint ?? status ?? 'Stand in a corner and pan slowly around the whole room for 20 to 40 seconds, including floor and ceiling edges.');

  return (
    <View style={styles.viewport}>
      {showCamera ? (
        <CameraView
          ref={cameraRef}
          style={styles.camera}
          facing="back"
          mode="video"
          mute
          videoQuality="1080p"
          onCameraReady={() => setReady(true)}
          onRecordingProgress={(event) => {
            durationRef.current = event.duration;
            setSeconds(event.duration);
          }}
        />
      ) : null}

      {permission?.granted === true ? (
        <View style={[styles.controls, { bottom: bottomInset }]}>
          <View style={styles.messageBox}>
            {busy ? <ActivityIndicator color={theme.textPrimary} /> : null}
            <Text style={styles.messageText}>{message}</Text>
          </View>
          <TouchableOpacity
            style={[styles.recordButton, (busy || !ready) && styles.recordButtonDisabled]}
            onPress={onPressRecord}
            disabled={busy || !ready}
            accessibilityRole="button"
            accessibilityLabel={recording ? 'Stop recording' : 'Start recording the room'}
            accessibilityState={{ disabled: busy || !ready }}
          >
            <View style={recording ? styles.stopIcon : styles.recordIcon} />
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.permission}>
          <Text style={styles.permissionText}>
            {permission === null
              ? 'Opening the camera…'
              : 'Measuring the room needs the camera to record a short video.'}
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

const formatSeconds = (value: number): string => {
  const whole = Math.floor(value);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

const styles = StyleSheet.create({
  viewport: {
    backgroundColor: '#2A2A28',
    flex: 1,
  },
  camera: {
    flex: 1,
  },
  controls: {
    alignItems: 'center',
    gap: 14,
    left: 16,
    position: 'absolute',
    right: 16,
  },
  messageBox: {
    alignItems: 'center',
    backgroundColor: 'rgba(248, 247, 244, 0.9)',
    borderColor: 'rgba(255, 255, 255, 0.85)',
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  messageText: {
    color: theme.textPrimary,
    flexShrink: 1,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  recordButton: {
    alignItems: 'center',
    backgroundColor: 'rgba(248, 247, 244, 0.9)',
    borderColor: '#FFFFFF',
    borderRadius: 36,
    borderWidth: 4,
    height: 72,
    justifyContent: 'center',
    width: 72,
  },
  recordButtonDisabled: {
    opacity: 0.5,
  },
  recordIcon: {
    backgroundColor: '#D93B30',
    borderRadius: 26,
    height: 52,
    width: 52,
  },
  stopIcon: {
    backgroundColor: '#D93B30',
    borderRadius: 6,
    height: 28,
    width: 28,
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

export default RoomMeasureRecorder;
