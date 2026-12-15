import type { RoomMeasurement, WallSize } from '@ar-interior/shared-types';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { theme } from '../../theme/theme';

type RoomMeasureResultProps = {
  result: RoomMeasurement;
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

/** Width, length, and height, with floor and wall areas on the same card. */
const RoomMeasureResult = ({ result }: RoomMeasureResultProps) => {
  const { floor } = result;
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
});

export default RoomMeasureResult;
