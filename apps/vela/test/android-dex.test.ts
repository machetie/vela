import { expect, test } from 'bun:test';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { withKeepAliveDensity } = require('../plugins/android-dex.js') as { withKeepAliveDensity(items?: { $: Record<string, string> }[]): { $: Record<string, string> }[] };

test('adds the Samsung keep-alive density entry beside existing meta-data', () => {
  const other = { $: { 'android:name': 'other', 'android:value': 'x' } };
  expect(withKeepAliveDensity([other])).toEqual([other, { $: { 'android:name': 'com.samsung.android.keepalive.density', 'android:value': 'true' } }]);
  expect(withKeepAliveDensity(undefined)).toHaveLength(1);
});

test('is idempotent', () => {
  const once = withKeepAliveDensity([]);
  expect(withKeepAliveDensity(once)).toBe(once);
});
