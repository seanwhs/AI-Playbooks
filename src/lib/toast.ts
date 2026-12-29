// Tiny app-wide toast bus. UI-safe in non-DOM/test environments.

type Listener = (message: string) => void;
const listeners = new Set<Listener>();

export function toast(message: string): void {
  for (const l of listeners) l(message);
}

export function subscribeToasts(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
