// Stands in for Firestore in the browser. Documents live in the test process
// (see e2e/fixtures.ts), so that two browser contexts can share them.
type Doc = Record<string, unknown>;
type Listener = (snapshot: { data: () => Doc | undefined }) => void;

declare global {
  interface Window {
    cloudGet: (path: string) => Promise<Doc | null>;
    cloudSet: (path: string, value: Doc, merge: boolean) => Promise<void>;
  }
}

const cache = new Map<string, Doc | undefined>();
const listeners = new Map<string, Set<Listener>>();

const emit = (path: string) => {
  for (const listener of listeners.get(path) ?? []) listener({ data: () => structuredClone(cache.get(path)) });
};

// Writes made on another device.
window.addEventListener('cloud', (event) => {
  const { path, data } = (event as CustomEvent<{ path: string; data: Doc }>).detail;
  cache.set(path, data);
  emit(path);
});

export const initializeFirestore = () => ({});
export const persistentLocalCache = () => ({});
export const serverTimestamp = () => 0;
export const doc = (_db: unknown, collection: string, id: string) => `${collection}/${id}`;

export function onSnapshot(path: string, listener: Listener): () => void {
  const set = listeners.get(path) ?? new Set<Listener>();
  listeners.set(path, set.add(listener));
  void window.cloudGet(path).then((data) => {
    cache.set(path, data ?? undefined);
    emit(path);
  });
  return () => set.delete(listener);
}

export async function setDoc(path: string, value: Doc, options?: { merge: boolean }): Promise<void> {
  const next = JSON.parse(JSON.stringify({ ...(options?.merge ? cache.get(path) : {}), ...value })) as Doc;
  cache.set(path, next);
  emit(path); // like Firestore, the local listener sees the write straight away
  await window.cloudSet(path, value, options?.merge ?? false);
}
