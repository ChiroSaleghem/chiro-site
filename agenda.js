// Verhuuragenda: toont per maand welke dagen bezet zijn, en laat bezoekers
// een aankomst- en vertrekdag kiezen voor hun aanvraag.
// De bezette periodes vult de leiding in via Pages CMS (Verhuur > Bezette periodes).
// De aanvraag gaat als e-mail naar het verhuuradres (geen server nodig).

const root = document.querySelector('[data-agenda]');
const form = document.querySelector('[data-aanvraag]');

const MONTHS_AHEAD = 18;
const DAYS = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];
const fmtMonth = new Intl.DateTimeFormat('nl-BE', { month: 'long', year: 'numeric' });
const fmtDay = new Intl.DateTimeFormat('nl-BE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

// Datums als "JJJJ-MM-DD" in lokale tijd, zodat er geen tijdzone tussen zit.
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || '');
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
};

if (root) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const first = new Date(today.getFullYear(), today.getMonth(), 1);
  let offset = 0;
  let busy = new Set();
  let start = null;
  let end = null;

  const grid = root.querySelector('.agenda-grid');
  const title = root.querySelector('.agenda-title');
  const prev = root.querySelector('.agenda-prev');
  const next = root.querySelector('.agenda-next');
  const status = root.querySelector('.agenda-status');

  function setBusy(periods) {
    busy = new Set();
    (periods || []).forEach((p) => {
      const from = parse(p && p.van);
      const to = parse(p && p.tot) || from;
      if (!from) return;
      for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) busy.add(iso(d));
    });
  }

  function rangeFree(a, b) {
    for (let d = new Date(a); d <= b; d.setDate(d.getDate() + 1)) if (busy.has(iso(d))) return false;
    return true;
  }

  function render() {
    const month = new Date(first.getFullYear(), first.getMonth() + offset, 1);
    title.textContent = fmtMonth.format(month);
    prev.disabled = offset === 0;
    next.disabled = offset >= MONTHS_AHEAD - 1;

    const cells = DAYS.map((d) => {
      const c = document.createElement('div');
      c.className = 'agenda-dow';
      c.textContent = d;
      return c;
    });
    const lead = (month.getDay() + 6) % 7; // maandag = eerste dag
    for (let i = 0; i < lead; i++) cells.push(document.createElement('div'));

    const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    for (let n = 1; n <= days; n++) {
      const date = new Date(month.getFullYear(), month.getMonth(), n);
      const key = iso(date);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'agenda-day';
      b.textContent = n;
      b.dataset.date = key;
      let label = fmtDay.format(date);
      if (date < today) { b.disabled = true; b.classList.add('past'); }
      else if (busy.has(key)) { b.disabled = true; b.classList.add('busy'); label += ', bezet'; }
      else label += ', vrij';
      if (start && key === iso(start)) b.classList.add('sel', 'sel-start');
      if (end && key === iso(end)) b.classList.add('sel', 'sel-end');
      if (start && end && date > start && date < end) b.classList.add('in-range');
      if (key === iso(today)) b.classList.add('today');
      b.setAttribute('aria-label', label);
      b.setAttribute('aria-pressed', b.classList.contains('sel') ? 'true' : 'false');
      cells.push(b);
    }
    grid.replaceChildren(...cells);
  }

  function say(text, bad) {
    status.textContent = text;
    status.classList.toggle('bad', !!bad);
  }

  function pick(date) {
    if (!start || end || date < start) {
      start = date;
      end = null;
      say(`Aankomst: ${fmtDay.format(date)}. Kies nu je vertrekdag (of dezelfde dag voor een dagactiviteit).`);
    } else if (!rangeFree(start, date)) {
      say('Er zit een bezette dag in die periode. Kies een andere vertrekdag.', true);
      return;
    } else {
      end = date;
      const same = iso(start) === iso(end);
      say(same
        ? `Gekozen: ${fmtDay.format(start)}. Vul hieronder je aanvraag aan.`
        : `Gekozen: ${fmtDay.format(start)} tot ${fmtDay.format(end)}. Vul hieronder je aanvraag aan.`);
    }
    if (form) {
      form.elements.van.value = iso(start);
      form.elements.tot.value = end ? iso(end) : '';
    }
    render();
  }

  grid.addEventListener('click', (e) => {
    const b = e.target.closest('.agenda-day');
    if (b && !b.disabled) pick(parse(b.dataset.date));
  });
  prev.addEventListener('click', () => { offset = Math.max(0, offset - 1); render(); });
  next.addEventListener('click', () => { offset = Math.min(MONTHS_AHEAD - 1, offset + 1); render(); });

  render();
  // Bezette dagen komen uit twee bronnen: de Google-verhuurkalender (via /api/bezet,
  // alleen datums, geen namen) en de lijst "Bezette periodes" in Pages CMS.
  const fromCalendar = fetch('/api/bezet')
    .then((r) => (r.ok ? r.json() : { bezet: [] }))
    .catch(() => ({ bezet: [] }));
  Promise.all([window.cms || Promise.resolve({}), fromCalendar]).then(([data, cal]) => {
    setBusy([...(data.bezet || []), ...(cal.bezet || [])]);
    if (form && data.email) form.dataset.email = data.email;
    render();
  });

  if (form) {
    const today_ = iso(today);
    form.elements.van.min = today_;
    form.elements.tot.min = today_;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = form.elements;
      const van = parse(f.van.value);
      const tot = parse(f.tot.value) || van;
      const err = form.querySelector('.aanvraag-fout');
      if (van && tot < van) { err.textContent = 'De vertrekdag ligt voor de aankomstdag.'; return; }
      if (van && !rangeFree(van, tot)) { err.textContent = 'Er zit een bezette dag in die periode. Kijk even in de agenda.'; return; }
      err.textContent = '';
      const to = (form.dataset.email || '').trim();
      const lines = [
        'Hallo,',
        '',
        'Ik wil graag het Chirolokaal huren.',
        '',
        `Naam: ${f.naam.value}`,
        `Groep of organisatie: ${f.groep.value}`,
        `Telefoon: ${f.telefoon.value}`,
        `Aankomst: ${van ? fmtDay.format(van) : ''}`,
        `Vertrek: ${tot ? fmtDay.format(tot) : ''}`,
        `Aantal personen: ${f.personen.value}`,
        `Soort verhuur: ${f.soort.value}`,
        '',
        f.bericht.value,
        '',
        'Groetjes,',
        f.naam.value,
      ];
      const subject = `Aanvraag verhuur ${van ? iso(van) : ''}${tot && van && iso(tot) !== iso(van) ? ' tot ' + iso(tot) : ''} - ${f.naam.value}`;
      window.location.href = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`;
      form.querySelector('.aanvraag-na').hidden = false;
    });
  }
}
