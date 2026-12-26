// Local continuation of prepared scouting data. Never an authentication/role source.
export const OFFLINE_ACCESS_KEY = 'g3-competition-local-access-v1';
export const OFFLINE_ACCESS_TTL = 7 * 24 * 60 * 60 * 1000;
export type OfflineCompetitionAccess = { memberId: string; name: string; eventId: string; preparedAt: number; authKey: string };
export function readOfflineAccess(storage: Storage = localStorage, now = Date.now()): OfflineCompetitionAccess | null {
  try {
    const value = JSON.parse(storage.getItem(OFFLINE_ACCESS_KEY) || 'null');
    if (!value || typeof value.memberId !== 'string' || !value.memberId || typeof value.name !== 'string' || !value.name || typeof value.eventId !== 'string' || !value.eventId || typeof value.authKey !== 'string') return null;
    if (!Number.isFinite(value.preparedAt) || now < value.preparedAt || now - value.preparedAt > OFFLINE_ACCESS_TTL) return null;
    const session = JSON.parse(storage.getItem(value.authKey) || 'null');
    return session?.user?.id === value.memberId ? value : null;
  } catch { return null; }
}
export function clearOfflineAccess() { localStorage.removeItem(OFFLINE_ACCESS_KEY); window.dispatchEvent(new Event('g3-offline-access')); }
export function saveOfflineAccess(value: OfflineCompetitionAccess) {
  localStorage.setItem(OFFLINE_ACCESS_KEY, JSON.stringify(value));
  if (!readOfflineAccess()) { clearOfflineAccess(); throw new Error('Offline identity could not be saved'); }
  window.dispatchEvent(new Event('g3-offline-access'));
}

export async function prepareBrowserShell() {
  if (!('serviceWorker' in navigator) || !('caches' in window)) throw new Error('Offline browser storage unavailable');
  await navigator.serviceWorker.register('/sw.js');
  await Promise.race([navigator.serviceWorker.ready, new Promise((_, reject) => setTimeout(() => reject(new Error('Offline shell not ready')), 15000))]);
  const manifestResponse = await fetch('/offline-shell.json', { cache: 'no-store' });
  if (!manifestResponse.ok) throw new Error('Offline shell manifest unavailable');
  const manifest: { files: string[] } = await manifestResponse.json();
  const response = await fetch('/index.html', { cache: 'no-store' });
  if (!response.ok) throw new Error('Offline page unavailable');
  const html = await response.clone().text();
  const currentEntry = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.getAttribute('src');
  if (!currentEntry || !html.includes(currentEntry) || !manifest.files.includes(currentEntry)) throw new Error('App updated; reload while online and prepare again');
  const cache = await caches.open('g3-team-hub-shell-v3');
  const verified=await Promise.all(manifest.files.map(async path=>{
    if(!/^\/assets\/[a-zA-Z0-9_./-]+$/.test(path)||path.includes('..'))throw new Error('Invalid offline path');
    const file=await fetch(path,{cache:'no-store'});
    const type=(file.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase();
    if(!file.ok||type==='text/html'||(path.endsWith('.js')&&!/^(application|text)\/(javascript|ecmascript)$/.test(type))||(path.endsWith('.css')&&type!=='text/css'))throw new Error('Offline file unavailable');
    return {path,file};
  }));
  await Promise.all(verified.map(({path,file})=>cache.put(path,file)));
  await cache.put('/index.html', response);
  for (const path of manifest.files) if (!(await cache.match(path))) throw new Error('Offline asset missing');
  // Best effort: browsers may decline persistent storage. Never delete unsent data.
  await navigator.storage?.persist?.().catch(() => false);
}
