import {
  isARSupportedOnDevice,
  ViroAmbientLight,
  ViroARPlane,
  ViroARScene,
  ViroARSceneNavigator,
  ViroDirectionalLight,
  ViroMaterials,
  ViroPolygon,
  ViroQuad,
  type ViroAnchor,
} from '@reactvision/react-viro';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { planeFromAnchor, type DetectedPlane, type SurfaceKind } from '../../ar/roomScan';

export interface SurfaceMaterial {
  /** Stable id (the product id) used to name the registered Viro material. */
  key: string;
  albedoUrl: string | null;
  normalUrl: string | null;
  roughnessUrl: string | null;
  /** Shown instead of the albedo map when the product has no textures. */
  color: string;
}

export type ARSupport = 'checking' | 'supported' | 'unsupported';

export const useARSupport = (): ARSupport => {
  const [support, setSupport] = useState<ARSupport>('checking');
  useEffect(() => {
    let active = true;
    isARSupportedOnDevice()
      .then((result) => {
        if (active) {
          setSupport(result.isARSupported ? 'supported' : 'unsupported');
        }
      })
      .catch(() => {
        if (active) {
          setSupport('unsupported');
        }
      });
    return () => {
      active = false;
    };
  }, []);
  return support;
};

const registered = new Set<string>();

/** Viro materials are global and named; texture vs flat colour use different names so a late albedo can replace the swatch. */
const materialNameFor = (material: SurfaceMaterial): string => {
  const name =
    material.albedoUrl !== null ? `surface-${material.key}-tex` : `surface-${material.key}`;
  if (!registered.has(name)) {
    ViroMaterials.createMaterials({
      [name]: {
        lightingModel: 'PBR',
        wrapS: 'Repeat',
        wrapT: 'Repeat',
        roughness: 0.8,
        metalness: 0,
        ...(material.albedoUrl !== null
          ? { diffuseTexture: { uri: material.albedoUrl } }
          : { diffuseColor: material.color }),
        ...(material.normalUrl !== null ? { normalTexture: { uri: material.normalUrl } } : {}),
        ...(material.roughnessUrl !== null ? { roughnessTexture: { uri: material.roughnessUrl } } : {}),
      },
    });
    registered.add(name);
  }
  return name;
};

/** Texture repeats once per meter, matching the 100 × 100 cm tiles in the catalog. */
const tiling = (plane: DetectedPlane): [number, number, number, number] => [
  0,
  0,
  Math.max(plane.width, 0.01),
  Math.max(plane.height, 0.01),
];

type SceneContextValue = {
  planes: readonly DetectedPlane[];
  activeKind: SurfaceKind | null;
  materialName: string | null;
  onAnchor: (anchor: ViroAnchor) => void;
  onAnchorRemoved: (anchor?: ViroAnchor) => void;
};

const SceneContext = createContext<SceneContextValue | null>(null);

const RoomScanScene = () => {
  const scene = useContext(SceneContext);
  if (scene === null) {
    throw new Error('RoomScanScene must be rendered by RoomScanView');
  }
  const { planes, activeKind, materialName, onAnchor, onAnchorRemoved } = scene;

  return (
    <ViroARScene
      anchorDetectionTypes={['PlanesHorizontal', 'PlanesVertical']}
      onAnchorFound={onAnchor}
      onAnchorUpdated={onAnchor}
      onAnchorRemoved={onAnchorRemoved}
    >
      <ViroAmbientLight color="#ffffff" intensity={300} />
      <ViroDirectionalLight color="#ffffff" direction={[0, -1, -0.3]} intensity={600} />
      {materialName === null
        ? null
        : planes
            .filter((plane) => plane.kind === activeKind)
            .map((plane) => (
              <ViroARPlane key={plane.anchorId} anchorId={plane.anchorId}>
                {plane.outline.length >= 3 ? (
                  <ViroPolygon
                    vertices={plane.outline.map(([x, z]) => [x, z])}
                    holes={[]}
                    position={[0, 0, 0]}
                    rotation={[-90, 0, 0]}
                    uvCoordinates={tiling(plane)}
                    materials={[materialName]}
                  />
                ) : (
                  <ViroQuad
                    position={[0, 0, 0]}
                    rotation={[-90, 0, 0]}
                    width={plane.width}
                    height={plane.height}
                    uvCoordinates={tiling(plane)}
                    materials={[materialName]}
                  />
                )}
              </ViroARPlane>
            ))}
    </ViroARScene>
  );
};

type RoomScanViewProps = {
  /** Which planes get the material: walls for wallpaper, floor for flooring. */
  activeKind: SurfaceKind | null;
  material: SurfaceMaterial | null;
  onPlanesChange: (planes: DetectedPlane[]) => void;
};

/** Updates smaller than this are ignored so ARCore's per-frame refinements don't re-render React. */
const MIN_AREA_CHANGE_SQM = 0.05;

const RoomScanView = ({ activeKind, material, onPlanesChange }: RoomScanViewProps) => {
  const planesRef = useRef(new Map<string, DetectedPlane>());
  const [planes, setPlanes] = useState<readonly DetectedPlane[]>([]);

  const publish = useCallback(() => {
    const next = [...planesRef.current.values()];
    setPlanes(next);
    onPlanesChange(next);
  }, [onPlanesChange]);

  const onAnchor = useCallback(
    (anchor: ViroAnchor) => {
      const plane = planeFromAnchor(anchor);
      const known = planesRef.current.get(anchor.anchorId);
      if (plane === null) {
        if (known !== undefined) {
          planesRef.current.delete(anchor.anchorId);
          publish();
        }
        return;
      }
      if (
        known !== undefined &&
        known.kind === plane.kind &&
        Math.abs(known.areaSqm - plane.areaSqm) < MIN_AREA_CHANGE_SQM
      ) {
        return;
      }
      planesRef.current.set(anchor.anchorId, plane);
      publish();
    },
    [publish],
  );

  const onAnchorRemoved = useCallback(
    (anchor?: ViroAnchor) => {
      if (anchor !== undefined && planesRef.current.delete(anchor.anchorId)) {
        publish();
      }
    },
    [publish],
  );

  const materialName = material === null ? null : materialNameFor(material);

  const scene = useMemo<SceneContextValue>(
    () => ({ planes, activeKind, materialName, onAnchor, onAnchorRemoved }),
    [planes, activeKind, materialName, onAnchor, onAnchorRemoved],
  );

  return (
    <SceneContext.Provider value={scene}>
      <ViroARSceneNavigator
        autofocus
        initialScene={{ scene: RoomScanScene }}
        style={StyleSheet.absoluteFill}
      />
    </SceneContext.Provider>
  );
};

export default RoomScanView;
