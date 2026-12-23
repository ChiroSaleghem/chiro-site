// Geeft de bezette dagen uit de Google-verhuurkalender terug, ZONDER namen of details.
// De geheime iCal-link van de kalender staat NIET in deze code (de repo is openbaar),
// maar in Cloudflare: Pages > chiro-site > Settings > Variables and Secrets,
// als secret "VERHUUR_ICAL_URL".
// Antwoord: { "bezet": [ { "van": "2027-01-09", "tot": "2027-01-11" }, ... ] }

const TZ = 'Europe/Brussels';
const CACHE_SECONDS = 900; // 15 minuten

function unfold(text) {
  return text.replace(/\r?\n[ \t]/g, '');
}

// "20270109" of "20270109T100000Z" of met TZID -> "2027-01-09" (Belgische datum)
function toDate(value, params) {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?/.exec(value);
  if (!m) return null;
  const [, y, mo, d, h, mi, s, z] = m;
  if (h && z) {
    const utc = new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s));
    return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(utc);
  }
  return `${y}-${mo}-${d}`;
}

function addDays(iso, n) {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function parse(ics) {
  const today = new Date().toISOString().slice(0, 10);
  const out = [];
  for (const block of unfold(ics).split('BEGIN:VEVENT').slice(1)) {
    const body = block.split('END:VEVENT')[0];
    if (/^STATUS:CANCELLED/m.test(body) || /^TRANSP:TRANSPARENT/m.test(body)) continue;
    const start = /^DTSTART([^:]*):(.+)$/m.exec(body);
    if (!start) continue;
    const end = /^DTEND([^:]*):(.+)$/m.exec(body);
    const allDay = /VALUE=DATE(?!-)/.test(start[1]);
    const van = toDate(start[2].trim(), start[1]);
    if (!van) continue;
    let tot = end ? toDate(end[2].trim(), end[1]) : van;
    // Bij een hele-dag-afspraak is DTEND de dag NA het einde.
    if (allDay && end && tot > van) tot = addDays(tot, -1);
    if (!tot || tot < van) tot = van;
    if (tot < today) continue;
    out.push({ van, tot });
  }
  out.sort((a, b) => a.van.localeCompare(b.van));
  return out;
}

export async function onRequestGet({ env, request, waitUntil }) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': `public, max-age=${CACHE_SECONDS}`,
  };
  if (!env.VERHUUR_ICAL_URL) {
    return new Response(JSON.stringify({ bezet: [], fout: 'geen kalender ingesteld' }), { headers });
  }
  const cache = caches.default;
  const key = new Request(new URL('/api/bezet', request.url).toString());
  const hit = await cache.match(key);
  if (hit) return hit;
  try {
    const res = await fetch(env.VERHUUR_ICAL_URL, { cf: { cacheTtl: CACHE_SECONDS } });
    if (!res.ok) throw new Error('kalender gaf ' + res.status);
    const body = JSON.stringify({ bezet: parse(await res.text()) });
    const response = new Response(body, { headers });
    waitUntil(cache.put(key, response.clone()));
    return response;
  } catch (e) {
    return new Response(JSON.stringify({ bezet: [], fout: 'kalender niet bereikbaar' }), {
      status: 502,
      headers: { ...headers, 'Cache-Control': 'no-store' },
    });
  }
}
