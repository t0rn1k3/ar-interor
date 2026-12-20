import { Canvas } from '@react-three/fiber/native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import type { Group } from 'three';
import { useI18n } from '../../i18n/I18nProvider';
import { loadBundledGlb } from '../../three/loadGlb';
import { theme } from '../../theme/theme';

type FurnitureModelViewProps = {
  assetModule: number;
  title: string;
  scale: number;
  /** Degrees around the vertical axis, as set by FurnitureControls. */
  rotation: number;
};

type ModelState =
  | { status: 'loading' }
  | { status: 'ready'; scene: Group }
  | { status: 'error' };

const FurnitureModelView = ({ assetModule, title, scale, rotation }: FurnitureModelViewProps) => {
  const { t } = useI18n();
  const [model, setModel] = useState<ModelState>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    setModel({ status: 'loading' });
    loadBundledGlb(assetModule)
      .then((scene) => {
        if (active) {
          setModel({ status: 'ready', scene });
        }
      })
      .catch((error: unknown) => {
        console.warn('Could not load the furniture model', error);
        if (active) {
          setModel({ status: 'error' });
        }
      });
    return () => {
      active = false;
    };
  }, [assetModule]);

  return (
    <View pointerEvents="none" style={styles.layer}>
      <Canvas
        style={styles.canvas}
        camera={{ position: [0, 1.5, 3.4], fov: 50 }}
        onCreated={({ gl, camera }) => {
          gl.setClearColor(0x000000, 0);
          camera.lookAt(0, 0.35, 0);
        }}
      >
        <ambientLight intensity={0.8} />
        <directionalLight position={[2, 4, 3]} intensity={1.8} />
        {model.status === 'ready' ? (
          <group scale={scale} rotation={[0, (rotation * Math.PI) / 180, 0]}>
            <primitive object={model.scene} />
          </group>
        ) : null}
      </Canvas>

      <View style={styles.caption}>
        {model.status === 'loading' ? <ActivityIndicator color={theme.primary} /> : null}
        <Text style={styles.captionTitle}>{title}</Text>
        <Text style={styles.captionMeta}>
          {model.status === 'error'
            ? t('furniture.loadFailed')
            : t('furniture.sample', { scale: scale.toFixed(1), rotation })}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  layer: {
    height: '48%',
    left: 0,
    position: 'absolute',
    right: 0,
    top: 64,
  },
  canvas: {
    flex: 1,
  },
  caption: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: 'rgba(248, 247, 244, 0.88)',
    borderColor: 'rgba(255, 255, 255, 0.85)',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  captionTitle: {
    color: theme.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  captionMeta: {
    color: theme.textSecondary,
    marginTop: 2,
  },
});

export default FurnitureModelView;
