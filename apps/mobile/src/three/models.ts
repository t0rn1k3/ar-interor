import sampleSofa from '../../assets/models/sample-sofa.glb';
import type { Product } from '@ar-interior/shared-types';

/**
 * Seeded `model_3d_url`s point at example.com, so every furniture piece is
 * shown with the bundled sample until real models are hosted.
 */
export const bundledModelFor = (product: Product): number | null =>
  product.unit_type === 'piece' ? sampleSofa : null;
