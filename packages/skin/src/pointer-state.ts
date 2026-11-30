// Whether a native Android build is driven by touch or by a mouse. A phone is touch; Samsung DeX
// (or a tablet with a mouse) is a desktop with a pointer, which should get hover and double-click
// behaviour rather than the touch layouts (issue #88). Android reports no "mouse attached" fact to
// JS, so a mouse is known once it hovers something: the first hover (a pointer event whose type is
// `mouse`) flips a process-wide flag, and a touch afterwards flips it back. Web and TV never use it.
let mouse = false;
const listeners = new Set<() => void>();

export function mouseSeen(): boolean { return mouse; }

/** Records which kind of pointer was last seen (`pointerType` from a pointer or hover event). */
export function notePointer(pointerType: string | undefined): void {
  if (pointerType !== 'mouse' && pointerType !== 'touch') return;
  const next = pointerType === 'mouse';
  if (next === mouse) return;
  mouse = next;
  for (const listener of [...listeners]) listener();
}

/** Pure: is a device with this platform driven by touch, given whether a mouse was seen? Web is
 * decided by the caller's own viewport rule, and a TV has no touch. */
export function usesTouch(os: string, tv: boolean, mouseSeen: boolean): boolean {
  return os !== 'web' && !tv && !mouseSeen;
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Test only: forget what was seen. */
export function resetPointer(): void { mouse = false; }
