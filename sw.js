// オフラインでも遊べるようにするService Worker
const CACHE = 'natsu-kona-v1';
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.165.0/build/three.module.js';
const FILES = ['./', 'natchan-kona.png', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', THREE_URL];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('natsu-kona-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// 同じドメインの別アプリの保存データを読まないよう、自分のキャッシュだけを見る
const load = async (req, opt) => (await caches.open(CACHE)).match(req, opt);
async function save(req, res) {
  if (res.ok || res.type === 'opaque') await (await caches.open(CACHE)).put(req, res.clone());
  return res;
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith('http')) return;
  const own = new URL(req.url).origin === location.origin;
  e.respondWith((async () => {
    // 外部の部品（three.js・フォント）は変わらないので、保存ずみを優先
    if (!own) return (await load(req)) || save(req, await fetch(req));
    // ゲーム本体は最新を優先し、オフラインのときだけ保存ずみを使う
    try { return await save(req, await fetch(req)); }
    catch (err) {
      const hit = await load(req, { ignoreSearch: true }) || (req.mode === 'navigate' && await load('./'));
      if (hit) return hit;
      throw err;
    }
  })());
});
