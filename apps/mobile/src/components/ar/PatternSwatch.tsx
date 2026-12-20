import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { WallpaperPattern } from '../../data/surfaceProducts';
import { theme } from '../../theme/theme';

type PatternSwatchProps = {
  swatch: string;
  pattern: WallpaperPattern | null;
  size: number;
};

/** A hand-drawn thumbnail of the print, close enough to tell the samples apart in a list. */
const PatternSwatch = ({ swatch, pattern, size }: PatternSwatchProps) => {
  const accent = pattern?.accent ?? swatch;
  let print: ReactNode = null;

  switch (pattern?.style) {
    case 'stripe':
      print = [0.25, 0.5, 0.75].map((at) => (
        <View
          key={at}
          style={[styles.line, { backgroundColor: accent, left: size * at - 1, top: 0, bottom: 0, width: 2 }]}
        />
      ));
      break;
    case 'brick':
      print = [0, 1, 2, 3].map((row) => (
        <View key={row} style={[styles.brickRow, { top: (row * size) / 4, height: size / 4 }]}>
          {[0, 1, 2].map((column) => (
            <View
              key={column}
              style={[
                styles.brick,
                {
                  borderColor: accent,
                  left: (column - (row % 2) * 0.5) * (size / 2),
                  width: size / 2,
                  height: size / 4,
                },
              ]}
            />
          ))}
        </View>
      ));
      break;
    case 'trellis': {
      const diamond = size * 0.62;
      print = (
        <>
          <View
            style={[
              styles.diamond,
              {
                borderColor: accent,
                width: diamond,
                height: diamond,
                left: (size - diamond) / 2,
                top: (size - diamond) / 2,
              },
            ]}
          />
          <View
            style={[
              styles.dot,
              { backgroundColor: accent, left: size / 2 - 3, top: size / 2 - 3 },
            ]}
          />
        </>
      );
      break;
    }
    case 'linen':
      print = [0.3, 0.55, 0.8].map((at) => (
        <View
          key={at}
          style={[styles.line, styles.soft, { backgroundColor: accent, top: size * at, left: 0, right: 0, height: 1 }]}
        />
      ));
      break;
    case 'plaster':
      print = (
        <View
          style={[
            styles.cloud,
            { backgroundColor: accent, width: size * 0.8, height: size * 0.6, borderRadius: size, left: -size * 0.1 },
          ]}
        />
      );
      break;
    default:
      break;
  }

  return (
    <View style={[styles.swatch, { backgroundColor: swatch, width: size, height: size }]}>{print}</View>
  );
};

const styles = StyleSheet.create({
  swatch: {
    borderColor: theme.border,
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
  },
  line: {
    position: 'absolute',
  },
  soft: {
    opacity: 0.7,
  },
  brickRow: {
    left: 0,
    position: 'absolute',
    right: 0,
  },
  brick: {
    borderWidth: 1,
    position: 'absolute',
    top: 0,
  },
  diamond: {
    borderWidth: 2,
    position: 'absolute',
    transform: [{ rotate: '45deg' }],
  },
  dot: {
    borderRadius: 3,
    height: 6,
    position: 'absolute',
    width: 6,
  },
  cloud: {
    opacity: 0.55,
    position: 'absolute',
    top: '30%',
  },
});

export default PatternSwatch;
