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

// Wisch-Stapel: rechts = ja (Formular absenden), links = nein bzw. überspringen.
(function () {
  for (const wrap of document.querySelectorAll('[data-swipe]')) {
    const stack = wrap.querySelector('.swipe-stack');
    const count = wrap.querySelector('[data-swipe-count]');
    let cards = [...stack.querySelectorAll('.swipe-card')];
    const layoutCards = () => {
      cards.forEach((c, i) => {
        c.style.zIndex = String(100 - i);
        c.style.transform = i < 3 ? `translateY(${i * 10}px) scale(${1 - i * 0.04})` : 'translateY(20px) scale(.92)';
        c.style.opacity = i < 3 ? '1' : '0';
        c.style.pointerEvents = i === 0 ? '' : 'none';
      });
      if (count) count.textContent = cards.length ? `${cards.length} offen` : 'fertig';
      stack.classList.toggle('done', !cards.length);
    };
    const decide = (card, yes) => {
      card.style.transform = `translateX(${yes ? 140 : -140}%) rotate(${yes ? 24 : -24}deg)`;
      card.style.opacity = '0';
      card.style.pointerEvents = 'none';
      cards = cards.filter((c) => c !== card);
      const form = yes ? card.querySelector('.swipe-yes').form : card.querySelector('.swipe-no').form;
      setTimeout(() => {
        if (form) { form.requestSubmit(); return; } // Karte bleibt bis zum Seitenwechsel im Dokument
        card.remove();
        layoutCards();
      }, 260);
    };
    for (const card of cards) {
      card.querySelector('.swipe-yes').addEventListener('click', (e) => { e.preventDefault(); decide(card, true); });
      card.querySelector('.swipe-no').addEventListener('click', (e) => { e.preventDefault(); decide(card, false); });
      let x0 = null, dx = 0;
      card.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button')) return;
        x0 = e.clientX; dx = 0; card.setPointerCapture(e.pointerId); card.classList.add('dragging');
      });
      card.addEventListener('pointermove', (e) => {
        if (x0 === null) return;
        dx = e.clientX - x0;
        card.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
        card.querySelector('.stamp-yes').style.opacity = String(Math.max(0, Math.min(1, dx / 90)));
        card.querySelector('.stamp-no').style.opacity = String(Math.max(0, Math.min(1, -dx / 90)));
      });
      const end = () => {
        if (x0 === null) return;
        x0 = null; card.classList.remove('dragging');
        if (Math.abs(dx) > 100) return decide(card, dx > 0);
        card.querySelectorAll('.stamp').forEach((s) => { s.style.opacity = '0'; });
        layoutCards();
      };
      card.addEventListener('pointerup', end);
      card.addEventListener('pointercancel', end);
    }
    stack.addEventListener('keydown', (e) => {
      if (!cards.length || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      e.preventDefault(); decide(cards[0], e.key === 'ArrowRight');
    });
    layoutCards();
  }
  // Die Listen darunter zeigen dasselbe noch einmal: mit Stapel nicht nötig.
  if (document.querySelector('[data-swipe]')) document.querySelectorAll('[data-swipe-list]').forEach((el) => { el.hidden = true; });
})();
