import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { theme } from '../../theme/theme';
import type { ARSupport } from './RoomScanView';

export type SaveScanState =
  | { status: 'idle' }
  | { status: 'saving' }
  | { status: 'saved'; roomName: string }
  | { status: 'error'; message: string };

/** Where the floor and wall figures come from: planes found this session, a video measurement, or a saved scan. */
export type AreaSource = 'live' | 'video' | 'saved';

type RoomScanPanelProps = {
  support: ARSupport;
  floorSqm: number | null;
  wallSqm: number | null;
  source: AreaSource | null;
  saveState: SaveScanState;
  onSave: () => void;
};

const formatArea = (value: number | null): string => (value === null ? '–' : `${value.toFixed(1)} m²`);

const RoomScanPanel = ({ support, floorSqm, wallSqm, source, saveState, onSave }: RoomScanPanelProps) => {
  const saving = saveState.status === 'saving';
  const live = source === 'live';
  const canSave = support === 'supported' && live && !saving;

  let status: string;
  if (support === 'checking') {
    status = 'Checking AR support…';
  } else if (support === 'unsupported') {
    status =
      source === 'video'
        ? 'Using the room measured from video. Plane detection is not available on this device.'
        : 'Plane detection is not available on this device. Use Measure mode or enter the area by hand.';
  } else if (saveState.status === 'error') {
    status = saveState.message;
  } else if (saveState.status === 'saved') {
    status = `Saved as “${saveState.roomName}”.`;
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
          <Text style={styles.figure}>Floor {formatArea(floorSqm)}</Text>
          <Text style={styles.figure}>Walls {formatArea(wallSqm)}</Text>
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
    flexDirection: 'row',
    gap: 16,
  },
  figure: {
    color: theme.textPrimary,
    fontSize: 15,
    fontWeight: '700',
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
