// Instagram/Facebook-previews. Die plaatsen cookies van Meta, dus ze laden pas
// na toestemming via de cookiebanner (of na een klik op "Toon ...").
const KEY = 'cookies-sociale-media'; // 'ja' of 'nee', bewaard in de browser
const boxes = [...document.querySelectorAll('.embed')];

function load(box) {
  if (box.classList.contains('loaded')) return;
  let src = box.dataset.embed;
  if (box.dataset.fbPage) {
    src = 'https://www.facebook.com/plugins/page.php?' + new URLSearchParams({
      href: box.dataset.fbPage, tabs: 'timeline', width: '340', height: '500',
      small_header: 'false', hide_cover: 'false', show_facepile: 'false', locale: 'nl_BE',
    });
  }
  const frame = document.createElement('iframe');
  frame.src = src;
  frame.title = box.dataset.title;
  frame.setAttribute('allow', 'encrypted-media');
  box.replaceChildren(frame);
  box.classList.add('loaded');
}

function choose(answer) {
  try { localStorage.setItem(KEY, answer); } catch (e) {}
  banner.hidden = true;
  if (answer === 'ja') boxes.forEach(load);
}

boxes.forEach((box) => box.querySelector('button').addEventListener('click', () => load(box)));

const banner = document.createElement('div');
banner.className = 'cookie-banner';
banner.setAttribute('role', 'region');
banner.setAttribute('aria-label', 'Cookies');
banner.innerHTML = `
  <p>Op deze pagina tonen we onze laatste berichten van Instagram en Facebook.
  Die diensten van Meta plaatsen daarbij cookies. Mogen we ze laden?</p>
  <div class="cookie-actions">
    <button type="button" class="button button-red" data-answer="ja">Accepteren</button>
    <button type="button" class="button button-ghost" data-answer="nee">Weigeren</button>
  </div>`;
banner.hidden = true;
banner.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => choose(b.dataset.answer)));
document.body.append(banner);

let saved = null;
try { saved = localStorage.getItem(KEY); } catch (e) {}
if (saved === 'ja') boxes.forEach(load);
else if (saved !== 'nee') banner.hidden = false;

// Link "Cookie-instellingen" in de footer: banner opnieuw tonen.
document.querySelectorAll('.cookie-settings').forEach((a) => a.addEventListener('click', (e) => {
  e.preventDefault();
  banner.hidden = false;
}));
