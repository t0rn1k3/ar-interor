const { getDefaultConfig } = require('expo/metro-config');

// Phone wall-finding talks to this worker. Start it with the bundler so a
// forgotten `python main.py` does not look like a Wi-Fi failure.
if (process.argv.includes('start')) {
  require('./scripts/ensureAiWorker');
}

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
