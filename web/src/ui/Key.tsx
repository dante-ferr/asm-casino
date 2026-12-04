import { hold, unlockAudio } from '../sim/store';

export const CAPS = [
  { label: 'A', cap: '#ff86a6', side: '#b64a69' },
  { label: 'B', cap: '#6fd3c4', side: '#2f8a7d' },
  { label: 'Select', cap: '#ffd25e', side: '#b7871f' },
];

/** Press-and-hold handlers shared by every drawing of a push button. */
export function keyHandlers(key: number) {
  return {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      void unlockAudio();
      hold(key, 'pointer', true);
    },
    onPointerUp: () => hold(key, 'pointer', false),
    onLostPointerCapture: () => hold(key, 'pointer', false),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.repeat || (e.key !== ' ' && e.key !== 'Enter')) return;
      e.preventDefault();
      e.stopPropagation();
      void unlockAudio();
      hold(key, 'focus', true);
    },
    onKeyUp: (e: React.KeyboardEvent) => (e.key === ' ' || e.key === 'Enter') && hold(key, 'focus', false),
    onBlur: () => hold(key, 'focus', false),
  };
}
