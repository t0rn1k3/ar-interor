/** Metro bundles `.glb` files as assets and resolves an import to its asset module id. */
declare module '*.glb' {
  const assetModule: number;
  export default assetModule;
}
