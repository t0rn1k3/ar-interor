import './textDecoderPolyfill';
import { Asset } from 'expo-asset';
import { File, Paths } from 'expo-file-system';
import { copyAsync } from 'expo-file-system/legacy';
import type { Group } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * Android release builds resolve bundled assets to a resource name with no URI
 * scheme, which only the legacy API can copy out into a readable file.
 */
const readableUri = async (asset: Asset): Promise<string> => {
  const uri = asset.localUri ?? asset.uri;
  if (uri.includes(':')) {
    return uri;
  }
  const target = new File(Paths.cache, `ExponentAsset-${asset.hash ?? asset.name}.${asset.type}`);
  await copyAsync({ from: uri, to: target.uri });
  return target.uri;
};

const parse = async (assetModule: number): Promise<Group> => {
  const asset = await Asset.fromModule(assetModule).downloadAsync();
  const buffer = await new File(await readableUri(asset)).arrayBuffer();
  const gltf = await new GLTFLoader().parseAsync(buffer, '');
  return gltf.scene;
};

const loaded = new Map<number, Promise<Group>>();

/**
 * Loads a `.glb` bundled with the app (an `import model from './x.glb'` value).
 * Each file is parsed once; callers get their own clone, because a three.js
 * object can only belong to one scene at a time.
 */
export const loadBundledGlb = async (assetModule: number): Promise<Group> => {
  let scene = loaded.get(assetModule);
  if (scene === undefined) {
    scene = parse(assetModule);
    loaded.set(assetModule, scene);
    scene.catch(() => loaded.delete(assetModule));
  }
  return (await scene).clone(true);
};
