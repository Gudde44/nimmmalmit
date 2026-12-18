'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const geo = require('../src/geo');
const { createApp } = require('../src/app');

const future = (days) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);

test('Preis Mannheim–Berlin M liegt im Bereich eines Sitzplatzes', () => {
  const p = geo.price('Mannheim', 'Berlin', 'M');
  assert.ok(p.distance > 550 && p.distance < 700, `Distanz ${p.distance}`);
  assert.ok(p.driver >= 30 && p.driver <= 50, `Fahrer ${p.driver}`);
  assert.equal(p.total, p.driver + p.fee);
  assert.ok(p.fee >= 3);
});

test('Größen staffeln den Preis', () => {
  const s = geo.price('Köln', 'Hamburg', 'S').driver;
  const xl = geo.price('Köln', 'Hamburg', 'XL').driver;
  assert.ok(s < xl);
});

test('Mindestgebühr bei kurzen Strecken', () => {
  assert.equal(geo.price('Mannheim', 'Heidelberg', 'S').fee, 3);
});

test('Frankfurt→Berlin liegt auf Mannheim→Berlin, München→Hamburg nicht', () => {
  const ride = { from_city: 'Mannheim', to_city: 'Berlin', via: null, date: future(3), max_size: 'L' };
  const ok = geo.matchRideRequest(ride, { from_city: 'Frankfurt', to_city: 'Berlin', size: 'M', date_from: future(1), date_to: future(5) });
  assert.ok(ok);
  const no = geo.matchRideRequest(ride, { from_city: 'München', to_city: 'Hamburg', size: 'M', date_from: future(1), date_to: future(5) });
  assert.equal(no, null);
});

test('Richtung zählt: Berlin→Frankfurt passt nicht auf Mannheim→Berlin', () => {
  const ride = { from_city: 'Mannheim', to_city: 'Berlin', date: future(3), max_size: 'L' };
  assert.equal(geo.matchRideRequest(ride, { from_city: 'Berlin', to_city: 'Frankfurt', size: 'S', date_from: future(1), date_to: future(5) }), null);
});

test('Größe und Datum werden geprüft', () => {
  const ride = { from_city: 'Mannheim', to_city: 'Berlin', date: future(3), max_size: 'S' };
  const req = { from_city: 'Frankfurt', to_city: 'Berlin', size: 'M', date_from: future(1), date_to: future(5) };
  assert.equal(geo.matchRideRequest(ride, req), null);
  assert.equal(geo.matchRideRequest({ ...ride, max_size: 'XL' }, { ...req, date_from: future(4) }), null);
});

test('Zwischenstopps erweitern die Route', () => {
  const ride = { from_city: 'Stuttgart', via: 'Würzburg, Erfurt', to_city: 'Berlin', date: future(2), max_size: 'M' };
  assert.ok(geo.matchRideRequest(ride, { from_city: 'Würzburg', to_city: 'Erfurt', size: 'S', date_from: future(1), date_to: future(3) }));
});

// --- HTTP-Ablauf von Anfrage bis Bewertung ---
let server; let base;
const pw = 'geheim';
before(async () => {
  const { app } = createApp({ dbFile: ':memory:', env: { ADMIN_PASSWORD: pw, BASE_URL: 'http://test' } });
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const post = (path, data) => fetch(base + path, {
  method: 'POST', redirect: 'manual',
  headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(data),
});
const tokenOf = (res) => res.headers.get('location').split('/')[2].split('?')[0];
const auth = { authorization: 'Basic ' + Buffer.from('x:' + pw).toString('base64') };

test('Startseite, Formulare und Rechtstexte laden', async () => {
  for (const p of ['/', '/mitgeben', '/fahrt-anbieten', '/impressum', '/datenschutz', '/regeln']) {
    const r = await fetch(base + p);
    assert.equal(r.status, 200, p);
  }
  const home = await (await fetch(base + '/')).text();
  assert.match(home, /Nimm was mit/);
  assert.match(home, /Weihnachtsbraten/);
});

test('Preis-API', async () => {
  const r = await (await fetch(base + '/api/preis?from=mannheim&to=Berlin&size=M')).json();
  assert.equal(r.from, 'Mannheim');
  assert.ok(r.total > r.driver);
  assert.equal((await fetch(base + '/api/preis?from=Atlantis&to=Berlin')).status, 400);
});

test('Validierung zeigt Fehler und escaped Eingaben', async () => {
  const r = await post('/mitgeben', { name: '<script>x</script>', email: 'kaputt', from_city: 'Berlin', to_city: 'Berlin' });
  assert.equal(r.status, 422);
  const t = await r.text();
  assert.match(t, /gültige E-Mail/);
  assert.doesNotMatch(t, /<script>x/);
  assert.match(t, /&lt;script&gt;/);
});

test('Honeypot verwirft Spam', async () => {
  const r = await post('/fahrt-anbieten', { website: 'spam' });
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), '/');
});

