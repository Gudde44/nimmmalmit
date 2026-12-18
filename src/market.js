'use strict';
const geo = require('./geo');
const { token, code } = require('./db');

class UserError extends Error {}

const MATCH_LABEL = {
  vorgeschlagen: 'Vorgeschlagen',
  fahrer_ok: 'Fahrer bietet an',
  bestaetigt: 'Bestätigt',
  abgeholt: 'Unterwegs',
  zugestellt: 'Zugestellt',
  abgelehnt: 'Abgelehnt',
};
const REQUEST_LABEL = {
  offen: 'Sucht Fahrt', vermittelt: 'Vermittelt', unterwegs: 'Unterwegs',
  zugestellt: 'Zugestellt', storniert: 'Storniert',
};

function today() {
  return new Date().toISOString().slice(0, 10);
}

function clean(s, max = 500) {
  return String(s ?? '').trim().slice(0, max);
}

function validEmail(e) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
}

function validDate(d) {
  return /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));
}

function createMarket(db, send, baseUrl) {
  const q = {
    req: db.prepare('SELECT * FROM requests WHERE id = ?'),
    reqByToken: db.prepare('SELECT * FROM requests WHERE token = ?'),
    ride: db.prepare('SELECT * FROM rides WHERE id = ?'),
    rideByToken: db.prepare('SELECT * FROM rides WHERE token = ?'),
    match: db.prepare('SELECT * FROM matches WHERE id = ?'),
    matchPair: db.prepare('SELECT * FROM matches WHERE request_id = ? AND ride_id = ?'),
    openRequests: db.prepare("SELECT * FROM requests WHERE status = 'offen' AND date_to >= ?"),
    activeRides: db.prepare("SELECT * FROM rides WHERE status = 'aktiv' AND date >= ?"),
    matchesForRequest: db.prepare('SELECT * FROM matches WHERE request_id = ? ORDER BY id'),
    matchesForRide: db.prepare('SELECT * FROM matches WHERE ride_id = ? ORDER BY id'),
    setMatch: db.prepare("UPDATE matches SET status = ?, updated_at = datetime('now') WHERE id = ?"),
    setReq: db.prepare('UPDATE requests SET status = ? WHERE id = ?'),
  };

  const link = (path) => `${baseUrl}${path}`;

  function parseRequest(b) {
    const r = {
      name: clean(b.name, 80), email: clean(b.email, 120).toLowerCase(), phone: clean(b.phone, 40),
      from_city: geo.normCity(b.from_city), to_city: geo.normCity(b.to_city),
      date_from: clean(b.date_from, 10), date_to: clean(b.date_to, 10) || clean(b.date_from, 10),
      size: geo.SIZES[b.size] ? b.size : null,
      category: geo.CATEGORIES[b.category] ? b.category : null, rated_only: b.rated_only ? 1 : 0,
      description: clean(b.description, 600), item_value: b.item_value ? Math.max(0, parseInt(b.item_value, 10) || 0) : null,
      listing_url: /^https?:\/\//.test(b.listing_url || '') ? clean(b.listing_url, 300) : null,
    };
    const errors = [];
    if (!r.name) errors.push('Bitte gib deinen Namen an.');
    if (!validEmail(r.email)) errors.push('Bitte gib eine gültige E-Mail-Adresse an.');
    if (!r.from_city) errors.push('Abholort: Bitte wähle eine Stadt aus der Liste.');
    if (!r.to_city) errors.push('Zielort: Bitte wähle eine Stadt aus der Liste.');
    if (r.from_city && r.from_city === r.to_city) errors.push('Abhol- und Zielort sind gleich.');
    if (!validDate(r.date_from) || !validDate(r.date_to)) errors.push('Bitte gib einen Zeitraum an.');
    else if (r.date_to < r.date_from) errors.push('Das Enddatum liegt vor dem Startdatum.');
    if (!r.size) errors.push('Bitte wähle eine Größe.');
    if (b.prefs && !r.category) errors.push('Bitte wähle, was für eine Art Sache es ist.');
    if (!r.description) errors.push('Bitte beschreibe kurz, was mit soll.');
    if (!b.agb) errors.push('Bitte bestätige, dass nichts Verbotenes mitgeschickt wird.');
    return { r, errors };
  }

  // Vorlieben des Fahrers: was er mitnimmt (null = alles) und wie viel Umweg höchstens.
  function parsePrefs(b) {
    const picked = [].concat(b.accepts || []).filter((c) => geo.CATEGORIES[c]);
    const all = Object.keys(geo.CATEGORIES);
    const detour = parseInt(b.max_detour_km, 10);
    // Ohne Vorlieben-Formular (b.prefs fehlt) nimmt der Fahrer alles mit.
    return {
      accepts: !b.prefs || picked.length === all.length ? null : picked.join(','),
      max_detour_km: geo.DETOUR_CHOICES.includes(detour) ? detour : null,
    };
  }

  function setRidePrefs(rideToken, b) {
    const ride = q.rideByToken.get(rideToken);
    if (!ride) throw new UserError('Fahrt nicht gefunden.');
    const p = parsePrefs(b);
    if (p.accepts === '') throw new UserError('Bitte hak mindestens eine Art von Sachen an.');
    db.prepare('UPDATE rides SET accepts = ?, max_detour_km = ? WHERE id = ?').run(p.accepts, p.max_detour_km, ride.id);
  }

  function setRequestPrefs(reqToken, b) {
    const req = q.reqByToken.get(reqToken);
    if (!req) throw new UserError('Sendung nicht gefunden.');
    db.prepare('UPDATE requests SET rated_only = ? WHERE id = ?').run(b.rated_only ? 1 : 0, req.id);
  }

  // Vorlieben des Absenders: nur Fahrer mit Bewertung.
  const senderOk = (req, ride) => !req.rated_only || (driverRating(ride.email) || {}).n > 0;

  function parseRide(b) {
    const via = clean(b.via, 200).split(',').map((s) => s.trim()).filter(Boolean);
    const viaNorm = via.map(geo.normCity);
    const r = {
      name: clean(b.name, 80), email: clean(b.email, 120).toLowerCase(), phone: clean(b.phone, 40),
      from_city: geo.normCity(b.from_city), to_city: geo.normCity(b.to_city),
      via: viaNorm.filter(Boolean).join(', ') || null,
      date: clean(b.date, 10), max_size: geo.SIZES[b.max_size] ? b.max_size : null,
      ride_url: /^https?:\/\//.test(b.ride_url || '') ? clean(b.ride_url, 300) : null,
      vehicle: clean(b.vehicle, 60) || null,
      ...parsePrefs(b),
    };
    const errors = [];
    if (!r.name) errors.push('Bitte gib deinen Namen an.');
    if (!validEmail(r.email)) errors.push('Bitte gib eine gültige E-Mail-Adresse an.');
    if (!r.from_city) errors.push('Start: Bitte wähle eine Stadt aus der Liste.');
    if (!r.to_city) errors.push('Ziel: Bitte wähle eine Stadt aus der Liste.');
    if (r.from_city && r.from_city === r.to_city) errors.push('Start und Ziel sind gleich.');
    if (viaNorm.some((v) => !v)) errors.push('Zwischenstopps: Bitte nur Städte aus der Liste, mit Komma getrennt.');
    if (!validDate(r.date)) errors.push('Bitte gib das Datum der Fahrt an.');
    if (!r.max_size) errors.push('Bitte wähle, wie viel Platz frei ist.');
    if (r.accepts === '') errors.push('Bitte hak mindestens eine Art von Sachen an, die du mitnimmst.');
    if (!b.agb) errors.push('Bitte bestätige die Regeln für Fahrer.');
    return { r, errors };
  }

  function ridesForRequest(req) {
    if (req.status !== 'offen') return [];
    return q.activeRides.all(today())
      .map((ride) => ({ ride, m: geo.matchRideRequest(ride, req) }))
      .filter((x) => x.m && senderOk(req, x.ride))
      .sort((a, b) => a.m.detourKm - b.m.detourKm);
  }

  function requestsForRide(ride) {
    if (ride.status !== 'aktiv') return [];
    return q.openRequests.all(today())
      .map((req) => ({ req, m: geo.matchRideRequest(ride, req) }))
      .filter((x) => x.m && senderOk(x.req, ride))
      .sort((a, b) => a.m.detourKm - b.m.detourKm);
  }

  async function createRequest(body) {
    const { r, errors } = parseRequest(body);
    if (errors.length) return { errors, values: body };
    const p = geo.price(r.from_city, r.to_city, r.size);
    const t = token();
    const { lastInsertRowid: id } = db.prepare(`INSERT INTO requests
      (token, name, email, phone, from_city, to_city, date_from, date_to, size, category, rated_only, description, item_value, listing_url, price_driver, price_fee, distance_km)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      t, r.name, r.email, r.phone, r.from_city, r.to_city, r.date_from, r.date_to, r.size, r.category, r.rated_only,
      r.description, r.item_value, r.listing_url, p.driver, p.fee, p.distance);
    const req = q.req.get(id);
    const hits = ridesForRequest(req);
    await send(r.email, `Deine Mitnahme ${r.from_city} → ${r.to_city}`,
      `Hallo ${r.name},\n\ndanke! Deine Anfrage ist eingetragen.\nPreis: ${p.driver + p.fee} € (davon ${p.driver} € für den Fahrer).\n` +
      `Passende Fahrten gerade: ${hits.length}\n\nHier siehst du jederzeit den Stand und bestätigst Angebote:\n${link('/sendung/' + t)}\n\nnimmmalmit`);
    for (const { ride, m } of hits) {
      await send(ride.email, `Auf deiner Fahrt nach ${ride.to_city} könnte jemand etwas mitgeben`,
        `Hallo ${ride.name},\n\n${r.from_city} → ${r.to_city}, Größe ${r.size}: „${r.description}“.\n` +
        `Du bekommst ${p.driver} €, Umweg ca. ${m.detourKm} km.\n\nAnsehen und anbieten:\n${link('/fahrt/' + ride.token)}\n\nnimmmalmit`);
    }
    await notifyAdmin(`Neue Anfrage #${id}: ${r.from_city} → ${r.to_city}`, `${r.name}, ${r.size}, ${r.description}\nTreffer: ${hits.length}`);
    return { request: req, hits };
  }

  async function createRide(body) {
    const { r, errors } = parseRide(body);
    if (errors.length) return { errors, values: body };
    const t = token();
    const { lastInsertRowid: id } = db.prepare(`INSERT INTO rides
      (token, name, email, phone, from_city, via, to_city, date, max_size, ride_url, vehicle, accepts, max_detour_km)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      t, r.name, r.email, r.phone, r.from_city, r.via, r.to_city, r.date, r.max_size, r.ride_url, r.vehicle, r.accepts, r.max_detour_km);
    const ride = q.ride.get(id);
    const hits = requestsForRide(ride);
    await send(r.email, `Deine Fahrt ${r.from_city} → ${r.to_city} am ${r.date}`,
      `Hallo ${r.name},\n\ndeine Fahrt ist eingetragen. Gerade passen ${hits.length} Mitnahme-Wünsche dazu.\n\n` +
      `Hier siehst du sie und bietest die Mitnahme an:\n${link('/fahrt/' + t)}\n\nnimmmalmit`);
    await notifyAdmin(`Neue Fahrt #${id}: ${r.from_city} → ${r.to_city} am ${r.date}`, `${r.name}, Platz bis ${r.max_size}\nTreffer: ${hits.length}`);
    return { ride, hits };
  }

  async function notifyAdmin(subject, body) {
    if (process.env.ADMIN_EMAIL) await send(process.env.ADMIN_EMAIL, subject, body);
  }

  function upsertMatch(req, ride, status, by) {
    const fit = geo.matchRideRequest(ride, req);
    if (!fit && by !== 'admin') throw new UserError('Diese Fahrt passt nicht zur Anfrage.');
    const existing = q.matchPair.get(req.id, ride.id);
    if (existing) {
      if (existing.status !== 'abgelehnt' && existing.status !== 'vorgeschlagen') return existing;
      q.setMatch.run(status, existing.id);
      return q.match.get(existing.id);
    }
    const { lastInsertRowid } = db.prepare(
      'INSERT INTO matches (request_id, ride_id, status, detour_km, created_by) VALUES (?,?,?,?,?)'
    ).run(req.id, ride.id, status, fit ? fit.detourKm : null, by);
    return q.match.get(lastInsertRowid);
  }

  // Fahrer bietet an, eine Anfrage mitzunehmen.
  async function driverOffer(rideToken, requestId) {
    const ride = q.rideByToken.get(rideToken);
    const req = q.req.get(Number(requestId));
    if (!ride || !req) throw new UserError('Nicht gefunden.');
    if (req.status !== 'offen') throw new UserError('Für diese Anfrage wurde schon eine Fahrt gefunden.');
    const m = upsertMatch(req, ride, 'fahrer_ok', 'fahrer');
    await send(req.email, `${ride.name} würde deine Sendung mitnehmen`,
      `Hallo ${req.name},\n\n${ride.name} fährt am ${ride.date} ${ride.from_city} → ${ride.to_city} und nimmt deine Sendung mit.\n` +
      `Bestätige hier, dann bekommt ihr beide die Kontaktdaten:\n${link('/sendung/' + req.token)}\n\nnimmmalmit`);
    return m;
  }

  // Backoffice schlägt eine Fahrt vor; der Fahrer muss zustimmen.
  async function adminPropose(requestId, rideId) {
    const req = q.req.get(Number(requestId));
    const ride = q.ride.get(Number(rideId));
    if (!req || !ride) throw new UserError('Nicht gefunden.');
    const m = upsertMatch(req, ride, 'vorgeschlagen', 'admin');
    await send(ride.email, `Kannst du etwas nach ${req.to_city} mitnehmen?`,
      `Hallo ${ride.name},\n\nwir haben eine Mitnahme für deine Fahrt am ${ride.date}: ${req.from_city} → ${req.to_city}, ` +
      `Größe ${req.size}, „${req.description}“. Du bekommst ${req.price_driver} €.\n\nZusagen oder ablehnen:\n${link('/fahrt/' + ride.token)}\n\nnimmmalmit`);
    return m;
  }

  function matchForRide(rideToken, matchId) {
    const ride = q.rideByToken.get(rideToken);
    const m = q.match.get(Number(matchId));
    if (!ride || !m || m.ride_id !== ride.id) throw new UserError('Nicht gefunden.');
    return { ride, m, req: q.req.get(m.request_id) };
  }

  function matchForRequest(reqToken, matchId) {
    const req = q.reqByToken.get(reqToken);
    const m = q.match.get(Number(matchId));
    if (!req || !m || m.request_id !== req.id) throw new UserError('Nicht gefunden.');
    return { req, m, ride: q.ride.get(m.ride_id) };
  }

  async function driverAccept(rideToken, matchId) {
    const { ride, m, req } = matchForRide(rideToken, matchId);
    if (m.status !== 'vorgeschlagen') throw new UserError('Dieser Vorschlag ist nicht mehr offen.');
    q.setMatch.run('fahrer_ok', m.id);
    await send(req.email, `${ride.name} würde deine Sendung mitnehmen`,
      `Hallo ${req.name},\n\nbitte bestätige die Mitnahme:\n${link('/sendung/' + req.token)}\n\nnimmmalmit`);
  }

  function driverDecline(rideToken, matchId) {
    const { m } = matchForRide(rideToken, matchId);
    if (!['vorgeschlagen', 'fahrer_ok'].includes(m.status)) throw new UserError('Das geht jetzt nicht mehr.');
    q.setMatch.run('abgelehnt', m.id);
  }

  async function senderAccept(reqToken, matchId) {
    const { req, m, ride } = matchForRequest(reqToken, matchId);
    if (m.status !== 'fahrer_ok') throw new UserError('Dieses Angebot ist nicht mehr offen.');
    if (req.status !== 'offen') throw new UserError('Für diese Anfrage gibt es schon eine Fahrt.');
    db.exec('BEGIN');
    try {
      db.prepare("UPDATE matches SET status = 'bestaetigt', pickup_code = ?, delivery_code = ?, updated_at = datetime('now') WHERE id = ?")
        .run(code(), code(), m.id);
      db.prepare("UPDATE matches SET status = 'abgelehnt' WHERE request_id = ? AND id != ? AND status IN ('vorgeschlagen','fahrer_ok')")
        .run(req.id, m.id);
      q.setReq.run('vermittelt', req.id);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    const mm = q.match.get(m.id);
    await send(req.email, 'Mitnahme bestätigt – deine Codes',
      `Hallo ${req.name},\n\ndie Mitnahme ist fest. Fahrer: ${ride.name}${ride.phone ? ', ' + ride.phone : ''}, ${ride.email}.\n\n` +
      `Abholcode (zeigst du dem Fahrer bei der Übergabe): ${mm.pickup_code}\n` +
      `Zustellcode (gibst du dem Empfänger, er nennt ihn dem Fahrer): ${mm.delivery_code}\n\n` +
      `Bezahlung in der Testphase: ${req.price_driver} € direkt an den Fahrer bei der Abholung.\n\n${link('/sendung/' + req.token)}\n\nnimmmalmit`);
    await send(ride.email, `Mitnahme bestätigt: ${req.from_city} → ${req.to_city}`,
      `Hallo ${ride.name},\n\nfest gebucht. Kontakt: ${req.name}${req.phone ? ', ' + req.phone : ''}, ${req.email}.\n` +
      `Bei der Abholung nennt dir ${req.name} den Abholcode, bei der Übergabe der Empfänger den Zustellcode. Beide trägst du hier ein:\n` +
      `${link('/fahrt/' + ride.token)}\n\nnimmmalmit`);
    return mm;
  }

  async function confirmCode(rideToken, matchId, kind, value) {
    const { ride, m, req } = matchForRide(rideToken, matchId);
    const v = String(value || '').replace(/\D/g, '');
    if (kind === 'pickup') {
      if (m.status !== 'bestaetigt') throw new UserError('Abholung ist gerade nicht möglich.');
      if (v !== m.pickup_code) throw new UserError('Der Abholcode stimmt nicht.');
      q.setMatch.run('abgeholt', m.id);
      q.setReq.run('unterwegs', req.id);
      await send(req.email, 'Deine Sendung ist unterwegs', `Hallo ${req.name},\n\n${ride.name} hat deine Sendung abgeholt.\n${link('/sendung/' + req.token)}`);
    } else {
      if (m.status !== 'abgeholt') throw new UserError('Zustellung ist gerade nicht möglich.');
      if (v !== m.delivery_code) throw new UserError('Der Zustellcode stimmt nicht.');
      q.setMatch.run('zugestellt', m.id);
      q.setReq.run('zugestellt', req.id);
      await send(req.email, 'Zugestellt!', `Hallo ${req.name},\n\ndeine Sendung ist angekommen. Wie war's? Bewerte ${ride.name} hier:\n${link('/sendung/' + req.token)}`);
      await send(ride.email, 'Danke fürs Mitnehmen!', `Hallo ${ride.name},\n\nzugestellt. Bewerte ${req.name} hier:\n${link('/fahrt/' + ride.token)}`);
    }
  }

  function rate(role, tok, matchId, stars, comment) {
    const ctx = role === 'sender' ? matchForRequest(tok, matchId) : matchForRide(tok, matchId);
    if (ctx.m.status !== 'zugestellt') throw new UserError('Bewerten geht erst nach der Zustellung.');
    const s = Math.min(5, Math.max(1, parseInt(stars, 10) || 0));
    db.prepare('INSERT OR IGNORE INTO ratings (match_id, by_role, stars, comment) VALUES (?,?,?,?)')
      .run(ctx.m.id, role, s, clean(comment, 400) || null);
  }

  function ratingsFor(matchId) {
    return db.prepare('SELECT * FROM ratings WHERE match_id = ?').all(matchId);
  }

  // Durchschnittsbewertung eines Fahrers (über seine E-Mail, Fahrten hinweg).
  function driverRating(email) {
    return db.prepare(`SELECT ROUND(AVG(r.stars),1) AS avg, COUNT(*) AS n FROM ratings r
      JOIN matches m ON m.id = r.match_id JOIN rides d ON d.id = m.ride_id
      WHERE r.by_role = 'sender' AND d.email = ?`).get(email);
  }

  function stats() {
    const one = (sql) => db.prepare(sql).get();
    return {
      requests: one('SELECT COUNT(*) AS n FROM requests').n,
      open: one("SELECT COUNT(*) AS n FROM requests WHERE status = 'offen'").n,
      rides: one('SELECT COUNT(*) AS n FROM rides').n,
      matched: one("SELECT COUNT(*) AS n FROM requests WHERE status IN ('vermittelt','unterwegs','zugestellt')").n,
      delivered: one("SELECT COUNT(*) AS n FROM requests WHERE status = 'zugestellt'").n,
      gmv: one("SELECT COALESCE(SUM(price_driver + price_fee),0) AS n FROM requests WHERE status IN ('vermittelt','unterwegs','zugestellt')").n,
      fees: one("SELECT COALESCE(SUM(price_fee),0) AS n FROM requests WHERE status IN ('vermittelt','unterwegs','zugestellt')").n,
      avgStars: one('SELECT ROUND(AVG(stars),1) AS n FROM ratings').n,
    };
  }

  return {
    q, createRequest, createRide, ridesForRequest, requestsForRide,
    driverOffer, adminPropose, driverAccept, driverDecline, senderAccept, confirmCode,
    rate, ratingsFor, driverRating, stats, setRidePrefs, setRequestPrefs,
  };
}

module.exports = { createMarket, UserError, MATCH_LABEL, REQUEST_LABEL };
