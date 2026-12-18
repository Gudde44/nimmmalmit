'use strict';
const { html } = require('./html');
const { layout, pill, fmtDate, eur, stars } = require('./views');
const { MATCH_LABEL, REQUEST_LABEL } = require('./market');

function dashboard({ stats, requests, rides, matches, suggest }) {
  const kpi = (label, value, note) => html`<div class="kpi"><small>${label}</small><b>${value}</b>${note ? html`<span>${note}</span>` : ''}</div>`;
  const rate = stats.requests ? Math.round((stats.matched / stats.requests) * 100) : 0;
  return layout('Backoffice', html`
<section class="page"><div class="wrap">
  <h1>Übersicht</h1>
  <div class="kpis">
    ${kpi('Anfragen', stats.requests, `${stats.open} offen`)}
    ${kpi('Fahrten', stats.rides)}
    ${kpi('Vermittlungsquote', `${rate} %`, `${stats.matched} vermittelt`)}
    ${kpi('Zugestellt', stats.delivered)}
    ${kpi('Vermittelter Umsatz', eur(stats.gmv))}
    ${kpi('Plattform-Erlös', eur(stats.fees), 'Vermittlungsgebühren')}
    ${kpi('Ø Bewertung', stats.avgStars ? `${stats.avgStars} ★` : '–')}
  </div>

  <h2>Anfragen</h2>
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th><th>Strecke</th><th>Zeitraum</th><th>Was</th><th>Preis</th><th>Kontakt</th><th>Status</th><th>Passende Fahrten</th></tr></thead><tbody>
  ${requests.map((r) => html`<tr>
    <td><a href="/sendung/${r.token}" target="_blank">${r.id}</a></td>
    <td><b>${r.from_city} → ${r.to_city}</b><br><small>${r.distance_km} km</small></td>
    <td>${fmtDate(r.date_from)}<br><small>bis ${fmtDate(r.date_to)}</small></td>
    <td><span class="tag">${r.size}</span> ${r.description}${r.listing_url ? html` <a href="${r.listing_url}" target="_blank" rel="noopener">Inserat</a>` : ''}</td>
    <td>${eur(r.price_driver + r.price_fee)}<br><small>${eur(r.price_fee)} Gebühr</small></td>
    <td>${r.name}<br><small><a href="mailto:${r.email}">${r.email}</a>${r.phone ? html`<br><a href="https://wa.me/${r.phone.replace(/\D/g, '').replace(/^0/, '49')}" target="_blank" rel="noopener">${r.phone}</a>` : ''}</small></td>
    <td>${pill(r.status, REQUEST_LABEL)}
      <form method="post" action="/admin/anfrage/${r.id}/status" class="inline"><select name="status">${Object.keys(REQUEST_LABEL).map((s) => html`<option value="${s}"${s === r.status ? html` selected` : ''}>${REQUEST_LABEL[s]}</option>`)}</select><button class="btn btn-xs">OK</button></form></td>
    <td>${(suggest.get(r.id) || []).length
      ? (suggest.get(r.id)).map(({ ride, m }) => html`<form method="post" action="/admin/vorschlagen" class="inline"><input type="hidden" name="request_id" value="${r.id}"><input type="hidden" name="ride_id" value="${ride.id}"><button class="btn btn-xs btn-ghost" title="Fahrer per Mail fragen">#${ride.id} ${ride.name}, ${fmtDate(ride.date)} (+${m.detourKm} km)</button></form>`)
      : html`<small class="muted">${r.status === 'offen' ? 'keine' : '–'}</small>`}</td>
  </tr>`)}
  </tbody></table></div>

  <h2>Fahrten</h2>
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th><th>Datum</th><th>Strecke</th><th>Platz</th><th>Fahrer</th><th>Link</th><th>Status</th></tr></thead><tbody>
  ${rides.map((d) => html`<tr><td><a href="/fahrt/${d.token}" target="_blank">${d.id}</a></td><td>${fmtDate(d.date)}</td>
    <td><b>${d.from_city} → ${d.to_city}</b>${d.via ? html`<br><small>über ${d.via}</small>` : ''}</td><td><span class="tag">${d.max_size}</span> ${d.vehicle || ''}</td>
    <td>${d.name}<br><small><a href="mailto:${d.email}">${d.email}</a>${d.phone ? html`<br>${d.phone}` : ''}</small></td>
    <td>${d.ride_url ? html`<a href="${d.ride_url}" target="_blank" rel="noopener">Mitfahr-Fahrt</a>` : ''}</td>
    <td><form method="post" action="/admin/fahrt/${d.id}/status" class="inline"><select name="status">${['aktiv', 'beendet', 'storniert'].map((s) => html`<option${s === d.status ? html` selected` : ''}>${s}</option>`)}</select><button class="btn btn-xs">OK</button></form></td></tr>`)}
  </tbody></table></div>

  <h2>Vermittlungen</h2>
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th><th>Anfrage</th><th>Fahrt</th><th>Status</th><th>Codes</th><th>Bewertungen</th><th>Aktualisiert</th></tr></thead><tbody>
  ${matches.map((m) => html`<tr><td>${m.id}</td><td>#${m.request_id} ${m.from_city} → ${m.to_city}</td><td>#${m.ride_id} ${m.driver}, ${fmtDate(m.date)}</td>
    <td>${pill(m.status, MATCH_LABEL)}<br><small>von ${m.created_by}</small></td><td><small>${m.pickup_code || ''} ${m.delivery_code ? '/ ' + m.delivery_code : ''}</small></td>
    <td>${m.stars_sender ? html`<small>Absender: ${stars(m.stars_sender)}</small>` : ''}${m.stars_driver ? html`<br><small>Fahrer: ${stars(m.stars_driver)}</small>` : ''}</td><td><small>${m.updated_at}</small></td></tr>`)}
  </tbody></table></div>
</div></section>`, { admin: true });
}

function mails(list) {
  return layout('Postausgang', html`<section class="page"><div class="wrap"><h1>Postausgang</h1>
  <p class="muted">Alle Mails, die die Plattform erzeugt hat. Ohne SMTP-Zugang werden sie nur hier gespeichert.</p>
  ${list.map((m) => html`<details class="card mail"><summary><b>${m.subject}</b> <small>an ${m.to_addr} – ${m.created_at} – ${m.sent ? 'versendet' : m.error ? 'Fehler' : 'nicht versendet'}</small></summary><pre>${m.body}</pre></details>`)}
</div></section>`, { admin: true });
}

module.exports = { dashboard, mails };
