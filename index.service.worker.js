// Don't Wipe web build: network-first service worker, from Combo Fighter.
// Godot's own worker serves the cached game first, so phones would keep running
// an old version after a release. tools/release.ps1 copies this file over it on
// every release. It always asks the server for the newest files (cheap when
// nothing changed) and only uses the cache when offline.
//
// Different from Combo Fighter's: every game on jiewh1.github.io shares one
// browser cache storage. So this worker only ever deletes caches whose name
// starts with this game's own PREFIX, never another game's.
const PREFIX = 'dont-wipe-';
const CACHE = PREFIX + 'net-first';
// Stored right after the first visit, so the game works offline from then on.
// The browser has just downloaded these, so this normally costs no extra data.
const FILES = ['index.html', 'index.js', 'index.pck', 'index.wasm', 'index.png', 'index.icon.png',
	'index.apple-touch-icon.png', 'index.manifest.json', 'index.audio.worklet.js', 'index.audio.position.worklet.js'];

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
	event.waitUntil((async () => {
		for (const key of await caches.keys()) {
			if (key.startsWith(PREFIX) && key !== CACHE) {
				await caches.delete(key);
			}
		}
		await self.clients.claim();
		const cache = await caches.open(CACHE);
		await Promise.allSettled(FILES.map((file) => cache.add(file)));
	})());
});

self.addEventListener('fetch', (event) => {
	const req = event.request;
	if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) {
		return;
	}
	event.respondWith((async () => {
		const cache = await caches.open(CACHE);
		try {
			const res = await fetch(req, { cache: 'no-cache' });
			if (res.ok) {
				cache.put(req, res.clone());
			}
			return res;
		} catch (e) {
			const cached = await cache.match(req, { ignoreSearch: true });
			if (cached) {
				return cached;
			}
			throw e;
		}
	})());
});
