// Whether a native Android build is driven by touch or by a mouse. A phone is touch; Samsung DeX
// (or a tablet with a mouse) is a desktop with a pointer, which should get hover and double-click
// behaviour rather than the touch layouts (issue #88). Android reports no "mouse attached" fact to
// JS, so a mouse is known once it hovers something: the first hover (a pointer event whose type is
// `mouse`) flips a process-wide flag, and a touch afterwards flips it back. Web and TV never use it.
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { mouseSeen, notePointer, subscribe, usesTouch } from './pointer-state';

export { notePointer };

/** Native touch device (a phone or tablet in hand), re-rendering when a mouse appears or leaves. */
export function useNativeTouch(): boolean {
  const seen = useSyncExternalStore(subscribe, mouseSeen, () => false);
  return usesTouch(Platform.OS, Platform.isTV, seen);
}

/** Props for a View that tells the module a mouse is over it or a finger touched it. */
export const pointerProps = {
  onPointerEnter: (event: { nativeEvent: { pointerType?: string } }) => notePointer(event.nativeEvent.pointerType),
  onPointerDown: (event: { nativeEvent: { pointerType?: string } }) => notePointer(event.nativeEvent.pointerType),
};

