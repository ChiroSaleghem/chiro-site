// Vult de teksten in die de leiding via Pages CMS aanpast.
// De pagina zegt welk bestand ze gebruikt: <body data-content="/content/....json">.
// Elementen met data-cms="veld" krijgen de tekst van dat veld.
// data-cms-type="html" = opgemaakte tekst, "email" = klikbaar e-mailadres.
// Lukt het laden niet, dan blijft de tekst staan die al in de HTML zit.

const lists = {
  afdelingen: (a) => {
    const li = document.createElement('li');
    li.textContent = a.naam;
    if (a.leeftijd) {
      const small = document.createElement('span');
      small.className = 'age';
      small.textContent = a.leeftijd;
      li.append(' ', small);
    }
    return li;
  },
  albums: (a) => {
    const li = document.createElement('li');
    const link = document.createElement('a');
    link.href = a.link;
    link.rel = 'noopener';
    link.target = '_blank';
    link.textContent = a.titel;
    li.append(link);
    if (a.datum) {
      const d = new Date(a.datum);
      const small = document.createElement('span');
      small.className = 'age';
      small.textContent = isNaN(d) ? a.datum : d.toLocaleDateString('nl-BE', { day: 'numeric', month: 'long', year: 'numeric' });
      li.append(' ', small);
    }
    return li;
  },
};

const source = document.body.dataset.content;
if (source) {
  fetch(source, { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (!data) return;
      document.querySelectorAll('[data-cms]').forEach((el) => {
        const value = data[el.dataset.cms];
        if (value === undefined || value === null || value === '') return;
        if (el.dataset.cmsType === 'html') el.innerHTML = value;
        else if (el.dataset.cmsType === 'email') {
          const a = document.createElement('a');
          a.href = 'mailto:' + value;
          a.textContent = value;
          el.replaceChildren(a);
        } else el.textContent = value;
      });
      document.querySelectorAll('[data-cms-list]').forEach((el) => {
        const name = el.dataset.cmsList;
        const items = data[name];
        if (!Array.isArray(items) || !lists[name]) return;
        const shown = items.filter((i) => i && (i.naam || i.titel));
        el.replaceChildren(...shown.map(lists[name]));
        const empty = document.querySelector(`[data-cms-empty="${name}"]`);
        if (empty) empty.hidden = shown.length > 0;
      });
    })
    .catch(() => {});
}
