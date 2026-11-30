import { expect, test } from 'bun:test';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { withDisplayMetricsSync } = require('../plugins/android-display-metrics.js') as { withDisplayMetricsSync(contents: string): string };

const ACTIVITY = `class MainActivity : ReactActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(null)
  }
}`;

test('re-seeds the display metrics from the activity at start and on configuration changes', () => {
  const out = withDisplayMetricsSync(ACTIVITY);
  expect(out).toContain('override fun onConfigurationChanged');
  expect(out.match(/DisplayMetricsHolder\.initDisplayMetrics\(this\)/g)).toHaveLength(2);
  expect(out.indexOf('super.onCreate(null)')).toBeLessThan(out.indexOf('initDisplayMetrics(this)\n  }\n}'));
});

test('is idempotent and refuses an activity it cannot place the sync in', () => {
  const once = withDisplayMetricsSync(ACTIVITY);
  expect(withDisplayMetricsSync(once)).toBe(once);
  expect(() => withDisplayMetricsSync('class MainActivity : ReactActivity() {}')).toThrow();
});
