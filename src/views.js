'use strict';
const { html, raw } = require('./html');
const geo = require('./geo');
const { MATCH_LABEL, REQUEST_LABEL } = require('./market');

const CONTACT = process.env.CONTACT_EMAIL || 'hallo@nimmmalmit.de';
const fmtDate = (d) => (d ? d.split('-').reverse().join('.') : '');
const eur = (n) => `${n} €`;

const logo = html`<svg class="logo-mark" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="6" fill="#0b4c8c"/><rect x="3" y="3" width="26" height="26" rx="4" fill="none" stroke="#fff" stroke-width="1.6"/><path d="M9 22V12h6l-3-3M9 12l3 3" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><rect x="16" y="16" width="8" height="6" rx="1" fill="#f6b400"/></svg>`;

function layout(title, body, { admin = false, desc } = {}) {
  return html`<!doctype html>
<html lang="de"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title ? title + ' – ' : ''}nimmmalmit</title>
<meta name="description" content="${desc || 'Du fährst sowieso. Nimm was mit. nimmmalmit verbindet Fahrten mit Menschen, die auf genau dieser Strecke etwas verschicken wollen.'}">
<link rel="stylesheet" href="/static/style.css">
<link rel="icon" href="/static/favicon.svg" type="image/svg+xml">
</head><body${admin ? raw(' class="admin"') : ''}>
<header class="top"><div class="wrap top-in">
  <a class="brand" href="${admin ? '/admin' : '/'}">${logo}<span>nimmmalmit</span>${admin ? html`<em>Backoffice</em>` : ''}</a>
  <nav>${admin
    ? html`<a href="/admin">Übersicht</a><a href="/admin/mails">Postausgang</a><a href="/">Zur Website</a>`
    : html`<a class="hide-sm" href="/#so-gehts">So funktioniert's</a><a class="hide-sm" href="/#fragen">Fragen</a><a class="btn btn-ghost" href="/fahrt-anbieten">Fahrt anbieten</a><a class="btn" href="/mitgeben">Etwas mitgeben</a>`}</nav>
</div></header>
<main>${body}</main>
${admin ? '' : footer()}
<script src="/static/app.js" defer></script>
</body></html>`;
}

function footer() {
  return html`<footer class="foot"><div class="wrap foot-grid">
  <div><a class="brand brand-light" href="/">${logo}<span>nimmmalmit</span></a>
  <p>Wer eine Strecke sowieso fährt, nimmt Sachen im Kofferraum mit – zum Preis eines Mitfahrer-Platzes.</p></div>
  <div><h4>Mitmachen</h4><a href="/mitgeben">Etwas mitgeben</a><a href="/fahrt-anbieten">Fahrt anbieten</a><a href="/#groessen">Was passt rein?</a></div>
  <div><h4>Kontakt</h4><a href="mailto:${CONTACT}">${CONTACT}</a><a href="/impressum">Impressum</a><a href="/datenschutz">Datenschutz</a><a href="/regeln">Regeln & verbotene Güter</a></div>
</div><div class="wrap foot-copy">© ${new Date().getFullYear()} nimmmalmit – Testphase</div></footer>`;
}

const cityList = html`<datalist id="cities">${Object.keys(geo.CITIES).map((c) => html`<option value="${c}">`)}</datalist>`;

const sizeIcon = (s) => {
  const boxes = { S: [[10, 18, 12, 8]], M: [[6, 12, 20, 14]], L: [[3, 9, 26, 17], [3, 17, 26, 0]], XL: [[2, 6, 28, 18]] }[s];
  return html`<svg class="size-ico" viewBox="0 0 32 30" aria-hidden="true">${boxes.map(([x, y, w, h]) => h
    ? html`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5" fill="#e8f0f8" stroke="#0b4c8c" stroke-width="1.6"/><line x1="${x + w / 2}" y1="${y}" x2="${x + w / 2}" y2="${y + h}" stroke="#0b4c8c" stroke-width="1.2"/>`
    : html`<line x1="${x}" y1="${y}" x2="${x + w}" y2="${y}" stroke="#0b4c8c" stroke-width="1.2"/>`)}${s === 'XL' ? html`<rect x="1" y="25" width="30" height="3" fill="#f6b400"/>` : ''}</svg>`;
};

function errorsBox(errors) {
  if (!errors || !errors.length) return '';
  return html`<div class="alert" role="alert"><strong>Bitte prüfe noch:</strong><ul>${errors.map((e) => html`<li>${e}</li>`)}</ul></div>`;
}

function home() {
  const faq = [
    ['Was ist nimmmalmit?', 'Eine Mitfahrzentrale für Sachen. Wer eine Strecke sowieso fährt, nimmt im freien Kofferraum etwas mit. Wer etwas verschicken will, findet so jemanden, der genau dorthin fährt.'],
    ['Was kostet eine Mitnahme?', 'Ungefähr so viel wie ein Mitfahrer-Platz auf der Strecke, gestaffelt nach Größe. Dazu kommt eine Vermittlungsgebühr von 17 %, mindestens 3 €. Den genauen Preis siehst du sofort beim Eintragen.'],
    ['Wie läuft eine Mitnahme ab?', 'Du trägst ein, was mit soll. Passende Fahrer sehen deine Anfrage und bieten an. Du bestätigst, bekommst die Kontaktdaten und zwei Codes: einen für die Abholung, einen für den Empfänger. So ist jede Übergabe nachvollziehbar.'],
    ['Wie wird bezahlt?', 'In der Testphase zahlst du den Fahreranteil direkt bei der Abholung. Bezahlung über die Plattform mit Treuhand folgt.'],
    ['Was darf nicht mitgenommen werden?', 'Keine Gefahrgüter, Waffen, Drogen, Tiere, Bargeld, verderbliche Ware ohne Absprache und nichts, dessen Inhalt der Fahrer nicht sehen darf. Fahrer dürfen jede Sendung vorher anschauen.'],
    ['Was passiert, wenn etwas kaputtgeht?', 'In der Testphase haftet der Fahrer wie bei einem privaten Gefallen. Gib den Wert an und pack gut ein. Ein Schutzpaket mit Versicherung ist in Vorbereitung.'],
  ];
  return layout('', html`
<section class="hero"><div class="wrap hero-grid">
  <div>
    <p class="eyebrow">Mitfahrzentrale für Sachen</p>
    <h1>Du fährst sowieso.<br>Nimm was mit.</h1>
    <p class="lead">Die meisten Autos fahren mit leerem Kofferraum. nimmmalmit verbindet deine Fahrt mit Menschen, die auf genau dieser Strecke etwas verschicken wollen – bezahlt wie ein Mitfahrer-Platz.</p>
    <form class="quick" action="/mitgeben" method="get" data-price-form>
      <label><span>Von</span><input name="from_city" list="cities" placeholder="z. B. Frankfurt" autocomplete="off" required></label>
      <label><span>Nach</span><input name="to_city" list="cities" placeholder="z. B. Berlin" autocomplete="off" required></label>
      <label class="q-size"><span>Größe</span><select name="size">${geo.SIZE_ORDER.map((s) => html`<option value="${s}"${s === 'M' ? raw(' selected') : ''}>${s} – ${geo.SIZES[s].label}</option>`)}</select></label>
      <button class="btn btn-lg">Preis &amp; Fahrten finden</button>
    </form>
    <p class="price-live" data-price-out aria-live="polite"></p>
    <p class="small">Du fährst selbst eine Strecke? <a href="/fahrt-anbieten">Fahrt anbieten</a></p>
  </div>
  <div class="sign" aria-hidden="true">
    <div class="sign-in">
      <div class="sign-top">→ ab Mannheim</div>
      <div class="sign-row"><span class="shield">A 5</span><b>Frankfurt</b><i>80</i></div>
      <div class="sign-row"><span class="shield">A 9</span><b>Berlin</b><i>620</i></div>
      <div class="sign-plate"><small>Mitnahme ab Frankfurt</small><b>1 Weihnachtsbraten</b><em>wie 1 Platz</em></div>
    </div>
  </div>
</div>${cityList}</section>

<section class="trust"><div class="wrap trust-in">
  <span>Eintragen kostenlos, ohne Konto</span><span>Preis wie ein Mitfahrer-Platz</span><span>Abhol- &amp; Zustellcode für jede Übergabe</span><span>Fahrer mit Bewertungen</span>
</div></section>

<section class="sec" id="so-gehts"><div class="wrap">
  <h2>So funktioniert nimmmalmit</h2>
  <p class="sub">Von „Kannst du mir was mitnehmen?“ bis zur Übergabe in vier Schritten.</p>
  <ol class="steps">
    <li><b>Eintragen</b><span>Was soll mit, von wo nach wo, bis wann. Den Preis siehst du sofort.</span></li>
    <li><b>Passende Fahrt</b><span>Fahrer auf deiner Strecke sehen die Anfrage und bieten an. Umweg höchstens rund 10 %.</span></li>
    <li><b>Bestätigen</b><span>Du nimmst ein Angebot an und bekommst Kontakt, Abholcode und Zustellcode.</span></li>
    <li><b>Übergabe</b><span>Code bei Abholung, Code bei Ankunft. Danach bewertet ihr euch gegenseitig.</span></li>
  </ol>
</div></section>

<section class="sec sec-tight"><div class="wrap split">
  <div class="split-a"><h3>Du willst etwas verschicken</h3><p>Für alles, was für die Post zu groß, zu wertvoll oder zu eilig ist.</p>
    <ul class="checks"><li>Günstiger als Kurier oder Spedition</li><li>Persönliche Übergabe statt Paketshop</li><li>Kleinanzeigen „nur Abholung“ – auch aus 500 km</li></ul>
    <a class="btn" href="/mitgeben">Etwas mitgeben</a></div>
  <div class="split-b"><h3>Du fährst eine Strecke</h3><p>Pendler, Wochenendfahrer, Umzüge: Dein Kofferraum fährt sowieso mit.</p>
    <ul class="checks"><li>Geld für Platz, der sonst leer bleibt</li><li>Du entscheidest, was du mitnimmst</li><li>Link zu deiner Mitfahr-Fahrt genügt</li></ul>
    <a class="btn btn-white" href="/fahrt-anbieten">Fahrt anbieten</a></div>
</div></section>

<section class="sec sec-grey"><div class="wrap story">
  <div><h2>Entstanden auf der Strecke Mannheim – Berlin</h2>
  <p class="lead">Jedes Wochenende Mannheim – Berlin, die Fahrt bei der Mitfahrzentrale eingestellt. Und fast jedes Mal kam die Frage: „Kannst du mir etwas nach Berlin mitnehmen?“</p>
  <p>Mal war es ein Bild, mal ein Paket – und einmal ein Weihnachtsbraten, der in Frankfurt vergessen wurde und pünktlich in Berlin ankam. Bezahlt wurde einfach der Preis für einen Mitfahrer. Aus diesen Fahrten ist nimmmalmit entstanden.</p></div>
  <div class="stat"><b>1,46</b><p><strong>Personen sitzen im Schnitt in einem Pkw.</strong> Fast jede Fernfahrt hat also Platz im Kofferraum.</p>
  <small>Quelle: <a href="https://www.oekotest.de/freizeit-technik/Individualverkehr_600496_1.html" rel="noopener">Ökotest, nach Angaben der Bundesregierung</a></small></div>
</div></section>

<section class="sec" id="groessen"><div class="wrap">
  <h2>Was passt in welchen Kofferraum?</h2>
  <p class="sub">Vier Größen, damit Fahrer sofort sehen, ob es passt.</p>
  <div class="sizes">${geo.SIZE_ORDER.map((s) => html`<div class="size">${sizeIcon(s)}<span class="tag">${s}</span><b>${geo.SIZES[s].label}</b><p>${geo.SIZES[s].hint}</p><small>${Math.round(geo.SIZES[s].factor * 100)} % eines Sitzplatzes</small></div>`)}</div>
</div></section>

<section class="sec sec-grey" id="fragen"><div class="wrap faq">
  <div><h2>Häufige Fragen</h2><p>Noch etwas offen? Schreib uns an <a href="mailto:${CONTACT}">${CONTACT}</a>.</p></div>
  <div>${faq.map(([qq, a]) => html`<details><summary>${qq}</summary><p>${a}</p></details>`)}</div>
</div></section>

<section class="cta"><div class="wrap cta-in">
  <div><h2>Wohin soll's gehen?</h2><p>Eintragen dauert zwei Minuten. Wir melden uns, sobald es passt.</p></div>
  <div><a class="btn btn-white" href="/mitgeben">Etwas mitgeben</a> <a class="btn btn-outline" href="/fahrt-anbieten">Fahrt anbieten</a></div>
</div></section>`);
}

const field = (label, input, hint) => html`<label class="field"><span>${label}</span>${input}${hint ? html`<small>${hint}</small>` : ''}</label>`;
const val = (v, k) => (v && v[k] != null ? v[k] : '');

function requestForm(v = {}, errors) {
  const size = v.size || 'M';
  return layout('Etwas mitgeben', html`
<section class="page"><div class="wrap form-grid">
  <form method="post" action="/mitgeben" class="card form" data-price-form novalidate>
    <h1>Etwas mitgeben</h1><p class="sub">Trag ein, was mit soll. Den Preis siehst du sofort, passende Fahrten direkt danach.</p>
    ${errorsBox(errors)}
    <fieldset><legend>Strecke &amp; Zeitraum</legend>
      <div class="row">${field('Abholort', html`<input name="from_city" list="cities" value="${val(v, 'from_city')}" required autocomplete="off">`)}
      ${field('Zielort', html`<input name="to_city" list="cities" value="${val(v, 'to_city')}" required autocomplete="off">`)}</div>
      <div class="row">${field('Frühestens am', html`<input type="date" name="date_from" value="${val(v, 'date_from')}" required>`)}
      ${field('Spätestens am', html`<input type="date" name="date_to" value="${val(v, 'date_to')}">`, 'Je größer der Zeitraum, desto mehr Fahrten passen.')}</div>
    </fieldset>
    <fieldset><legend>Was soll mit?</legend>
      <div class="size-pick">${geo.SIZE_ORDER.map((s) => html`<label><input type="radio" name="size" value="${s}"${s === size ? raw(' checked') : ''}><span>${sizeIcon(s)}<b>${s} – ${geo.SIZES[s].label}</b><small>${geo.SIZES[s].hint}</small></span></label>`)}</div>
      <div class="field"><span class="lbl">Art der Sache</span><div class="chips">${Object.entries(geo.CATEGORIES).map(([k, l]) => html`<label class="chip"><input type="radio" name="category" value="${k}"${(v.category || 'paket') === k ? raw(' checked') : ''}><span>${l}</span></label>`)}</div>
      <small class="hint">Es sehen nur Fahrer deine Anfrage, die so etwas mitnehmen.</small></div>
      ${field('Beschreibung', html`<textarea name="description" rows="3" required placeholder="z. B. Gerahmtes Bild 60 × 80 cm, gut verpackt">${val(v, 'description')}</textarea>`)}
      <div class="row">${field('Warenwert in € (optional)', html`<input type="number" min="0" name="item_value" value="${val(v, 'item_value')}">`)}
      ${field('Link zur Kleinanzeige (optional)', html`<input type="url" name="listing_url" value="${val(v, 'listing_url')}" placeholder="https://">`)}</div>
    </fieldset>
    <fieldset><legend>Deine Kontaktdaten</legend>
      <div class="row">${field('Name', html`<input name="name" value="${val(v, 'name')}" required autocomplete="name">`)}
      ${field('E-Mail', html`<input type="email" name="email" value="${val(v, 'email')}" required autocomplete="email">`)}</div>
      ${field('Telefon / WhatsApp (optional)', html`<input name="phone" value="${val(v, 'phone')}" autocomplete="tel">`, 'Bekommt der Fahrer erst, wenn du sein Angebot bestätigt hast.')}
    </fieldset>
    <fieldset><legend>Deine Vorlieben</legend>
      <label class="check"><input type="checkbox" name="rated_only" value="1"${v.rated_only ? raw(' checked') : ''}> Nur Fahrer, die schon Bewertungen haben</label>
      <input type="hidden" name="prefs" value="1">
    </fieldset>
    <label class="check"><input type="checkbox" name="agb" value="1"${v.agb ? raw(' checked') : ''}> Ich schicke nichts aus der Liste der <a href="/regeln" target="_blank">verbotenen Güter</a> und habe die <a href="/datenschutz" target="_blank">Datenschutzhinweise</a> gelesen.</label>
    <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
    <button class="btn btn-lg">Anfrage eintragen</button>
  </form>
  <aside class="card side sticky">
    <h3>Dein Preis</h3>
    <div class="price-box" data-price-out><p class="muted">Abholort, Zielort und Größe wählen.</p></div>
    <h3>So geht es weiter</h3>
    <ol class="mini"><li>Passende Fahrer sehen deine Anfrage und bieten an.</li><li>Du bestätigst ein Angebot per Link aus der E-Mail.</li><li>Ihr bekommt Kontakt und Codes für Abholung und Zustellung.</li></ol>
  </aside>
</div>${cityList}</section>`);
}

// Vorlieben-Felder für Fahrer (Formular „Fahrt anbieten“ und Seite der Fahrt).
function prefsFields(v) {
  const acc = v ? [].concat(v.accepts == null ? Object.keys(geo.CATEGORIES) : v.accepts).flatMap((x) => String(x).split(',')) : Object.keys(geo.CATEGORIES);
  const det = v && v.max_detour_km ? Number(v.max_detour_km) : '';
  return html`<div class="chips">${Object.entries(geo.CATEGORIES).map(([k, l]) => html`<label class="chip"><input type="checkbox" name="accepts" value="${k}"${acc.includes(k) ? raw(' checked') : ''}><span>${l}</span></label>`)}</div>
  ${field('Höchstens so viel Umweg', html`<select name="max_detour_km"><option value="">Standard (bis 25 km)</option>${geo.DETOUR_CHOICES.map((d) => html`<option value="${d}"${det === d ? raw(' selected') : ''}>${d} km</option>`)}</select>`)}
  <input type="hidden" name="prefs" value="1">`;
}

function rideForm(v = {}, errors) {
  const size = v.max_size || 'M';
  return layout('Fahrt anbieten', html`
<section class="page"><div class="wrap form-grid">
  <form method="post" action="/fahrt-anbieten" class="card form" novalidate>
    <h1>Fahrt anbieten</h1><p class="sub">Du fährst sowieso? Trag deine Strecke ein und sieh sofort, wer etwas mitgeben will.</p>
    ${errorsBox(errors)}
    <fieldset><legend>Deine Fahrt</legend>
      <div class="row">${field('Start', html`<input name="from_city" list="cities" value="${val(v, 'from_city')}" required autocomplete="off">`)}
      ${field('Ziel', html`<input name="to_city" list="cities" value="${val(v, 'to_city')}" required autocomplete="off">`)}</div>
      ${field('Zwischenstopps (optional)', html`<input name="via" value="${val(v, 'via')}" placeholder="z. B. Frankfurt, Erfurt">`, 'Städte, durch die du fährst, mit Komma getrennt. Mehr Stopps, mehr Treffer.')}
      <div class="row">${field('Datum', html`<input type="date" name="date" value="${val(v, 'date')}" required>`)}
      ${field('Fahrzeug (optional)', html`<input name="vehicle" value="${val(v, 'vehicle')}" placeholder="z. B. Kombi, Transporter">`)}</div>
      ${field('Link zu deiner Mitfahr-Fahrt (optional)', html`<input type="url" name="ride_url" value="${val(v, 'ride_url')}" placeholder="https://www.blablacar.de/…">`, 'Wenn du die Fahrt schon bei einer Mitfahrzentrale anbietest.')}
    </fieldset>
    <fieldset><legend>Wie viel Platz ist frei?</legend>
      <div class="size-pick">${geo.SIZE_ORDER.map((s) => html`<label><input type="radio" name="max_size" value="${s}"${s === size ? raw(' checked') : ''}><span>${sizeIcon(s)}<b>bis ${s}</b><small>${geo.SIZES[s].hint}</small></span></label>`)}</div>
    </fieldset>
    <fieldset><legend>Was nimmst du mit?</legend>
      ${prefsFields(v.prefs ? v : null)}
      <small class="hint">Zum Wischen bekommst du nur, was zu diesen Vorlieben passt.</small>
    </fieldset>
    <fieldset><legend>Deine Kontaktdaten</legend>
      <div class="row">${field('Name', html`<input name="name" value="${val(v, 'name')}" required autocomplete="name">`)}
      ${field('E-Mail', html`<input type="email" name="email" value="${val(v, 'email')}" required autocomplete="email">`)}</div>
      ${field('Telefon / WhatsApp (optional)', html`<input name="phone" value="${val(v, 'phone')}" autocomplete="tel">`)}
    </fieldset>
    <label class="check"><input type="checkbox" name="agb" value="1"${v.agb ? raw(' checked') : ''}> Ich nehme nur mit, was ich vorher angesehen habe, und halte mich an die <a href="/regeln" target="_blank">Regeln für Fahrer</a>.</label>
    <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
    <button class="btn btn-lg">Fahrt eintragen</button>
  </form>
  <aside class="card side sticky">
    <h3>Was du bekommst</h3>
    <p>Pro Mitnahme ungefähr den Preis eines Mitfahrer-Platzes, je nach Größe:</p>
    <ul class="mini">${geo.SIZE_ORDER.map((s) => html`<li><b>${s}</b> – ${Math.round(geo.SIZES[s].factor * 100)} % eines Sitzplatzes</li>`)}</ul>
    <p class="muted">Beispiel Mannheim → Berlin, Größe M: ${eur(geo.price('Mannheim', 'Berlin', 'M').driver)} für dich.</p>
  </aside>
</div>${cityList}</section>`);
}

const pill = (status, labels) => html`<span class="pill pill-${status}">${labels[status] || status}</span>`;

function sizeTxt(s) { return `${s} – ${geo.SIZES[s].label}`; }

function stars(n) { return n ? `${'★'.repeat(Math.round(n))}${'☆'.repeat(5 - Math.round(n))}` : ''; }

function ratingForm(action, role) {
  return html`<form method="post" action="${action}" class="rate"><input type="hidden" name="role" value="${role}">
  <div class="stars">${[5, 4, 3, 2, 1].map((n) => html`<input type="radio" id="s${n}" name="stars" value="${n}"${n === 5 ? raw(' checked') : ''}><label for="s${n}" title="${n} Sterne">★</label>`)}</div>
  <input name="comment" placeholder="Kurzer Kommentar (optional)"><button class="btn btn-sm">Bewerten</button></form>`;
}

function sendung(req, { matches, hits, msg, err, ratingOf, ratingsFor }) {
  const live = matches.filter((m) => m.status !== 'abgelehnt');
  const done = live.find((m) => ['bestaetigt', 'abgeholt', 'zugestellt'].includes(m.m.status));
  const offers = live.filter((m) => m.m.status === 'fahrer_ok');
  return layout('Deine Sendung', html`
<section class="page"><div class="wrap narrow">
  ${msg ? html`<div class="notice">${msg}</div>` : ''}${err ? html`<div class="alert">${err}</div>` : ''}
  <div class="card">
    <div class="head-row"><div><p class="eyebrow">Sendung #${req.id}</p><h1>${req.from_city} → ${req.to_city}</h1></div>${pill(req.status, REQUEST_LABEL)}</div>
    <dl class="facts"><div><dt>Was</dt><dd>${req.description}</dd></div><div><dt>Größe</dt><dd>${sizeTxt(req.size)}</dd></div>
    ${req.category ? html`<div><dt>Art</dt><dd>${geo.CATEGORIES[req.category]}</dd></div>` : ''}
    <div><dt>Zeitraum</dt><dd>${fmtDate(req.date_from)} – ${fmtDate(req.date_to)}</dd></div>
    <div><dt>Preis</dt><dd><b>${eur(req.price_driver + req.price_fee)}</b> <small>(${eur(req.price_driver)} Fahrer + ${eur(req.price_fee)} Vermittlung)</small></dd></div></dl>
    ${timeline(req.status)}
    ${req.status === 'offen' ? html`<form method="post" action="/sendung/${req.token}/vorlieben" class="prefs-inline"><label class="check"><input type="checkbox" name="rated_only" value="1"${req.rated_only ? raw(' checked') : ''}> Nur Fahrer mit Bewertungen</label><button class="btn btn-xs btn-ghost">Speichern</button></form>` : ''}
  </div>
  ${done ? confirmedCard(done, 'sender', req, ratingsFor(done.m.id)) : ''}
  ${!done ? swipeDeck('Angebote durchwischen', 'Nach rechts wischen = Fahrer annehmen, nach links = überspringen.', offers.map(({ m, ride }) => {
    const r = ratingOf(ride.email);
    return { yes: `/sendung/${req.token}/annehmen/${m.id}`, body: html`<p class="eyebrow">Angebot</p>
      <h3 class="swipe-route">${ride.name}</h3>
      <p>${r && r.n ? html`<span class="stars-s">${stars(r.avg)}</span> ${r.n} Bewertung${r.n === 1 ? '' : 'en'}` : html`<span class="tag tag-new">Neu dabei</span>`}</p>
      <dl class="swipe-facts"><div><dt>Fahrt</dt><dd>${fmtDate(ride.date)}</dd></div>
      <div><dt>Strecke</dt><dd>${ride.from_city}${ride.via ? ` über ${ride.via}` : ''} → ${ride.to_city}</dd></div>
      ${ride.vehicle ? html`<div><dt>Auto</dt><dd>${ride.vehicle}</dd></div>` : ''}</dl>` };
  }), 'Annehmen') : ''}
  ${!done && offers.length ? html`<div class="card" data-swipe-list><h2>Angebote von Fahrern</h2>${offers.map(({ m, ride }) => {
    const r = ratingOf(ride.email);
    return html`<div class="offer"><div><b>${ride.name}</b> ${r && r.n ? html`<span class="stars-s">${stars(r.avg)} (${r.n})</span>` : html`<span class="tag tag-new">Neu</span>`}
      <p>${fmtDate(ride.date)} – ${ride.from_city}${ride.via ? ` über ${ride.via}` : ''} → ${ride.to_city}${ride.vehicle ? ` – ${ride.vehicle}` : ''}</p></div>
      <form method="post" action="/sendung/${req.token}/annehmen/${m.id}"><button class="btn">Annehmen</button></form></div>`;
  })}</div>` : ''}
  ${req.status === 'offen' ? html`<div class="card"><h2>Fahrten auf deiner Strecke</h2>
    ${hits.length ? html`<p>${hits.length === 1 ? 'Eine Fahrt passt' : `${hits.length} Fahrten passen`} gerade. Die Fahrer sind informiert; sobald einer anbietet, bekommst du eine E-Mail.</p>
    <ul class="list">${hits.map(({ ride, m }) => html`<li><b>${fmtDate(ride.date)}</b> ${ride.from_city}${ride.via ? ` über ${ride.via}` : ''} → ${ride.to_city} <small>Umweg ca. ${m.detourKm} km</small></li>`)}</ul>`
    : html`<p>Gerade fährt noch niemand passend. Deine Anfrage bleibt aktiv: Jede neue Fahrt auf der Strecke wird automatisch geprüft, und wir vermitteln auch von Hand.</p>`}</div>` : ''}
  <p class="small muted">Diese Seite ist dein persönlicher Link. Teile ihn nicht.</p>
</div></section>`);
}

function timeline(status) {
  const steps = [['offen', 'Eingetragen'], ['vermittelt', 'Fahrt bestätigt'], ['unterwegs', 'Abgeholt'], ['zugestellt', 'Zugestellt']];
  const idx = steps.findIndex(([s]) => s === status);
  return html`<ol class="tl">${steps.map(([, l], i) => html`<li class="${i <= idx ? 'on' : ''}">${l}</li>`)}</ol>`;
}

function confirmedCard({ m, ride, req }, role, reqObj, ratings) {
  const r = req || reqObj;
  const mine = ratings.find((x) => x.by_role === role);
  const other = role === 'sender' ? ride : r;
  return html`<div class="card card-ok">
  <div class="head-row"><h2>${role === 'sender' ? `Fahrer: ${ride.name}` : `Mitnahme für ${r.name}`}</h2>${pill(m.status, MATCH_LABEL)}</div>
  <p>${fmtDate(ride.date)} – ${ride.from_city} → ${ride.to_city}</p>
  <dl class="facts"><div><dt>Kontakt</dt><dd>${other.email}${other.phone ? html`<br>${other.phone}` : ''}</dd></div>
  ${role === 'sender' ? html`<div><dt>Abholcode</dt><dd class="code">${m.pickup_code}</dd><small>Zeig ihn dem Fahrer bei der Abholung.</small></div>
  <div><dt>Zustellcode</dt><dd class="code">${m.delivery_code}</dd><small>Gib ihn dem Empfänger in ${r.to_city}.</small></div>`
    : html`<div><dt>Abholen in</dt><dd>${r.from_city}</dd></div><div><dt>Du bekommst</dt><dd><b>${eur(r.price_driver)}</b> bei Abholung</dd></div>`}</dl>
  ${role === 'driver' && m.status === 'bestaetigt' ? html`<form method="post" action="/fahrt/${ride.token}/code/${m.id}" class="code-form"><input type="hidden" name="kind" value="pickup"><label>Abholcode vom Absender<input name="code" inputmode="numeric" maxlength="6" required></label><button class="btn">Abholung bestätigen</button></form>` : ''}
  ${role === 'driver' && m.status === 'abgeholt' ? html`<form method="post" action="/fahrt/${ride.token}/code/${m.id}" class="code-form"><input type="hidden" name="kind" value="delivery"><label>Zustellcode vom Empfänger<input name="code" inputmode="numeric" maxlength="6" required></label><button class="btn">Zustellung bestätigen</button></form>` : ''}
  ${m.status === 'zugestellt' ? (mine ? html`<p class="muted">Danke für deine Bewertung: ${stars(mine.stars)}</p>`
    : ratingForm(role === 'sender' ? `/sendung/${r.token}/bewerten/${m.id}` : `/fahrt/${ride.token}/bewerten/${m.id}`, role)) : ''}
</div>`;
}

function fahrt(ride, { hits, matches, msg, err, ratingsFor }) {
  const byReq = new Map(matches.map((x) => [x.m.request_id, x]));
  const proposals = matches.filter((x) => x.m.status === 'vorgeschlagen');
  const waiting = matches.filter((x) => x.m.status === 'fahrer_ok');
  const active = matches.filter((x) => ['bestaetigt', 'abgeholt', 'zugestellt'].includes(x.m.status));
  const open = hits.filter(({ req }) => !byReq.has(req.id) || byReq.get(req.id).m.status === 'abgelehnt');
  return layout('Deine Fahrt', html`
<section class="page"><div class="wrap narrow">
  ${msg ? html`<div class="notice">${msg}</div>` : ''}${err ? html`<div class="alert">${err}</div>` : ''}
  <div class="card"><div class="head-row"><div><p class="eyebrow">Fahrt am ${fmtDate(ride.date)}</p><h1>${ride.from_city}${ride.via ? html` <small>über ${ride.via}</small>` : ''} → ${ride.to_city}</h1></div><span class="tag">Platz bis ${ride.max_size}</span></div></div>
  ${active.map((x) => confirmedCard(x, 'driver', null, ratingsFor(x.m.id)))}
  <details class="card prefs"><summary><b>Deine Vorlieben</b> <span class="muted small">${ride.accepts ? geo.acceptsList(ride).map((c) => geo.CATEGORIES[c]).join(' · ') : 'Nimmt alles mit'}${ride.max_detour_km ? ` · Umweg bis ${ride.max_detour_km} km` : ''}</span></summary>
    <form method="post" action="/fahrt/${ride.token}/vorlieben" class="form">${prefsFields(ride)}<button class="btn btn-sm">Speichern</button></form></details>
  ${swipeDeck('Durchwischen', 'Nach rechts wischen = mitnehmen, nach links = nein.', [
    ...proposals.map(({ m, req }) => ({ body: reqCardBody(req, m.detour_km, 'Vorschlag für dich'), yes: `/fahrt/${ride.token}/zusagen/${m.id}`, no: `/fahrt/${ride.token}/ablehnen/${m.id}` })),
    ...open.map(({ req, m }) => ({ body: reqCardBody(req, m.detourKm, 'Mitnahme-Wunsch'), yes: `/fahrt/${ride.token}/anbieten/${req.id}` })),
  ], 'Mitnehmen')}
  ${proposals.length ? html`<div class="card" data-swipe-list><h2>Vorschläge für dich</h2>${proposals.map(({ m, req }) => reqRow(req, m.detour_km, html`
    <form method="post" action="/fahrt/${ride.token}/zusagen/${m.id}"><button class="btn">Zusagen</button></form>
    <form method="post" action="/fahrt/${ride.token}/ablehnen/${m.id}"><button class="btn btn-ghost">Nein danke</button></form>`))}</div>` : ''}
  ${waiting.length ? html`<div class="card"><h2>Angeboten, wartet auf Bestätigung</h2>${waiting.map(({ req, m }) => reqRow(req, m.detour_km, html`<span class="muted">Absender ist informiert</span>`))}</div>` : ''}
  <div class="card"${open.length ? raw(' data-swipe-list') : ''}><h2>Mitnahme-Wünsche auf deiner Strecke</h2>
  ${open.length ? open.map(({ req, m }) => reqRow(req, m.detourKm, html`<form method="post" action="/fahrt/${ride.token}/anbieten/${req.id}"><button class="btn">Mitnehmen</button></form>`))
    : html`<p>Gerade sucht niemand auf deiner Strecke. Wir schreiben dir, sobald eine passende Anfrage kommt.</p>`}</div>
  <p class="small muted">Diese Seite ist dein persönlicher Link. Teile ihn nicht.</p>
</div></section>`);
}

const ICON_NO = raw('<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>');
const ICON_YES = raw('<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>');

// Wisch-Stapel (wie bei Tinder): rechts = ja, links = nein/überspringen.
// Ohne JavaScript funktionieren die Knöpfe als normale Formulare.
function swipeDeck(title, hint, items, yesLabel) {
  if (!items.length) return '';
  return html`<div class="card swipe-wrap" data-swipe>
  <div class="head-row"><h2>${title}</h2><span class="muted small" data-swipe-count>${items.length} offen</span></div>
  <p class="muted small swipe-hint">${hint}</p>
  <div class="swipe-stack" tabindex="0" aria-label="${title}: Pfeil rechts = ${yesLabel}, Pfeil links = nein">
    ${items.map((it) => html`<article class="swipe-card">
      <span class="stamp stamp-yes" aria-hidden="true">${yesLabel}</span><span class="stamp stamp-no" aria-hidden="true">Nein</span>
      ${it.body}
      <div class="swipe-btns">
        ${it.no ? html`<form method="post" action="${it.no}"><button class="swipe-no" aria-label="Nein">${ICON_NO}</button></form>` : html`<button type="button" class="swipe-no" aria-label="Überspringen">${ICON_NO}</button>`}
        <form method="post" action="${it.yes}"><button class="swipe-yes" aria-label="${yesLabel}">${ICON_YES}</button></form>
      </div>
    </article>`)}
    <div class="swipe-empty"><b>Alles durchgesehen.</b><p class="muted">Neue Treffer kommen per E-Mail.</p></div>
  </div></div>`;
}

function reqCardBody(req, detourKm, kind) {
  return html`<p class="eyebrow">${kind}</p>
  <h3 class="swipe-route">${req.from_city} → ${req.to_city}</h3>
  <p class="swipe-what">${req.description}${req.category ? html` <span class="tag">${geo.CATEGORIES[req.category]}</span>` : ''}</p>
  <dl class="swipe-facts"><div><dt>Größe</dt><dd>${sizeTxt(req.size)}</dd></div>
  <div><dt>Wann</dt><dd>${fmtDate(req.date_from)} – ${fmtDate(req.date_to)}</dd></div>
  ${detourKm != null ? html`<div><dt>Umweg</dt><dd>ca. ${detourKm} km</dd></div>` : ''}</dl>
  <p class="swipe-earn">${eur(req.price_driver)} <small>für dich</small></p>`;
}

function reqRow(req, detourKm, actions) {
  return html`<div class="offer"><div><b>${req.from_city} → ${req.to_city}</b> <span class="tag">${req.size}</span>
  <p>${req.description}</p><small>${fmtDate(req.date_from)} – ${fmtDate(req.date_to)}${detourKm != null ? ` – Umweg ca. ${detourKm} km` : ''}</small></div>
  <div class="offer-act"><b class="earn">${eur(req.price_driver)}</b>${actions}</div></div>`;
}

function simple(title, body) {
  return layout(title, html`<section class="page"><div class="wrap narrow"><div class="card prose"><h1>${title}</h1>${body}</div></div></section>`);
}

const OPERATOR = process.env.OPERATOR || '[Betreiber: Name / Firma]';
const ADDRESS = process.env.OPERATOR_ADDRESS || '[Anschrift]';

const impressum = () => simple('Impressum', html`<p>Angaben gemäß § 5 DDG</p><p>${OPERATOR}<br>${ADDRESS}</p><p>E-Mail: <a href="mailto:${CONTACT}">${CONTACT}</a></p><p class="muted">Platzhalter – vor dem Livegang ausfüllen.</p>`);
const datenschutz = () => simple('Datenschutz', html`<p>Verantwortlich: ${OPERATOR}, ${ADDRESS}, ${CONTACT}.</p>
<p>Wir speichern die Angaben aus deinen Formularen (Name, E-Mail, optional Telefon, Strecke, Beschreibung), um Mitnahmen zu vermitteln (Art. 6 Abs. 1 lit. b DSGVO). Deine Kontaktdaten sieht die andere Seite erst, wenn ihr eine Mitnahme beide bestätigt habt.</p>
<p>Wir setzen keine Tracking-Cookies und laden keine externen Schriften oder Skripte. Server-Logs werden nach 14 Tagen gelöscht.</p>
<p>Du kannst Auskunft, Berichtigung und Löschung verlangen: ${CONTACT}.</p><p class="muted">Entwurf – vor dem Livegang rechtlich prüfen lassen.</p>`);
const regeln = () => simple('Regeln & verbotene Güter', html`<h2>Nicht erlaubt</h2><ul><li>Gefahrgut (Akkus lose, Gas, Brennbares, Chemikalien)</li><li>Waffen, Munition, Drogen, Medikamente ohne Verpackung</li><li>Tiere, Bargeld, Wertpapiere</li><li>Verschlossene Sendungen, die der Fahrer nicht ansehen darf</li></ul>
<h2>Für Fahrer</h2><ul><li>Sieh dir jede Sendung vor der Mitnahme an. Im Zweifel: ablehnen.</li><li>Bestätige Abholung und Zustellung nur mit dem richtigen Code.</li><li>Mit Mietfahrzeugen nur, wenn der Vermieter es erlaubt.</li></ul>`);

function notFound() {
  return simple('Seite nicht gefunden', html`<p>Diesen Link gibt es nicht (mehr). <a href="/">Zur Startseite</a></p>`);
}

module.exports = {
  layout, home, requestForm, rideForm, sendung, fahrt, impressum, datenschutz, regeln, notFound,
  pill, fmtDate, eur, sizeTxt, stars,
};
