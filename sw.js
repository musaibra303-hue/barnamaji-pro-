const PREFIX='barnamaji-pro-';
const CACHE=PREFIX+'2026-12-10-v16';
const FILES=["./", "index.html", "assets/pro.css?v=13", "assets/technique.js?v=3", "assets/motion.js?v=10", "assets/interface.js?v=1", "manifest.webmanifest", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "fonts/cairo-arabic-400-normal.woff2", "fonts/cairo-arabic-600-normal.woff2", "fonts/cairo-arabic-800-normal.woff2", "fonts/cairo-latin-400-normal.woff2", "fonts/cairo-latin-600-normal.woff2", "fonts/cairo-latin-800-normal.woff2", "fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2", "fonts/ibm-plex-sans-arabic-arabic-600-normal.woff2", "fonts/ibm-plex-sans-arabic-latin-400-normal.woff2", "fonts/ibm-plex-sans-arabic-latin-600-normal.woff2", "gym/01-cybex-rotary-calf.jpg", "gym/02-cybex-standing-calf.jpg", "gym/03-hip-abd-add-combo.jpg", "gym/04-bodytone-leg-extension.jpg", "gym/05-bodytone-leg-press.jpg", "gym/05b-bodytone-leg-press-full.jpg", "gym/06-plate-loaded-chest-supported-row.jpg", "gym/07-plate-loaded-iso-press.jpg", "gym/08b-g-lateral-raise-plate-loaded-front.jpg", "gym/09-strange-strength-deltoid-raise.jpg", "gym/10-realleader-leg-extension-placard.jpg", "gym/11-realleader-prone-leg-curl.jpg", "gym/12-bodytone-chest-press.jpg", "gym/13-bodytone-pec-fly-rear-delt.jpg", "gym/17-fox-multifunction-press.jpg", "gym/20-bodytone-biceps-curl.jpg", "gym/21-strange-strength-shoulder-press.jpg", "gym/22-strange-strength-seated-cable-row.jpg", "gym/23-cable-crossover-adjustable.jpg", "gym/24-dyton-multistation-rope.jpg", "gym/27-hoist-power-tower-side.jpg", "gym/28-hoist-power-tower-front.jpg", "gym/29-45deg-back-extension.jpg", "gym/30-chest-supported-lever-row.jpg", "gym/31-plate-loaded-lateral-raise-likely.jpg", "gym/32-nautilus-chin-dip-assist-placard.jpg", "gym/32b-nautilus-chin-dip-assist.jpg", "gym/35-dual-cable-cross-placard-attachments.jpg", "gym/37-dual-cable-cross-functional.jpg", "gym/39-smith-machine-adjustable-bench.jpg", "gym/22c-seated-cable-row-crop.jpg", "gym/40-seated-cable-row-vhandle.jpg", "gym/41-strange-strength-dips-press.jpg", "gym/42-bodytone-shoulder-press.jpg", "gym/43-hoist-roc-abs.jpg"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||!u.href.startsWith(self.registration.scope))return;
  if(e.request.mode==='navigate'){
    e.respondWith(fetch(e.request).then(r=>{if(r.ok){const cp=r.clone();e.waitUntil(caches.open(CACHE).then(c=>c.put('index.html',cp)));}return r}).catch(()=>caches.open(CACHE).then(c=>c.match('index.html'))));
    return;
  }
  e.respondWith(caches.open(CACHE).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)));
});

