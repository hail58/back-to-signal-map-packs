// Metro loads this before any Expo start / export / EAS update bundling,
// so a fresh checkout auto-generates RipGo's 12 original demo WAV sounds
// instead of failing on missing audio assets.
const { ensureDemoSounds } = require('./scripts/ensure-demo-sounds.cjs');
ensureDemoSounds(__dirname);

const { getDefaultConfig } = require('expo/metro-config');
const config = getDefaultConfig(__dirname);
module.exports = config;
