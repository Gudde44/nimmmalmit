// Live-Preis in Formularen mit data-price-form.
(function () {
  const form = document.querySelector('[data-price-form]');
  if (!form) return;
  const out = document.querySelector('[data-price-out]');
  let t;
  async function update() {
    const from = form.querySelector('[name=from_city]').value.trim();
    const to = form.querySelector('[name=to_city]').value.trim();
    const sizeEl = form.querySelector('[name=size]:checked') || form.querySelector('select[name=size]');
    if (!from || !to || !sizeEl) return;
    const q = new URLSearchParams({ from, to, size: sizeEl.value });
    try {
      const r = await fetch('/api/preis?' + q);
      const p = await r.json();
      if (!r.ok) { out.textContent = p.error; return; }
      out.innerHTML = '';
      const big = document.createElement('div');
      big.className = 'price-big';
      big.textContent = p.total + ' €';
      const small = document.createElement('p');
      small.className = 'muted';
      small.textContent = `${p.from} → ${p.to}, ca. ${p.distance} km – ${p.driver} € für den Fahrer + ${p.fee} € Vermittlung`;
      out.append(big, small);
    } catch (e) { /* offline: Preis kommt nach dem Absenden */ }
  }
  form.addEventListener('input', () => { clearTimeout(t); t = setTimeout(update, 250); });
  form.addEventListener('change', update);
  update();
})();
