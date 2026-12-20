import { CameraView, useCameraPermissions } from 'expo-camera';
import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { estimateWallSize, isConvex, moveCorner, rectQuad, type Quad } from '../../ar/wallQuad';
import type { WallpaperPattern } from '../../data/surfaceProducts';
import { theme } from '../../theme/theme';
import WallpaperOverlay from './WallpaperOverlay';

const HANDLE_SIZE = 44;
const CONTROLS_HEIGHT = 52;
const MARGIN = 24;

type WallpaperPreviewProps = {
  swatch: string;
  pattern: WallpaperPattern;
  /** The measured wall, when there is one, so the print is drawn at its true size. */
  wallSizeM: { width: number; height: number } | null;
  /** Space taken by the panels above and the dock below, kept clear for the default outline. */
  topInset: number;
  bottomInset: number;
};

type Size = { width: number; height: number };

type CornerHandleProps = {
  index: number;
  x: number;
  y: number;
  onGrab: () => void;
  onDrag: (index: number, dx: number, dy: number) => void;
};

const CornerHandle = ({ index, x, y, onGrab, onDrag }: CornerHandleProps) => {
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: onGrab,
        onPanResponderMove: (_event, gesture) => onDrag(index, gesture.dx, gesture.dy),
      }),
    [index, onGrab, onDrag],
  );

  return (
    <View
      {...responder.panHandlers}
      style={[styles.handle, { left: x - HANDLE_SIZE / 2, top: y - HANDLE_SIZE / 2 }]}
      accessibilityRole="adjustable"
      accessibilityLabel={`Wall corner ${index + 1}`}
    >
      <View style={styles.handleDot} />
    </View>
  );
};

