// Bannerfoto's op de homepagina: wisselen elke 6 seconden.
// De foto's kiest de leiding in Pages CMS (Home > Bannerfoto's).
// Zonder foto's blijft de rode achtergrond met de bewegende vlekken.
const slides = document.querySelector('.hero-slides');
if (slides) {
  slides.addEventListener('cms:list', (e) => {
    if (e.detail.name !== 'banner' || !e.detail.count) return;
    const imgs = [...slides.querySelectorAll('img')];
    slides.closest('.hero').classList.add('has-banner');
    imgs[0].classList.add('active');
    imgs[0].fetchPriority = 'high';
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (imgs.length < 2 || still) return;
    let i = 0;
    setInterval(() => {
      if (document.hidden) return;
      imgs[i].classList.remove('active');
      i = (i + 1) % imgs.length;
      imgs[i].classList.add('active');
    }, 6000);
  });
}
