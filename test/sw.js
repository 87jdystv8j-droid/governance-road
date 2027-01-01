/* B56 SW v2 更新策略:
   - 页面(navigation): 网络优先(2.5s超时回缓存) -> 新构建下次打开即生效, 不被旧缓存钉死; 弱网/断网回缓存秒开
   - 静态资源(头像/字体/动画): 缓存优先+后台更新
   - 缓存名含构建号, activate删旧缓存; 到期自毁不绕内部到期; expires.txt永走网络 */
const EXP = Date.parse('2027-01-01T08:57:10Z');
const CACHE = 'shitu-b56-central40-fix1of1';
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const ks = await caches.keys();
    await Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (Date.now() > EXP) {
    e.respondWith((async () => {
      await caches.delete(CACHE);
      await self.registration.unregister();
      return fetch(e.request);
    })());
    return;
  }
  if (url.pathname.endsWith('expires.txt')) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(e.request, { ignoreSearch: true });
    if (e.request.mode === 'navigate' || url.pathname.endsWith('/css/app.css')) { /* app.css与index同批网络优先,防新HTML+旧CSS */
      try {
        const net = await Promise.race([
          fetch(e.request),
          new Promise((_, rej) => setTimeout(() => rej(new Error('t')), 2500))
        ]);
        if (net && net.ok) c.put(e.request, net.clone());
        return net;
      } catch (err) { if (hit) return hit; throw err; }
    }
    const net = fetch(e.request).then(r => {
      if (r && r.ok) c.put(e.request, r.clone());
      return r;
    }).catch(() => hit);
    return hit || net;
  })());
});
