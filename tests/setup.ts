// Vitest setup: jsdom matchMedia polyfill with controllable
// prefers-reduced-motion state (used by Gate V10).

import { beforeEach } from 'vitest';

const mediaState = { reduced: false };

type MQL = {
  matches: boolean;
  media: string;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
  addListener: (listener: () => void) => void;
  removeListener: (listener: () => void) => void;
};

function createMatchMedia(): (query: string) => MQL {
  return (query: string): MQL => ({
    matches: query.includes('prefers-reduced-motion') ? mediaState.reduced : false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  });
}

/** Gate V10 helper: flip the reduced-motion preference before rendering. */
export function setReducedMotion(reduced: boolean): void {
  mediaState.reduced = reduced;
}

beforeEach(() => {
  mediaState.reduced = false;
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: createMatchMedia(),
  });
});
