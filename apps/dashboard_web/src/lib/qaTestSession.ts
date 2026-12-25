export const QA_AUTH_KEY = 'g3-qa-auth';
export const QA_META_KEY = 'g3-qa-test';
export type QaTestSession = { id: string; targetId: string; displayName: string; role: string; expiresAt: string };
// Supabase also uses storageKey as its BroadcastChannel name, even with tab-local storage.
export function qaStorageKey(test: QaTestSession) {
  if (!test?.id || typeof test.id !== 'string') throw new Error('Missing QA session ID');
  return QA_AUTH_KEY + ':' + test.id;
}
export function migrateQaStorage(test: QaTestSession, storage: Storage) {
  const key = qaStorageKey(test);
  const old = storage.getItem(QA_AUTH_KEY);
  if (old === null) return;
  let owner: unknown;
  try { owner = JSON.parse(old)?.user?.id; } catch { /* Discard malformed legacy QA data only. */ }
  if (test.targetId && storage.getItem(key) === null && owner === test.targetId) {
    storage.setItem(key, old);
  }
  storage.removeItem(QA_AUTH_KEY);
}
export function getQaTestSession(): QaTestSession | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(QA_META_KEY) || 'null');
    return value && typeof value.id === 'string' && value.id && typeof value.targetId === 'string' && value.targetId && Number.isFinite(Date.parse(value.expiresAt)) ? value : null;
  } catch { return null; }
}
