'use strict';
const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');
const db_ = require('./db');
const geo = require('./geo');
const { createMailer } = require('./mail');
const { createMarket, UserError } = require('./market');
const views = require('./views');
const adminViews = require('./admin-views');

function createApp({ dbFile = ':memory:', env = process.env } = {}) {
  const db = db_.open(dbFile);
  const send = createMailer(db, env);
  const baseUrl = (env.BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
  const market = createMarket(db, send, baseUrl);
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.urlencoded({ extended: false, limit: '50kb' }));
  app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Referrer-Policy', 'same-origin');
    res.set('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; frame-ancestors 'none'");
    next();
  });
  app.use('/static', express.static(path.join(__dirname, '..', 'public'), { maxAge: '7d' }));

  const page = (res, body, status = 200) => res.status(status).type('html').send(String(body));
  const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

  app.get('/', (req, res) => page(res, views.home()));
  app.get('/healthz', (req, res) => res.json({ ok: true }));
  app.get('/impressum', (req, res) => page(res, views.impressum()));
  app.get('/datenschutz', (req, res) => page(res, views.datenschutz()));
  app.get('/regeln', (req, res) => page(res, views.regeln()));

  app.get('/api/preis', (req, res) => {
    const from = geo.normCity(req.query.from);
    const to = geo.normCity(req.query.to);
    const size = geo.SIZES[req.query.size] ? req.query.size : 'M';
    if (!from || !to || from === to) return res.status(400).json({ error: 'Bitte Städte aus der Liste wählen.' });
    res.json({ from, to, size, ...geo.price(from, to, size) });
  });

  app.get('/mitgeben', (req, res) => page(res, views.requestForm(req.query)));
  app.post('/mitgeben', wrap(async (req, res) => {
    if (req.body.website) return res.redirect(303, '/');
    const out = await market.createRequest(req.body);
    if (out.errors) return page(res, views.requestForm(out.values, out.errors), 422);
    res.redirect(303, `/sendung/${out.request.token}?neu=1`);
  }));

  app.get('/fahrt-anbieten', (req, res) => page(res, views.rideForm(req.query)));
  app.post('/fahrt-anbieten', wrap(async (req, res) => {
    if (req.body.website) return res.redirect(303, '/');
    const out = await market.createRide(req.body);
    if (out.errors) return page(res, views.rideForm(out.values, out.errors), 422);
    res.redirect(303, `/fahrt/${out.ride.token}?neu=1`);
  }));

  const MSG = {
    neu: 'Eingetragen! Den Link zu dieser Seite haben wir dir auch per E-Mail geschickt.',
    ok: 'Erledigt.', angeboten: 'Angeboten! Der Absender bekommt eine E-Mail und bestätigt.',
    bestaetigt: 'Fest gebucht. Kontaktdaten und Codes stehen unten und kamen per E-Mail.',
    abgeholt: 'Abholung bestätigt. Gute Fahrt!', zugestellt: 'Zugestellt. Danke fürs Mitnehmen!',
    danke: 'Danke für deine Bewertung!',
    gespeichert: 'Vorlieben gespeichert. Zum Wischen kommt jetzt nur, was dazu passt.',
  };
  const msgOf = (q) => MSG[Object.keys(MSG).find((k) => q[k])];

  function senderPage(req, res, err, status = 200) {
    const r = market.q.reqByToken.get(req.params.token);
    if (!r) return page(res, views.notFound(), 404);
    const matches = market.q.matchesForRequest.all(r.id).map((m) => ({ m, req: r, ride: market.q.ride.get(m.ride_id) }));
    page(res, views.sendung(r, {
      matches, hits: market.ridesForRequest(r), msg: err ? null : msgOf(req.query), err,
      ratingOf: market.driverRating, ratingsFor: market.ratingsFor,
    }), status);
  }
  function driverPage(req, res, err, status = 200) {
    const ride = market.q.rideByToken.get(req.params.token);
    if (!ride) return page(res, views.notFound(), 404);
    const matches = market.q.matchesForRide.all(ride.id).map((m) => ({ m, ride, req: market.q.req.get(m.request_id) }));
    page(res, views.fahrt(ride, {
      hits: market.requestsForRide(ride), matches, msg: err ? null : msgOf(req.query), err, ratingsFor: market.ratingsFor,
    }), status);
  }

  // Führt eine Aktion aus; Nutzerfehler werden auf derselben Seite angezeigt.
  const act = (fn, render, flag) => wrap(async (req, res) => {
    try {
      await fn(req);
    } catch (e) {
      if (e instanceof UserError) return render(req, res, e.message, 409);
      throw e;
    }
    res.redirect(303, `${req.baseUrl}/${req.path.split('/')[1]}/${req.params.token}?${flag}=1`);
  });

  app.get('/sendung/:token', (req, res) => senderPage(req, res));
  app.post('/sendung/:token/annehmen/:id', act((r) => market.senderAccept(r.params.token, r.params.id), senderPage, 'bestaetigt'));
  app.post('/sendung/:token/bewerten/:id', act((r) => market.rate('sender', r.params.token, r.params.id, r.body.stars, r.body.comment), senderPage, 'danke'));

  app.post('/sendung/:token/vorlieben', act((r) => market.setRequestPrefs(r.params.token, r.body), senderPage, 'gespeichert'));

  app.get('/fahrt/:token', (req, res) => driverPage(req, res));
  app.post('/fahrt/:token/vorlieben', act((r) => market.setRidePrefs(r.params.token, r.body), driverPage, 'gespeichert'));
  app.post('/fahrt/:token/anbieten/:reqId', act((r) => market.driverOffer(r.params.token, r.params.reqId), driverPage, 'angeboten'));
  app.post('/fahrt/:token/zusagen/:id', act((r) => market.driverAccept(r.params.token, r.params.id), driverPage, 'angeboten'));
  app.post('/fahrt/:token/ablehnen/:id', act((r) => market.driverDecline(r.params.token, r.params.id), driverPage, 'ok'));
  app.post('/fahrt/:token/code/:id', act((r) => market.confirmCode(r.params.token, r.params.id, r.body.kind, r.body.code), driverPage, 'ok'));
  app.post('/fahrt/:token/bewerten/:id', act((r) => market.rate('driver', r.params.token, r.params.id, r.body.stars, r.body.comment), driverPage, 'danke'));

  // Backoffice mit HTTP Basic Auth (Benutzer beliebig, Passwort ADMIN_PASSWORD).
  const admin = express.Router();
  admin.use((req, res, next) => {
    const pw = env.ADMIN_PASSWORD;
    const [, b64] = (req.get('authorization') || '').split(' ');
    const given = b64 ? Buffer.from(b64, 'base64').toString().split(':').slice(1).join(':') : '';
    const ok = pw && given.length === pw.length && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(pw));
    if (ok) return next();
    res.set('WWW-Authenticate', 'Basic realm="nimmmalmit Backoffice"').status(401).send(pw ? 'Anmeldung erforderlich' : 'ADMIN_PASSWORD ist nicht gesetzt');
  });
  admin.get('/', (req, res) => {
    const requests = db.prepare('SELECT * FROM requests ORDER BY id DESC LIMIT 200').all();
    const suggest = new Map(requests.filter((r) => r.status === 'offen').map((r) => [r.id, market.ridesForRequest(r)]));
    const matches = db.prepare(`SELECT m.*, r.from_city, r.to_city, d.name AS driver, d.date,
      (SELECT stars FROM ratings WHERE match_id = m.id AND by_role = 'sender') AS stars_sender,
      (SELECT stars FROM ratings WHERE match_id = m.id AND by_role = 'driver') AS stars_driver
      FROM matches m JOIN requests r ON r.id = m.request_id JOIN rides d ON d.id = m.ride_id ORDER BY m.id DESC LIMIT 200`).all();
    page(res, adminViews.dashboard({
      stats: market.stats(), requests, suggest, matches,
      rides: db.prepare('SELECT * FROM rides ORDER BY date DESC, id DESC LIMIT 200').all(),
    }));
  });
  admin.get('/mails', (req, res) => page(res, adminViews.mails(db.prepare('SELECT * FROM mails ORDER BY id DESC LIMIT 200').all())));
  admin.post('/vorschlagen', wrap(async (req, res) => {
    await market.adminPropose(req.body.request_id, req.body.ride_id);
    res.redirect(303, '/admin');
  }));
  admin.post('/anfrage/:id/status', (req, res) => {
    if (['offen', 'vermittelt', 'unterwegs', 'zugestellt', 'storniert'].includes(req.body.status)) {
      db.prepare('UPDATE requests SET status = ? WHERE id = ?').run(req.body.status, Number(req.params.id));
    }
    res.redirect(303, '/admin');
  });
  admin.post('/fahrt/:id/status', (req, res) => {
    if (['aktiv', 'beendet', 'storniert'].includes(req.body.status)) {
      db.prepare('UPDATE rides SET status = ? WHERE id = ?').run(req.body.status, Number(req.params.id));
    }
    res.redirect(303, '/admin');
  });
  app.use('/admin', admin);

  app.use((req, res) => page(res, views.notFound(), 404));
  app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
    if (err instanceof UserError) return page(res, views.notFound(), 404);
    console.error(err);
    res.status(500).send('Da ist etwas schiefgelaufen. Bitte versuch es noch einmal.');
  });

  return { app, db, market };
}

module.exports = { createApp };
