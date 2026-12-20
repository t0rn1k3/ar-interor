import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { SurfaceKind, SurfaceSize } from '../../ar/roomScan';
import { theme } from '../../theme/theme';
import type { ARSupport } from './RoomScanView';

export type SaveScanState =
  | { status: 'idle' }
  | { status: 'saving' }
  | { status: 'saved'; roomName: string }
  | { status: 'error'; message: string };

/** Where the figures come from: planes found this session, a video measurement, or a saved scan. */
export type AreaSource = 'live' | 'video' | 'saved';

type RoomScanPanelProps = {
  support: ARSupport;
  kind: SurfaceKind | null;
  /** The surface in view: the largest plane, or the floor / largest wall from video. */
  focus: SurfaceSize | null;
  /** All counted surfaces of `kind` together. */
  totalSqm: number | null;
  source: AreaSource | null;
  /** True while a recorded video is uploading or being measured. */
  measuring: boolean;
  saveState: SaveScanState;
  onSave: () => void;
  /** Reopens the floor / wall pop-up. */
  onChangeKind: () => void;
  /** Reopens the product pop-up for the current kind. */
  onChangeProduct: () => void;
  /** Switches walls between the wallpaper preview and video measuring, when plane detection is unavailable. */
  wallPreview: { active: boolean; onToggle: () => void } | null;
};

const formatArea = (value: number | null): string => (value === null ? '–' : `${value.toFixed(1)} m²`);

const formatSize = (size: SurfaceSize): string =>
  `${size.width.toFixed(1)} m × ${size.height.toFixed(1)} m · ${size.areaSqm.toFixed(1)} m²`;

const KIND_LABEL: Record<SurfaceKind, { one: string; all: string }> = {
  floor: { one: 'Floor', all: 'All floor' },
  wall: { one: 'Wall', all: 'All walls' },
};

const RoomScanPanel = ({
  support,
  kind,
  focus,
  totalSqm,
  source,
  measuring,
  saveState,
  onSave,
  onChangeKind,
  onChangeProduct,
  wallPreview,
}: RoomScanPanelProps) => {
  const saving = saveState.status === 'saving';
  const live = source === 'live';
  const canSave =
    !saving &&
    !measuring &&
    ((support === 'supported' && live) || (source === 'video' && saveState.status !== 'saved'));
  const label = kind === null ? { one: 'Surface', all: 'All surfaces' } : KIND_LABEL[kind];
  // A lone plane's total is its own area, so only show the total once it adds something.
  const showTotal = focus !== null && totalSqm !== null && totalSqm - focus.areaSqm >= 0.05;

  let status: string;
  if (support === 'checking') {
    status = 'Checking AR support…';
  } else if (saveState.status === 'error') {
    status = saveState.message;
  } else if (saveState.status === 'saved') {
    status = `Saved as “${saveState.roomName}”.`;
  } else if (wallPreview?.active === true) {
    status = 'Point at the wall and drag the four dots onto its corners. Freeze the frame to keep it lined up.';
  } else if (support === 'unsupported') {
    status =
      source === 'video'
        ? measuring
          ? 'Measuring the new video. These are the previous sizes.'
          : 'Approximate sizes from video, usually within a few percent.'
        : 'Plane detection is not available on this device. Record a video of the room, or enter the area by hand.';
  } else if (live) {
    status = 'Keep moving the phone slowly to grow the floor and walls.';
  } else if (source === 'video') {
    status = 'Using the room measured from video. Point the camera at the floor to scan instead.';
  } else if (source === 'saved') {
    status = 'Showing your last saved scan. Point the camera at the floor to rescan.';
  } else {
    status = 'Point the camera at the floor, then at each wall.';
  }

  return (
    <View style={styles.panel}>
      <View style={styles.row}>
        <View style={styles.figures}>
          <Text style={styles.figure}>
            {focus === null ? `${label.all} ${formatArea(totalSqm)}` : `${label.one} ${formatSize(focus)}`}
          </Text>
          {showTotal ? (
            <Text style={styles.total}>
              {label.all} {formatArea(totalSqm)}
            </Text>
          ) : null}
        </View>
        <TouchableOpacity
          style={[styles.save, !canSave && styles.saveDisabled]}
          onPress={onSave}
          disabled={!canSave}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSave, busy: saving }}
          accessibilityLabel="Save room scan"
        >
          {saving ? (
            <ActivityIndicator color={theme.surface} size="small" />
          ) : (
            <Text style={styles.saveText}>Save scan</Text>
          )}
        </TouchableOpacity>
      </View>
      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.action}
          onPress={onChangeKind}
          accessibilityRole="button"
          accessibilityLabel="Switch between floor and wall"
        >
          <Text style={styles.actionText}>Floor / Wall</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.action}
          onPress={onChangeProduct}
          accessibilityRole="button"
          accessibilityLabel="Change product"
        >
          <Text style={styles.actionText}>Change product</Text>
        </TouchableOpacity>
        {wallPreview !== null ? (
          <TouchableOpacity
            style={styles.action}
            onPress={wallPreview.onToggle}
            accessibilityRole="button"
            accessibilityLabel={wallPreview.active ? 'Record a video to measure the room' : 'Preview the wallpaper on a wall'}
          >
            <Text style={styles.actionText}>{wallPreview.active ? 'Measure' : 'Preview'}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <Text style={[styles.status, saveState.status === 'error' && styles.statusError]}>{status}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  panel: {
    backgroundColor: 'rgba(248, 247, 244, 0.92)',
    borderColor: 'rgba(255, 255, 255, 0.85)',
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
  figures: {
    flex: 1,
    gap: 2,
  },
  figure: {
    color: theme.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  total: {
    color: theme.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  save: {
    alignItems: 'center',
    backgroundColor: theme.primary,
    borderRadius: 12,
    minWidth: 96,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  saveDisabled: {
    opacity: 0.45,
  },
  saveText: {
    color: theme.surface,
    fontWeight: '700',
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  action: {
    alignItems: 'center',
    backgroundColor: theme.surface,
    borderColor: theme.border,
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  actionText: {
    color: theme.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  status: {
    color: theme.textSecondary,
    fontSize: 12,
    marginTop: 6,
  },
  statusError: {
    color: theme.textPrimary,
    fontWeight: '600',
  },
});

export default RoomScanPanel;
