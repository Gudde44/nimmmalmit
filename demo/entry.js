'use strict';
// Browser-Demo von nimmmalmit: die echte App (src/) läuft komplett im Browser,
// mit sql.js statt SQLite-Datei. Daten bleiben nur im Browser des Besuchers.
const initSqlJs = window.initSqlJs; // aus sql-asm.js (eigene Datei, siehe index.html)
const { setSQL } = require('./shims/sqlite');
const { createApp } = require('../src/app');
const pricing = require('./gen/price-script');

const KEY = 'nimmmalmit-demo-db-v3';
const day = (n) => { const d = new Date(Date.now() + n * 864e5); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const $ = (s) => document.querySelector(s);
let ctx; // { app, db, market }

async function seed(market) {
  const rides = [
    ['Paul M.', 'Mannheim', 'Frankfurt, Erfurt, Leipzig', 'Berlin', 2, 'L', 'Kombi'],
    ['Sina K.', 'Köln', 'Dortmund, Bremen', 'Hamburg', 3, 'M', 'Golf'],
    ['Jonas R.', 'Stuttgart', 'Würzburg', 'Leipzig', 5, 'XL', 'Transporter'],
    ['Mia T.', 'München', 'Nürnberg', 'Berlin', 4, 'M', 'Kombi'],
    ['Ali D.', 'Frankfurt', '', 'Hamburg', 6, 'L', 'SUV'],
  ];
  // Vorlieben: Paul nimmt keine Möbel und Pflanzen, Sina will höchstens 25 km Umweg
  const PREFS = {
    'Paul M.': { prefs: 1, accepts: ['paket', 'essen', 'zerbrechlich', 'elektronik'] },
    'Sina K.': { prefs: 1, accepts: Object.keys(require('../src/geo').CATEGORIES), max_detour_km: '25' },
  };
  const rt = [];
  for (const [name, from_city, via, to_city, d, max_size, vehicle] of rides) {
    const prefs = PREFS[name] || {};
    const { ride } = await market.createRide({ name, email: `${name.split(' ')[0].toLowerCase()}@beispiel.de`, from_city, via, to_city, date: day(d), max_size, vehicle, agb: 1, ...prefs });
    rt.push(ride.token);
  }
  const reqs = [
    ['Anna B.', 'Frankfurt', 'Berlin', 0, 8, 'M', 'Weihnachtsbraten in Kühltasche'],
    ['Tom W.', 'Mannheim', 'Leipzig', 1, 7, 'L', 'Kinderwagen, zusammengeklappt'],
    ['Eva S.', 'Köln', 'Bremen', 1, 5, 'S', 'Gerahmtes Bild 50 × 70 cm'],
    ['Ben F.', 'Stuttgart', 'Würzburg', 2, 9, 'XL', 'Sofa von Kleinanzeigen (2-Sitzer)'],
    ['Lena H.', 'Nürnberg', 'Berlin', 1, 6, 'M', 'Umzugskarton mit Büchern'],
    ['Kai P.', 'Hamburg', 'München', 3, 10, 'S', 'Vergessener Laptop'],
    ['Jule N.', 'Frankfurt', 'Leipzig', 0, 6, 'S', 'Geburtstagsgeschenk für Oma'],
    ['Max L.', 'Erfurt', 'Berlin', 1, 9, 'M', 'Gitarre im Koffer'],
  ];
  const CATS = {"Anna B.": "essen", "Tom W.": "paket", "Eva S.": "zerbrechlich", "Ben F.": "moebel", "Lena H.": "paket", "Kai P.": "elektronik", "Jule N.": "paket", "Max L.": "zerbrechlich"};
  const rq = [];
  for (const [name, from_city, to_city, a, b, size, description] of reqs) {
    const category = CATS[name];
    const { request } = await market.createRequest({ category, name, email: `${name.split(' ')[0].toLowerCase()}@beispiel.de`, phone: '0170 0000000', from_city, to_city, date_from: day(a), date_to: day(b), size, description, agb: 1 });
    rq.push(request);
  }
  await market.driverOffer(rt[0], rq[0].id);
  const m2 = await market.driverOffer(rt[2], rq[3].id);
  const c2 = await market.senderAccept(rq[3].token, m2.id);
  await market.confirmCode(rt[2], m2.id, 'pickup', c2.pickup_code);
  await market.confirmCode(rt[2], m2.id, 'delivery', c2.delivery_code);
  market.rate('sender', rq[3].token, m2.id, 5, 'Super nett, Sofa heil angekommen');
  const m3 = await market.driverOffer(rt[1], rq[2].id);
  await market.senderAccept(rq[2].token, m3.id);
}

const toB64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
function save() { try { localStorage.setItem(KEY, toB64(ctx.db.db.export())); } catch (e) { /* ohne Speicher geht die Demo trotzdem */ } }

async function boot(fresh) {
  let bytes = null;
  if (!fresh) try { const s = localStorage.getItem(KEY); if (s) bytes = fromB64(s); } catch (e) { bytes = null; }
  ctx = createApp({ dbFile: bytes || ':memory:', env: { ADMIN_PASSWORD: 'demo', BASE_URL: 'https://www.nimmmalmit.de' } });
  if (!bytes) { await seed(ctx.market); save(); }
  links();
}

function links() {
  const one = (sql) => (ctx.db.prepare(sql).get() || {}).token;
  const views = [
    ['Startseite', '/'],
    ['Absenderin Anna (Angebot offen)', '/sendung/' + one("SELECT token FROM requests WHERE name='Anna B.'")],
    ['Fahrer Paul', '/fahrt/' + one("SELECT token FROM rides WHERE name='Paul M.'")],
    ['Fahrerin Sina (fest gebucht)', '/fahrt/' + one("SELECT token FROM rides WHERE name='Sina K.'")],
    ['Backoffice', '/admin'],
  ];
  $('#views').innerHTML = views.map(([t, p]) => `<a href="${p}">${t}</a>`).join('');
}

async function request(method, url, body = {}) {
  for (let hop = 0; hop < 5; hop++) {
    const u = new URL(url, 'https://demo.invalid');
    const req = {
      method, path: u.pathname, url: u.pathname + u.search, baseUrl: '',
      query: Object.fromEntries(u.searchParams), body, params: {},
      get: (h) => (h.toLowerCase() === 'authorization' ? 'Basic ' + btoa('demo:demo') : undefined),
    };
    const res = {
      statusCode: 200, headers: {}, body: '', finished: false, location: null,
      status(c) { this.statusCode = c; return this; }, set() { return this; }, type() { return this; },
      send(b) { this.body = String(b); this.finished = true; return this; },
      json(o) { this.body = JSON.stringify(o); this.finished = true; return this; },
      redirect(c, l) { this.location = l ?? c; this.finished = true; return this; },
    };
    await ctx.app.handle(req, res);
    if (method === 'POST') save();
    if (!res.location) return { res, url: u.pathname + u.search + u.hash };
    url = res.location; method = 'GET'; body = {};
  }
}

let current = '/';
async function go(method, url, body) {
  const hash = url.includes('#') ? url.slice(url.indexOf('#') + 1) : '';
  const { res, url: final } = await request(method, url.split('#')[0], body);
  current = final;
  const doc = new DOMParser().parseFromString(res.body, 'text/html');
  document.title = doc.title || 'nimmmalmit – Demo';
  const app = $('#app');
  app.className = doc.body.className;
  app.innerHTML = doc.body.innerHTML;
  pricing();
  const target = hash && document.getElementById(hash);
  if (target) target.scrollIntoView(); else window.scrollTo(0, 0);
}

// Live-Preis-Skript fragt /api/preis ab: im Browser beantworten.
const realFetch = window.fetch.bind(window);
window.fetch = async (u, o) => {
  if (typeof u === 'string' && u.startsWith('/api/')) {
    const { res } = await request('GET', u);
    return { ok: res.statusCode < 400, json: async () => JSON.parse(res.body) };
  }
  return realFetch(u, o);
};

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href]');
  if (!a) return;
  const href = a.getAttribute('href');
  if (href.startsWith('#')) { e.preventDefault(); const t = document.getElementById(href.slice(1)); if (t) t.scrollIntoView(); return; }
  if (!href.startsWith('/')) return;
  e.preventDefault();
  go('GET', href);
});
document.addEventListener('submit', (e) => {
  const f = e.target;
  e.preventDefault();
  const data = {};
  for (const [k, v] of new FormData(f, e.submitter)) data[k] = k in data ? [].concat(data[k], v) : v;
  const action = f.getAttribute('action') || current.split('?')[0];
  if ((f.getAttribute('method') || 'get').toLowerCase() === 'post') go('POST', action, data);
  else go('GET', action + '?' + new URLSearchParams(data));
});
$('#reset').addEventListener('click', async () => { await boot(true); go('GET', '/'); });

(async () => {
  try {
    setSQL(await initSqlJs());
    await boot(false);
    await go('GET', '/');
  } catch (e) {
    console.error(e);
    try { localStorage.removeItem(KEY); } catch (_) { /* egal */ }
    $('#app').textContent = 'Die Demo konnte nicht starten. Bitte Seite neu laden.';
  }
})();
