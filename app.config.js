const path = require('path');

const mobileRoot = path.join(__dirname, 'apps', 'mobile');

// Expo loads .env from the project root. Starting here would otherwise skip apps/mobile/.env.
require('@expo/env').loadProjectEnv(mobileRoot, { silent: true, force: true });

const mobileConfig = require('./apps/mobile/app.json').expo;

const rebaseAsset = (assetPath) => {
  if (typeof assetPath !== 'string' || !assetPath.startsWith('./')) {
    return assetPath;
  }
  return `./apps/mobile/${assetPath.slice(2)}`;
};

const plugins = (mobileConfig.plugins ?? []).map((plugin) => {
  if (plugin === 'expo-router') {
    return ['expo-router', { root: './apps/mobile/src/app' }];
  }
  return plugin;
});

module.exports = {
  expo: {
    ...mobileConfig,
    icon: rebaseAsset(mobileConfig.icon),
    plugins,
    android: {
      ...mobileConfig.android,
      adaptiveIcon: mobileConfig.android?.adaptiveIcon
        ? {
            ...mobileConfig.android.adaptiveIcon,
            foregroundImage: rebaseAsset(mobileConfig.android.adaptiveIcon.foregroundImage),
            backgroundImage: rebaseAsset(mobileConfig.android.adaptiveIcon.backgroundImage),
            monochromeImage: rebaseAsset(mobileConfig.android.adaptiveIcon.monochromeImage),
          }
        : undefined,
    },
    web: {
      ...mobileConfig.web,
      favicon: rebaseAsset(mobileConfig.web?.favicon),
    },
    locales:
      mobileConfig.locales === undefined
        ? undefined
        : Object.fromEntries(
            Object.entries(mobileConfig.locales).map(([locale, filePath]) => [
              locale,
              rebaseAsset(filePath),
            ]),
          ),
  },
};
