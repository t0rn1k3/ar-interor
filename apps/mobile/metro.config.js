const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.assetExts.push('glb');

// three's CJS build calls Node's process.emitWarning, which crashes on React Native.
const threeModulePath = require.resolve('three').replace(/three\.cjs$/, 'three.module.js');

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'three') {
    return { type: 'sourceFile', filePath: threeModulePath };
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
