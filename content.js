// Vult de teksten in die de leiding via Pages CMS aanpast.
// De pagina zegt welk bestand ze gebruikt: <body data-content="/content/....json">.
// Elementen met data-cms="veld" krijgen de tekst van dat veld.
// data-cms-type="html" = opgemaakte tekst, "email" = klikbaar e-mailadres.
// Elementen met data-cms-list="veld" worden opgebouwd uit een lijst (zie "lists").
// data-cms-empty="veld" verdwijnt als de lijst iets bevat, data-cms-if="veld" verschijnt dan
// (of, bij een link-veld, zodra de link is ingevuld).
// Lukt het laden niet, dan blijft de tekst staan die al in de HTML zit.
// Andere scripts (bv. agenda.js) krijgen de gegevens via window.cms (een Promise).

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

// Alleen afbeeldingen van de eigen site (/media/...) of via https.
function safeSrc(src) {
  if (typeof src !== 'string') return '';
  return src.startsWith('/') || src.startsWith('https://') ? src : '';
}

function initials(name) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
}

const lists = {
  afdelingen: (a) => {
    const card = el('article', 'afdeling');
    const head = el('div', 'afdeling-head');
    head.append(el('h3', '', a.naam));
    if (a.leeftijd) head.append(el('span', 'age', a.leeftijd));
    card.append(head);

    const leiders = (a.leiders || []).filter((l) => l && l.naam);
    if (leiders.length) {
      const grid = el('ul', 'leiders');
      leiders.forEach((l) => {
        const li = el('li', 'leider');
        const src = safeSrc(l.foto);
        if (src) {
          const img = el('img');
          img.src = src;
          img.alt = 'Foto van ' + l.naam;
          img.loading = 'lazy';
          img.width = 96;
          img.height = 96;
          li.append(img);
        } else {
          li.append(el('span', 'leider-initialen', initials(l.naam)));
        }
        li.append(el('span', 'leider-naam', l.naam));
        if (l.rol) li.append(el('span', 'leider-rol', l.rol));
        grid.append(li);
      });
      card.append(grid);
    } else {
      card.append(el('p', 'todo', "Foto's van de leiding volgen binnenkort."));
    }

    if (a.email) {
      const mail = el('a', 'button button-red afdeling-mail', 'Mail de leiding');
      mail.href = 'mailto:' + a.email;
      mail.title = a.email;
      card.append(mail);
    }
    return card;
  },
  albums: (a) => {
    const li = el('li');
    const link = el('a', '', a.titel);
    link.href = a.link;
    link.rel = 'noopener';
    link.target = '_blank';
    li.append(link);
    if (a.datum) {
      const d = new Date(a.datum);
      li.append(' ', el('span', 'age', isNaN(d) ? a.datum : d.toLocaleDateString('nl-BE', { day: 'numeric', month: 'long', year: 'numeric' })));
    }
    return li;
  },
  kerncijfers: (k) => {
    const li = el('li', 'fact');
    li.append(el('strong', '', k.waarde), el('span', '', k.label || ''));
    return li;
  },
  faciliteiten: (f) => el('li', '', f),
  buurt: (b) => {
    const li = el('li', 'card');
    const h = el('h3');
    if (b.link && b.link.startsWith('https://')) {
      const a = el('a', '', b.naam);
      a.href = b.link;
      a.rel = 'noopener';
      a.target = '_blank';
      h.append(a);
    } else h.textContent = b.naam;
    li.append(h);
    if (b.afstand) li.append(el('span', 'age', b.afstand));
    if (b.uitleg) li.append(el('p', '', b.uitleg));
    return li;
  },
  banner: (b) => {
    const img = el('img');
    img.src = safeSrc(b.foto);
    img.alt = '';
    img.decoding = 'async';
    return img;
  },
};

// Wanneer een lijst-item meetelt.
const keep = {
  afdelingen: (i) => i && i.naam,
  albums: (i) => i && i.titel && i.link,
  kerncijfers: (i) => i && i.waarde,
  faciliteiten: (i) => typeof i === 'string' && i.trim(),
  buurt: (i) => i && i.naam,
  banner: (i) => i && safeSrc(i.foto),
};

function fill(data) {
  document.querySelectorAll('[data-cms]').forEach((node) => {
    const value = data[node.dataset.cms];
    if (value === undefined || value === null || value === '') return;
    if (node.dataset.cmsType === 'html') node.innerHTML = value;
    else if (node.dataset.cmsType === 'email') {
      const a = el('a', '', value);
      a.href = 'mailto:' + value;
      node.replaceChildren(a);
    } else node.textContent = value;
  });
  // Links: data-cms-href="veld" zet de link; data-cms-if="veld" toont het blok pas als het veld is ingevuld.
  document.querySelectorAll('[data-cms-href]').forEach((node) => {
    const value = data[node.dataset.cmsHref];
    if (typeof value === 'string' && value.startsWith('https://')) node.href = value;
  });
  document.querySelectorAll('[data-cms-if]').forEach((node) => {
    const value = data[node.dataset.cmsIf];
    if (typeof value === 'string') node.hidden = !value.trim().startsWith('https://');
  });
  document.querySelectorAll('[data-cms-list]').forEach((node) => {
    const name = node.dataset.cmsList;
    const items = data[name];
    if (!Array.isArray(items) || !lists[name]) return;
    const shown = items.filter(keep[name]);
    node.replaceChildren(...shown.map(lists[name]));
    document.querySelectorAll(`[data-cms-empty="${name}"]`).forEach((e) => { e.hidden = shown.length > 0; });
    document.querySelectorAll(`[data-cms-if="${name}"]`).forEach((e) => { e.hidden = shown.length === 0; });
    node.dispatchEvent(new CustomEvent('cms:list', { bubbles: true, detail: { name, count: shown.length } }));
  });
}

const source = document.body.dataset.content;
window.cms = source
  ? fetch(source, { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((data) => {
        if (data) fill(data);
        return data || {};
      })
  : Promise.resolve({});
