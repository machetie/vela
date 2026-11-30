// Samsung DeX runs the activity on another display (its own density) while React Native sizes text from a
// process-wide copy of the display metrics, set from the application context and the default display
// (DisplayMetricsHolder.initDisplayMetrics). Yoga's point scale comes from the activity's resources
// instead (ReactSurfaceImpl.updateLayoutSpecs). On a second display the two disagree: glyphs are
// sized in one density and their boxes in the other, so text overflows its box. The activity
// re-seeds the holder from itself, at start and on every configuration change, so both read one density.
const { withMainActivity } = require('expo/config-plugins');

const MARKER = '  // Vela: React Native sizes text from this activity\'s display metrics';

/** MainActivity's source with the display-metrics sync added, once. Pure: tested in test/android-display-metrics.test.ts. */
function withDisplayMetricsSync(contents) {
  if (contents.includes(MARKER)) return contents;
  const superCreate = /^(\s*)super\.onCreate\([^)]*\)\s*$/m;
  if (!superCreate.test(contents)) throw new Error('MainActivity.onCreate has no super.onCreate call');
  if (!contents.includes('class MainActivity : ReactActivity() {')) throw new Error('MainActivity is not the expected ReactActivity class');
  const code = `${MARKER}
  override fun onConfigurationChanged(newConfig: android.content.res.Configuration) {
    super.onConfigurationChanged(newConfig)
    com.facebook.react.uimanager.DisplayMetricsHolder.initDisplayMetrics(this)
  }
`;
  return contents
    .replace('class MainActivity : ReactActivity() {', 'class MainActivity : ReactActivity() {\n' + code)
    .replace(superCreate, match => `${match}\n    com.facebook.react.uimanager.DisplayMetricsHolder.initDisplayMetrics(this)`);
}

function withAndroidDisplayMetrics(config) {
  return withMainActivity(config, mod => {
    if (mod.modResults.language !== 'kt') throw new Error('Display metrics sync requires a Kotlin MainActivity');
    mod.modResults.contents = withDisplayMetricsSync(mod.modResults.contents);
    return mod;
  });
}

module.exports = withAndroidDisplayMetrics;
module.exports.withDisplayMetricsSync = withDisplayMetricsSync;
