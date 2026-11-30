// Samsung DeX: asks the system to keep the app running, at its own density, when the user docks or
// undocks instead of restarting it (issue #88). The activity handles the configuration changes
// itself (plugins/android-config-changes.js); this is the Samsung opt-in that goes with them.
const { withAndroidManifest } = require('expo/config-plugins');

const KEEPALIVE_DENSITY = 'com.samsung.android.keepalive.density';

/** Adds the keep-alive entry to `<application>`'s meta-data list, once. Returns the new list. */
function withKeepAliveDensity(metaData = []) {
  if (metaData.some(item => item.$['android:name'] === KEEPALIVE_DENSITY)) return metaData;
  return [...metaData, { $: { 'android:name': KEEPALIVE_DENSITY, 'android:value': 'true' } }];
}

function withAndroidDex(config) {
  return withAndroidManifest(config, mod => {
    const application = mod.modResults.manifest.application?.[0];
    if (!application) throw new Error('DeX needs the <application> declaration');
    application['meta-data'] = withKeepAliveDensity(application['meta-data']);
    return mod;
  });
}

module.exports = withAndroidDex;
module.exports.withKeepAliveDensity = withKeepAliveDensity;
