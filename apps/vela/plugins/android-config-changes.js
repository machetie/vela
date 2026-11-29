// Configuration changes the activity handles itself instead of being relaunched. A relaunch rebuilds
// the whole React tree (playback stops, the page and its focus reset), and briefly runs two roots at
// once (issue #76). None of the changes below needs a rebuilt tree:
// - navigation: a TV remote or game pad connecting or disconnecting (a Shield remote reconnecting
//   after it sleeps);
// - colorMode: the display's wide-colour or HDR mode, which a TV switches with its display mode;
// - density, keyboard, keyboardHidden, uiMode: Samsung DeX docking and undocking, which changes the
//   display density, attaches a keyboard and switches to desk mode (issue #88). React Native reads
//   density and window sizes live (Dimensions and PixelRatio events), so they are handled in-process;
// - fontScale: the system text size slider; Text and the resolver pick up the new scale live.
// Locale still relaunches the activity: that should rebuild the interface.
const { withAndroidManifest } = require('expo/config-plugins');

const CONFIG_CHANGES = ['navigation', 'colorMode', 'density', 'keyboard', 'keyboardHidden', 'uiMode', 'fontScale'];

/** The activity's `android:configChanges` value with `changes` added, keeping existing entries and order. */
function withConfigChanges(value, changes = CONFIG_CHANGES) {
  const set = new Set((value ?? '').split('|').filter(Boolean));
  for (const change of changes) set.add(change);
  return [...set].join('|');
}

function withAndroidConfigChanges(config) {
  return withAndroidManifest(config, mod => {
    const application = mod.modResults.manifest.application?.[0];
    const activity = application?.activity?.find(item => item.$['android:name'] === '.MainActivity');
    if (!activity) throw new Error('Config changes need the .MainActivity declaration');
    activity.$['android:configChanges'] = withConfigChanges(activity.$['android:configChanges']);
    return mod;
  });
}

module.exports = withAndroidConfigChanges;
module.exports.withConfigChanges = withConfigChanges;
