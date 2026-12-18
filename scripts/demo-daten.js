'use strict';
// Legt Beispieldaten für eine Vorführung an: node scripts/demo-daten.js
// Nutzt dieselbe Datenbank wie der Server (DB_FILE).
const { createApp } = require('../src/app');

const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

(async () => {
  const { market, db } = createApp({ dbFile: process.env.DB_FILE || './data/nimmmalmit.db', env: { BASE_URL: process.env.BASE_URL } });
  const rides = [
    ['Paul M.', 'Mannheim', 'Frankfurt, Erfurt, Leipzig', 'Berlin', 2, 'L', 'Kombi'],
    ['Sina K.', 'Köln', 'Dortmund, Bremen', 'Hamburg', 3, 'M', 'Golf'],
    ['Jonas R.', 'Stuttgart', 'Würzburg', 'Leipzig', 5, 'XL', 'Transporter'],
    ['Mia T.', 'München', 'Nürnberg', 'Berlin', 4, 'M', 'Kombi'],
    ['Ali D.', 'Frankfurt', '', 'Hamburg', 6, 'L', 'SUV'],
  ];
  const tokens = [];
  for (const [name, from_city, via, to_city, d, max_size, vehicle] of rides) {
    const { ride } = await market.createRide({ name, email: `${name.split(' ')[0].toLowerCase()}@beispiel.de`, from_city, via, to_city, date: day(d), max_size, vehicle, agb: 1 });
    tokens.push(ride.token);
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
  const reqTokens = [];
  for (const [name, from_city, to_city, a, b, size, description] of reqs) {
    const { request } = await market.createRequest({ name, email: `${name.split(' ')[0].toLowerCase()}@beispiel.de`, phone: '0170 0000000', from_city, to_city, date_from: day(a), date_to: day(b), size, description, agb: 1 });
    reqTokens.push(request);
  }
  // Ein paar Vorgänge in verschiedenen Stadien
  const m1 = await market.driverOffer(tokens[0], reqTokens[0].id); // Anna: Angebot von Paul
  const m2 = await market.driverOffer(tokens[2], reqTokens[3].id);
  const c2 = await market.senderAccept(reqTokens[3].token, m2.id);
  await market.confirmCode(tokens[2], m2.id, 'pickup', c2.pickup_code);
  await market.confirmCode(tokens[2], m2.id, 'delivery', c2.delivery_code);
  market.rate('sender', reqTokens[3].token, m2.id, 5, 'Super nett, Sofa heil angekommen');
  const m3 = await market.driverOffer(tokens[1], reqTokens[2].id);
  await market.senderAccept(reqTokens[2].token, m3.id);
  console.log('Demo-Daten angelegt.');
  console.log('Absender (Angebot offen):', `/sendung/${reqTokens[0].token}`);
  console.log('Absender (bestätigt):   ', `/sendung/${reqTokens[2].token}`);
  console.log('Fahrer Paul:            ', `/fahrt/${tokens[0]}`);
  console.log('Fahrer Sina:            ', `/fahrt/${tokens[1]}`);
  void m1; db.close();
})();