test('Kompletter Ablauf: Fahrt, Anfrage, Angebot, Bestätigung, Codes, Bewertung', async () => {
  const ride = await post('/fahrt-anbieten', {
    name: 'Paul', email: 'paul@example.org', phone: '0170 1234567', from_city: 'Mannheim', via: 'Frankfurt',
    to_city: 'Berlin', date: future(4), max_size: 'L', agb: '1',
  });
  assert.equal(ride.status, 303);
  const rideTok = tokenOf(ride);

  const req = await post('/mitgeben', {
    name: 'Anna', email: 'anna@example.org', from_city: 'Frankfurt', to_city: 'Berlin',
    date_from: future(1), date_to: future(10), size: 'M', description: 'Weihnachtsbraten', agb: '1',
  });
  assert.equal(req.status, 303);
  const reqTok = tokenOf(req);
  const sendung = await (await fetch(`${base}/sendung/${reqTok}`)).text();
  assert.match(sendung, /Eine Fahrt passt/);
  assert.doesNotMatch(sendung, /paul@example.org/, 'Kontakt vor Bestätigung versteckt');

  const driverPage = await (await fetch(`${base}/fahrt/${rideTok}`)).text();
  assert.match(driverPage, /Weihnachtsbraten/);
  assert.doesNotMatch(driverPage, /anna@example.org/);
  const reqId = driverPage.match(/\/anbieten\/(\d+)/)[1];

  assert.equal((await post(`/fahrt/${rideTok}/anbieten/${reqId}`, {})).status, 303);
  const s2 = await (await fetch(`${base}/sendung/${reqTok}`)).text();
  const matchId = s2.match(/\/annehmen\/(\d+)/)[1];
  assert.equal((await post(`/sendung/${reqTok}/annehmen/${matchId}`, {})).status, 303);

  const s3 = await (await fetch(`${base}/sendung/${reqTok}`)).text();
  assert.match(s3, /paul@example.org/);
  const [pickup, delivery] = [...s3.matchAll(/class="code">(\d{6})</g)].map((m) => m[1]);
  assert.ok(pickup && delivery);

  const wrong = await post(`/fahrt/${rideTok}/code/${matchId}`, { kind: 'pickup', code: '000000' });
  assert.equal(wrong.status, 409);
  assert.match(await wrong.text(), /Abholcode stimmt nicht/);
  assert.equal((await post(`/fahrt/${rideTok}/code/${matchId}`, { kind: 'delivery', code: delivery })).status, 409, 'Zustellung vor Abholung');
  assert.equal((await post(`/fahrt/${rideTok}/code/${matchId}`, { kind: 'pickup', code: pickup })).status, 303);
  assert.equal((await post(`/fahrt/${rideTok}/code/${matchId}`, { kind: 'delivery', code: delivery })).status, 303);

  assert.equal((await post(`/sendung/${reqTok}/bewerten/${matchId}`, { stars: '5', comment: 'Top' })).status, 303);
  assert.equal((await post(`/fahrt/${rideTok}/bewerten/${matchId}`, { stars: '4' })).status, 303);
  const s4 = await (await fetch(`${base}/sendung/${reqTok}`)).text();
  assert.match(s4, /Zugestellt/);
  assert.match(s4, /Danke für deine Bewertung/);

  const adm = await (await fetch(base + '/admin', { headers: auth })).text();
  assert.match(adm, /Plattform-Erlös/);
  assert.match(adm, /100 %/);
  const mails = await (await fetch(base + '/admin/mails', { headers: auth })).text();
  assert.match(mails, /Mitnahme bestätigt/);
});

