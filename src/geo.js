'use strict';

// Städte mit Koordinaten (Breite, Länge). Reicht für das MVP; später durch
// eine Geocoding-API ersetzen.
const CITIES = {
  'Aachen': [50.776, 6.084], 'Augsburg': [48.371, 10.898], 'Bamberg': [49.898, 10.902],
  'Berlin': [52.520, 13.405], 'Bielefeld': [52.030, 8.532], 'Bochum': [51.482, 7.216],
  'Bonn': [50.737, 7.098], 'Braunschweig': [52.269, 10.521], 'Bremen': [53.079, 8.802],
  'Chemnitz': [50.828, 12.921], 'Darmstadt': [49.873, 8.651], 'Dortmund': [51.514, 7.468],
  'Dresden': [51.050, 13.738], 'Duisburg': [51.434, 6.762], 'Düsseldorf': [51.227, 6.774],
  'Erfurt': [50.978, 11.029], 'Essen': [51.456, 7.012], 'Frankfurt': [50.110, 8.682],
  'Freiburg': [47.999, 7.842], 'Gießen': [50.584, 8.678], 'Göttingen': [51.541, 9.916],
  'Halle': [51.483, 11.970], 'Hamburg': [53.551, 9.994], 'Hannover': [52.375, 9.732],
  'Heidelberg': [49.399, 8.672], 'Hof': [50.313, 11.912], 'Ingolstadt': [48.766, 11.426],
  'Kaiserslautern': [49.444, 7.769], 'Karlsruhe': [49.007, 8.404], 'Kassel': [51.312, 9.479],
  'Kiel': [54.323, 10.123], 'Koblenz': [50.356, 7.594], 'Köln': [50.938, 6.960],
  'Leipzig': [51.340, 12.375], 'Lübeck': [53.866, 10.687], 'Magdeburg': [52.120, 11.627],
  'Mainz': [49.999, 8.273], 'Mannheim': [49.488, 8.466], 'München': [48.137, 11.575],
  'Münster': [51.961, 7.626], 'Nürnberg': [49.452, 11.077], 'Osnabrück': [52.280, 8.047],
  'Potsdam': [52.391, 13.065], 'Regensburg': [49.013, 12.102], 'Rostock': [54.092, 12.099],
  'Saarbrücken': [49.240, 6.997], 'Stuttgart': [48.776, 9.183], 'Ulm': [48.401, 9.988],
  'Wiesbaden': [50.078, 8.240], 'Würzburg': [49.791, 9.953], 'Wuppertal': [51.256, 7.150],
};

const ROAD_FACTOR = 1.25; // Luftlinie -> Straßenkilometer, grob
const SIZES = {
  S: { label: 'klein', factor: 0.6, hint: 'Schuhkarton, Bild, Tasche – bis ca. 10 kg' },
  M: { label: 'mittel', factor: 1.0, hint: 'Koffer, Umzugskarton, Kiste' },
  L: { label: 'groß', factor: 1.5, hint: 'halber Kofferraum, z. B. Kinderwagen' },
  XL: { label: 'Sperrgut', factor: 2.5, hint: 'Möbel, Waschmaschine – Transporter/Anhänger' },
};
const SIZE_ORDER = ['S', 'M', 'L', 'XL'];

const SEAT_EUR_PER_KM = 0.065; // grob: Mitfahr-Sitzplatz auf Fernstrecken
const FEE_RATE = 0.17;
const FEE_MIN = 3;

function normCity(name) {
  if (!name) return null;
  const n = String(name).trim().toLowerCase();
  return Object.keys(CITIES).find((c) => c.toLowerCase() === n) || null;
}

function haversine(a, b) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLon = toRad(b[1] - a[1]);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

function km(a, b) {
  const pa = CITIES[a];
  const pb = CITIES[b];
  if (!pa || !pb) throw new Error(`Unbekannte Stadt: ${!pa ? a : b}`);
  return haversine(pa, pb) * ROAD_FACTOR;
}

function routeKm(route) {
  let sum = 0;
  for (let i = 0; i < route.length - 1; i++) sum += km(route[i], route[i + 1]);
  return sum;
}

function price(from, to, size) {
  const distance = Math.round(km(from, to));
  const seat = Math.max(8, Math.round(distance * SEAT_EUR_PER_KM));
  const driver = Math.max(5, Math.round(seat * SIZES[size].factor));
  const fee = Math.max(FEE_MIN, Math.round(driver * FEE_RATE));
  return { distance, seat, driver, fee, total: driver + fee };
}

// Kleinster Umweg, wenn Abholort P und Zielort D (in dieser Reihenfolge)
// in die Route eingefügt werden. Gibt Umweg in km zurück.
function detour(route, P, D) {
  const base = routeKm(route);
  let best = Infinity;
  for (let i = 0; i < route.length - 1; i++) {
    for (let j = i; j < route.length - 1; j++) {
      const r = route.slice(0, i + 1).concat([P]);
      if (i === j) r.push(D, ...route.slice(i + 1));
      else r.push(...route.slice(i + 1, j + 1), D, ...route.slice(j + 1));
      best = Math.min(best, routeKm(r.filter((c, k) => k === 0 || c !== r[k - 1])) - base);
    }
  }
  return Math.max(0, best);
}

function maxDetour(route) {
  return Math.max(25, routeKm(route) * 0.1);
}

function sizeFits(rideMax, reqSize) {
  return SIZE_ORDER.indexOf(rideMax) >= SIZE_ORDER.indexOf(reqSize);
}

// Art der Sachen: Absender wählen eine, Fahrer haken an, was sie mitnehmen.
const CATEGORIES = {
  paket: 'Paket, Karton, Tasche', essen: 'Essen & Kühlware', zerbrechlich: 'Zerbrechliches',
  elektronik: 'Elektronik', moebel: 'Möbel & Sperriges', pflanzen: 'Pflanzen',
};
const DETOUR_CHOICES = [5, 10, 25, 50];
const acceptsList = (ride) => (ride.accepts ? ride.accepts.split(',').filter((c) => CATEGORIES[c]) : Object.keys(CATEGORIES));

// Prüft, ob eine Anfrage zu einer Fahrt passt. Gibt null oder {detourKm} zurück.
function matchRideRequest(ride, req) {
  if (!sizeFits(ride.max_size, req.size)) return null;
  if (ride.date < req.date_from || ride.date > req.date_to) return null;
  const route = rideRoute(ride);
  const d = detour(route, req.from_city, req.to_city);
  if (d > maxDetour(route)) return null;
  // Vorlieben des Fahrers: Art der Sachen und eigener Höchst-Umweg
  if (req.category && !acceptsList(ride).includes(req.category)) return null;
  if (ride.max_detour_km != null && d > ride.max_detour_km) return null;
  return { detourKm: Math.round(d) };
}

function rideRoute(ride) {
  const via = (ride.via || '').split(',').map(normCity).filter(Boolean);
  return [ride.from_city, ...via, ride.to_city];
}

module.exports = {
  CITIES, SIZES, SIZE_ORDER, FEE_RATE, CATEGORIES, DETOUR_CHOICES, acceptsList,
  normCity, km, routeKm, price, detour, maxDetour, sizeFits, matchRideRequest, rideRoute,
};