const WallpaperPreview = ({ swatch, pattern, wallSizeM, topInset, bottomInset }: WallpaperPreviewProps) => {
  const focused = useIsFocused();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [frozenUri, setFrozenUri] = useState<string | null>(null);
  const [freezing, setFreezing] = useState(false);
  const [editing, setEditing] = useState(true);
  const [view, setView] = useState<Size | null>(null);
  const [quad, setQuad] = useState<Quad | null>(null);
  const quadRef = useRef<Quad | null>(null);
  const dragStart = useRef<Quad | null>(null);
  const showCamera = focused && permission?.granted === true && frozenUri === null;

  useEffect(() => {
    quadRef.current = quad;
  }, [quad]);

  const defaultQuad = useCallback(
    (size: Size): Quad => {
      const top = Math.min(topInset + MARGIN, size.height / 2 - MARGIN);
      const bottom = Math.max(size.height - bottomInset - CONTROLS_HEIGHT - MARGIN, size.height / 2 + MARGIN);
      return rectQuad(MARGIN, top, size.width - MARGIN, bottom);
    },
    [topInset, bottomInset],
  );

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setView({ width, height });
    setQuad((current) => current ?? defaultQuad({ width, height }));
  };

  const onGrab = useCallback(() => {
    dragStart.current = quadRef.current;
  }, []);

  const onDrag = useCallback(
    (index: number, dx: number, dy: number) => {
      const start = dragStart.current;
      if (start === null || view === null) {
        return;
      }
      const corner = start[index];
      const next = moveCorner(start, index, {
        x: Math.min(Math.max(corner.x + dx, 0), view.width),
        y: Math.min(Math.max(corner.y + dy, 0), view.height),
      });
      if (isConvex(next)) {
        setQuad(next);
      }
    },
    [view],
  );

  const onFreeze = async () => {
    if (frozenUri !== null) {
      setFrozenUri(null);
      setReady(false);
      return;
    }
    const camera = cameraRef.current;
    if (camera === null) {
      return;
    }
    setFreezing(true);
    try {
      const photo = await camera.takePictureAsync({ quality: 0.7, shutterSound: false });
      setFrozenUri(photo.uri);
    } catch (error) {
      console.warn('Could not freeze the camera frame', error);
    } finally {
      setFreezing(false);
    }
  };

  const wallSize = useMemo(
    () => (quad === null ? null : estimateWallSize(quad, wallSizeM)),
    [quad, wallSizeM],
  );

  if (permission?.granted !== true) {
    return (
      <View style={styles.viewport}>
        <View style={styles.permission}>
          <Text style={styles.permissionText}>
            {permission === null
              ? 'Opening the camera…'
              : 'Previewing wallpaper needs the camera so you can see it on your wall.'}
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
      </View>
    );
  }

  return (
    <View style={styles.viewport} onLayout={onLayout}>
      {showCamera ? (
        <CameraView
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          facing="back"
          onCameraReady={() => setReady(true)}
        />
      ) : null}
      {frozenUri !== null ? (
        <Image source={{ uri: frozenUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      ) : null}

      {view !== null && quad !== null && wallSize !== null ? (
        <WallpaperOverlay
          quad={quad}
          view={view}
          wallSizeM={wallSize}
          swatch={swatch}
          pattern={pattern}
          showOutline={editing}
        />
      ) : null}

      {editing && quad !== null
        ? quad.map((corner, index) => (
            <CornerHandle
              key={index}
              index={index}
              x={corner.x}
              y={corner.y}
              onGrab={onGrab}
              onDrag={onDrag}
            />
          ))
        : null}

      <View style={[styles.controls, { bottom: bottomInset }]}>
        <ControlButton
          label={frozenUri !== null ? 'Live' : freezing ? 'Freezing…' : 'Freeze'}
          accessibilityLabel={
            frozenUri !== null ? 'Return to the live camera' : 'Freeze the frame so the wallpaper stays lined up'
          }
          disabled={freezing || (frozenUri === null && !ready)}
          onPress={() => {
            void onFreeze();
          }}
        />
        <ControlButton
          label="Fill"
          accessibilityLabel="Cover the whole screen, for when the wall fills the view"
          onPress={() => view !== null && setQuad(rectQuad(0, 0, view.width, view.height))}
        />
        <ControlButton
          label="Reset"
          accessibilityLabel="Reset the wall outline"
          onPress={() => view !== null && setQuad(defaultQuad(view))}
        />
        <ControlButton
          label={editing ? 'Done' : 'Adjust'}
          accessibilityLabel={editing ? 'Hide the corner handles' : 'Show the corner handles'}
          primary
          onPress={() => setEditing((current) => !current)}
        />
      </View>
    </View>
  );
};

type ControlButtonProps = {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
  disabled?: boolean;
  primary?: boolean;
};

const ControlButton = ({ label, accessibilityLabel, onPress, disabled = false, primary = false }: ControlButtonProps) => (
  <TouchableOpacity
    style={[styles.control, primary && styles.controlPrimary, disabled && styles.controlDisabled]}
    onPress={onPress}
    disabled={disabled}
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel}
    accessibilityState={{ disabled }}
  >
    <Text style={[styles.controlText, primary && styles.controlTextPrimary]}>{label}</Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  viewport: {
    backgroundColor: '#2A2A28',
    flex: 1,
  },
  handle: {
    alignItems: 'center',
    height: HANDLE_SIZE,
    justifyContent: 'center',
    position: 'absolute',
    width: HANDLE_SIZE,
  },
  handleDot: {
    backgroundColor: theme.primary,
    borderColor: '#FFFFFF',
    borderRadius: 11,
    borderWidth: 3,
    height: 22,
    width: 22,
  },
  controls: {
    flexDirection: 'row',
    gap: 8,
    height: CONTROLS_HEIGHT - 12,
    left: 16,
    position: 'absolute',
    right: 16,
  },
  control: {
    alignItems: 'center',
    backgroundColor: 'rgba(248, 247, 244, 0.92)',
    borderColor: 'rgba(255, 255, 255, 0.85)',
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
  },
  controlPrimary: {
    backgroundColor: theme.primary,
    borderColor: theme.primary,
  },
  controlDisabled: {
    opacity: 0.5,
  },
  controlText: {
    color: theme.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  controlTextPrimary: {
    color: theme.surface,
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

export default WallpaperPreview;
