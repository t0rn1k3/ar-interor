import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { SurfacePattern } from '../../data/surfaceProducts';
import { theme } from '../../theme/theme';

type PatternSwatchProps = {
  swatch: string;
  pattern: SurfacePattern | null;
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
    case 'plank': {
      const rows = 4;
      const rowH = size / rows;
      print = Array.from({ length: rows }, (_, row) => (
        <View
          key={row}
          style={[
            styles.joint,
            {
              borderColor: accent,
              top: row * rowH,
              left: 0,
              right: 0,
              height: rowH,
            },
          ]}
        >
          {[0, 1].map((column) => (
            <View
              key={column}
              style={[
                styles.joint,
                {
                  borderColor: accent,
                  borderBottomWidth: 0,
                  borderTopWidth: 0,
                  left: column * (size / 2) + (row % 2 === 0 ? 0 : size * 0.18),
                  width: size / 2,
                  top: 0,
                  bottom: 0,
                },
              ]}
            />
          ))}
        </View>
      ));
      break;
    }
    case 'herringbone': {
      const boardW = size * 0.28;
      const boardH = size * 0.42;
      print = [
        { left: size * 0.08, top: size * 0.12, rotate: '45deg' },
        { left: size * 0.38, top: size * 0.12, rotate: '-45deg' },
        { left: size * 0.08, top: size * 0.48, rotate: '45deg' },
        { left: size * 0.38, top: size * 0.48, rotate: '-45deg' },
      ].map((board, index) => (
        <View
          key={index}
          style={[
            styles.joint,
            {
              borderColor: accent,
              width: boardW,
              height: boardH,
              left: board.left,
              top: board.top,
              transform: [{ rotate: board.rotate }],
            },
          ]}
        />
      ));
      break;
    }
    case 'chevron': {
      const armW = size * 0.42;
      const armH = size * 0.22;
      print = [0, 1, 2].map((row) => (
        <View key={row} style={[styles.chevronRow, { top: size * (0.12 + row * 0.28) }]}>
          <View
            style={[
              styles.joint,
              {
                borderColor: accent,
                width: armW,
                height: armH,
                left: size * 0.06,
                transform: [{ rotate: '28deg' }],
              },
            ]}
          />
          <View
            style={[
              styles.joint,
              {
                borderColor: accent,
                width: armW,
                height: armH,
                left: size * 0.52,
                transform: [{ rotate: '-28deg' }],
              },
            ]}
          />
        </View>
      ));
      break;
    }
    case 'basketweave': {
      const cell = size / 2;
      print = [0, 1].map((row) =>
        [0, 1].map((column) => {
          const horizontal = (row + column) % 2 === 0;
          return (
            <View
              key={`${row}-${column}`}
              style={[styles.weaveCell, { left: column * cell, top: row * cell, width: cell, height: cell }]}
            >
              {[0.33, 0.66].map((at) => (
                <View
                  key={at}
                  style={[
                    styles.line,
                    {
                      backgroundColor: accent,
                      opacity: 0.85,
                      ...(horizontal
                        ? { top: cell * at - 0.5, left: 1, right: 1, height: 1 }
                        : { left: cell * at - 0.5, top: 1, bottom: 1, width: 1 }),
                    },
                  ]}
                />
              ))}
              <View style={[styles.joint, StyleSheet.absoluteFill, { borderColor: accent }]} />
            </View>
          );
        }),
      );
      break;
    }
    case 'tile': {
      const cells = 2;
      const cell = size / cells;
      print = Array.from({ length: cells * cells }, (_, index) => {
        const row = Math.floor(index / cells);
        const column = index % cells;
        return (
          <View
            key={index}
            style={[
              styles.joint,
              {
                borderColor: accent,
                borderWidth: 2,
                left: column * cell,
                top: row * cell,
                width: cell,
                height: cell,
              },
            ]}
          />
        );
      });
      break;
    }
    case 'marble':
      print = (
        <>
          <View
            style={[
              styles.joint,
              {
                borderColor: accent,
                borderWidth: 2,
                left: 0,
                top: 0,
                right: 0,
                bottom: 0,
              },
            ]}
          />
          {[
            { left: size * 0.1, top: size * 0.25, width: size * 0.7, rotate: '-18deg' },
            { left: size * 0.2, top: size * 0.55, width: size * 0.55, rotate: '12deg' },
            { left: size * 0.35, top: size * 0.78, width: size * 0.4, rotate: '-8deg' },
          ].map((vein, index) => (
            <View
              key={index}
              style={[
                styles.line,
                styles.soft,
                {
                  backgroundColor: accent,
                  left: vein.left,
                  top: vein.top,
                  width: vein.width,
                  height: 1.5,
                  transform: [{ rotate: vein.rotate }],
                },
              ]}
            />
          ))}
        </>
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
  joint: {
    borderWidth: 1,
    position: 'absolute',
  },
  chevronRow: {
    height: 1,
    left: 0,
    position: 'absolute',
    right: 0,
  },
  weaveCell: {
    overflow: 'hidden',
    position: 'absolute',
  },
});

export default PatternSwatch;
