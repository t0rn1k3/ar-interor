import type { RoomMeasurement, WallSize } from '@ar-interior/shared-types';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { theme } from '../../theme/theme';
import type { SaveScanState } from './RoomScanPanel';

type RoomMeasurePanelProps = {
  result: RoomMeasurement;
  /** True while a newer video is uploading or being measured; `result` is the previous one. */
  remeasuring: boolean;
  saveState: SaveScanState;
  onSave: () => void;
  /** Opens the surface calculator with these areas. */
  onPriceMaterials: () => void;
};

const meters = (value: number): string => `${value.toFixed(1)} m`;

const span = (width: number, height: number, area: number): string =>
  `${width.toFixed(1)} × ${height.toFixed(1)} m · ${area.toFixed(1)} m²`;

const Metric = ({ label, value }: { label: string; value: string }) => (
  <View style={styles.metric}>
    <Text style={styles.metricLabel}>{label}</Text>
    <Text style={styles.metricValue}>{value}</Text>
  </View>
);

const WallLine = ({ index, wall }: { index: number; wall: WallSize }) => (
  <View style={styles.wallRow}>
    <Text style={styles.wallName}>Wall {index + 1}</Text>
    <Text style={styles.wallSize}>{span(wall.width_m, wall.height_m, wall.area_sqm)}</Text>
  </View>
);

/** Width, length, and height from the video, with floor and wall areas and what to do with them. */
const RoomMeasurePanel = ({
  result,
  remeasuring,
  saveState,
  onSave,
  onPriceMaterials,
}: RoomMeasurePanelProps) => {
  const { floor } = result;
  const saving = saveState.status === 'saving';
  const canSave = !remeasuring && !saving && saveState.status !== 'saved';

  let status: string;
  if (remeasuring) {
    status = 'Measuring the new video. These are the previous sizes.';
  } else if (saveState.status === 'error') {
    status = saveState.message;
  } else if (saveState.status === 'saved') {
    status = `Saved as “${saveState.roomName}”.`;
  } else {
    status = 'Approximate sizes from video, usually within a few percent.';
  }

  return (
    <View style={styles.panel}>
      <View style={styles.metrics}>
        <Metric label="Width" value={meters(floor.width_m)} />
        <Metric label="Length" value={meters(floor.length_m)} />
        <Metric label="Height" value={meters(result.ceiling_height_m)} />
      </View>
      <Text style={styles.floorLine}>
        Floor {span(floor.width_m, floor.length_m, floor.area_sqm)}
      </Text>
      <Text style={styles.wallsTotal}>Walls {result.wall_area_sqm.toFixed(1)} m²</Text>
      <ScrollView style={styles.walls} nestedScrollEnabled>
        {result.walls.map((wall, index) => (
          <WallLine key={`${index}-${wall.width_m}`} index={index} wall={wall} />
        ))}
      </ScrollView>
      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.secondary}
          onPress={onPriceMaterials}
          accessibilityRole="button"
          accessibilityLabel="Price wallpaper and flooring for this room"
        >
          <Text style={styles.secondaryText}>Price materials</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.save, !canSave && styles.saveDisabled]}
          onPress={onSave}
          disabled={!canSave}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSave, busy: saving }}
          accessibilityLabel="Save room measurement"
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
  metrics: {
    flexDirection: 'row',
    gap: 8,
  },
  metric: {
    flex: 1,
  },
  metricLabel: {
    color: theme.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  metricValue: {
    color: theme.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 2,
  },
  floorLine: {
    color: theme.textPrimary,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 10,
  },
  wallsTotal: {
    color: theme.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 8,
  },
  walls: {
    maxHeight: 132,
    marginTop: 4,
  },
  wallRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 3,
  },
  wallName: {
    color: theme.textSecondary,
    fontSize: 13,
  },
  wallSize: {
    color: theme.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'flex-end',
    marginTop: 10,
  },
  secondary: {
    alignItems: 'center',
    backgroundColor: theme.surface,
    borderColor: theme.border,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  secondaryText: {
    color: theme.textPrimary,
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

export default RoomMeasurePanel;