test('Fremder Token kann keine Vermittlung bestätigen', async () => {
  const r = await post('/sendung/falsch/annehmen/1', {});
  assert.equal(r.status, 404);
});

test('Backoffice: Vorschlag vom Admin, Fahrer sagt zu', async () => {
  const ride = tokenOf(await post('/fahrt-anbieten', { name: 'Lea', email: 'lea@example.org', from_city: 'Köln', to_city: 'Hamburg', date: future(6), max_size: 'XL', agb: '1' }));
  await post('/mitgeben', { name: 'Tom', email: 'tom@example.org', from_city: 'Köln', to_city: 'Bremen', date_from: future(5), date_to: future(7), size: 'XL', description: 'Sofa', agb: '1' });
  const adm = await (await fetch(base + '/admin', { headers: auth })).text();
  const [, reqId, rideId] = adm.match(/name="request_id" value="(\d+)"><input type="hidden" name="ride_id" value="(\d+)"/);
  const r = await fetch(base + '/admin/vorschlagen', { method: 'POST', redirect: 'manual', headers: { ...auth, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ request_id: reqId, ride_id: rideId }) });
  assert.equal(r.status, 303);
  const page = await (await fetch(`${base}/fahrt/${ride}`)).text();
  const mid = page.match(/\/zusagen\/(\d+)/)[1];
  assert.equal((await post(`/fahrt/${ride}/zusagen/${mid}`, {})).status, 303);
});

test('Backoffice verlangt Passwort', async () => {
  assert.equal((await fetch(base + '/admin')).status, 401);
  assert.equal((await fetch(base + '/admin', { headers: { authorization: 'Basic ' + Buffer.from('x:falsch').toString('base64') } })).status, 401);
});

test('Vorlieben des Fahrers: Art der Sachen und Höchst-Umweg', () => {
  const base = { from_city: 'Mannheim', to_city: 'Berlin', date: future(3), max_size: 'L' };
  const req = { from_city: 'Frankfurt', to_city: 'Berlin', size: 'M', date_from: future(1), date_to: future(5) };
  assert.ok(geo.matchRideRequest({ ...base, accepts: 'paket,essen' }, { ...req, category: 'essen' }));
  assert.equal(geo.matchRideRequest({ ...base, accepts: 'paket,essen' }, { ...req, category: 'moebel' }), null);
  assert.ok(geo.matchRideRequest({ ...base, accepts: null }, { ...req, category: 'moebel' }), 'ohne Vorlieben nimmt er alles');
  const far = { from_city: 'Gießen', to_city: 'Berlin', size: 'M', date_from: future(1), date_to: future(5) };
  const d = geo.matchRideRequest(base, far);
  if (d && d.detourKm > 5) assert.equal(geo.matchRideRequest({ ...base, max_detour_km: 5 }, far), null);
});

test('Wischen zeigt nur Passendes; Absender kann nur bewertete Fahrer wollen', async () => {
  const { market } = createApp({ env: {} });
  const { ride } = await market.createRide({ name: 'F', email: 'f@x.de', from_city: 'Mannheim', to_city: 'Berlin', date: future(3), max_size: 'L', agb: 1, prefs: 1, accepts: ['paket'] });
  const mk = (category, extra = {}) => market.createRequest({ name: 'A', email: 'a@x.de', from_city: 'Frankfurt', to_city: 'Berlin', date_from: future(1), date_to: future(5), size: 'M', description: 'x', agb: 1, prefs: 1, category, ...extra });
  await mk('paket'); await mk('moebel'); await mk('paket', { rated_only: 1 });
  const cats = market.requestsForRide(ride).map((x) => x.req.category);
  assert.deepEqual(cats, ['paket'], 'Möbel und „nur bewertete Fahrer“ fallen weg');
  market.setRidePrefs(ride.token, { prefs: 1, accepts: ['paket', 'moebel'] });
  assert.equal(market.requestsForRide(market.q.ride.get(ride.id)).length, 2);
  assert.throws(() => market.setRidePrefs(ride.token, { prefs: 1 }), /mindestens eine/);
});
