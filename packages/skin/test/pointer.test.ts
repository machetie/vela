import { afterEach, expect, test } from 'bun:test';
import { notePointer, resetPointer, usesTouch } from '../src/pointer-state';

afterEach(resetPointer);

test('a phone is touch until a mouse is seen; web and TV never are', () => {
  expect(usesTouch('android', false, false)).toBe(true);
  expect(usesTouch('android', false, true)).toBe(false);
  expect(usesTouch('ios', false, false)).toBe(true);
  expect(usesTouch('web', false, false)).toBe(false);
  expect(usesTouch('android', true, false)).toBe(false);
});

test('notePointer ignores pen and unknown types', () => {
  expect(() => { notePointer('pen'); notePointer(undefined); notePointer('mouse'); notePointer('touch'); }).not.toThrow();
});
