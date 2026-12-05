import { flushSync } from 'react-dom';

export function withViewTransition(update: () => void) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { finished: Promise<void> };
  };
  if (typeof doc.startViewTransition !== 'function' || reduce) {
    update();
    return;
  }
  doc.startViewTransition(() => flushSync(update));
}
