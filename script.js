document.getElementById("current-year").textContent = new Date().getFullYear();

/* Start every reload at the top instead of restoring an old scroll offset */
if ('scrollRestoration' in history) {
  history.scrollRestoration = 'manual';
}

function resetScrollToTop() {
  window.scrollTo(0, 0);
}

function markChromeReady() {
  document.documentElement.classList.add('chrome-ready');
}

/* Safety net in case the first page never finishes loading */
setTimeout(markChromeReady, 2000);

resetScrollToTop();
document.addEventListener('DOMContentLoaded', resetScrollToTop, { once: true });

/* Material 3 Expressive motion helpers */

const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const rootStyle = getComputedStyle(document.documentElement);
const motionToken = name => rootStyle.getPropertyValue(name).trim();
const motionTime = name => parseFloat(motionToken(name));

const motion = {
  spatial: {
    duration: motionTime('--motion-spatial-duration'),
    easing: motionToken('--motion-spatial-easing')
  },
  spatialFast: {
    duration: motionTime('--motion-spatial-fast-duration'),
    easing: motionToken('--motion-spatial-fast-easing')
  },
  fade: {
    duration: motionTime('--motion-fade-duration'),
    easing: motionToken('--motion-fade-easing')
  }
};

function updateNav(name, animate = true) {
  document.querySelectorAll('.containerBtn a').forEach(link => {
    const isActive = link.dataset.tab === name;
    link.classList.toggle('active', isActive);

    /* The selected nav pill gets the one expressive micro-bounce */
    if (animate && isActive && !reduceMotionQuery.matches) {
      link.animate(
        [
          { transform: 'scale(0.92)' },
                   { transform: 'scale(1)' }
        ],
        motion.spatialFast
      );
    }
  });
}

function activateView(incoming) {
  document.querySelectorAll('main .content-row').forEach(section => {
    const isActive = section === incoming;
    section.classList.toggle('active', isActive);
    section.classList.remove('view-leave', 'view-loading', 'view-enter');
    section.querySelectorAll('iframe.iframe-enter').forEach(iframe => {
      iframe.classList.remove('iframe-enter');
    });
    if (!isActive) section.removeAttribute('aria-busy');
  });

  incoming.removeAttribute('aria-busy');
  markChromeReady();
}

function leaveView(section) {
  if (!section) return Promise.resolve();

  return new Promise(resolve => {
    let settled = false;
    let timer;

    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      section.removeEventListener('animationend', onEnd);
      resolve();
    };

    const onEnd = event => {
      if (event.target === section && event.animationName === 'view-fade-out') {
        finish();
      }
    };

    section.addEventListener('animationend', onEnd);
    section.classList.remove('view-enter', 'view-loading');
    section.querySelectorAll('iframe.iframe-enter').forEach(iframe => {
      iframe.classList.remove('iframe-enter');
    });
    section.classList.add('view-leave');
    void section.offsetWidth;
    timer = setTimeout(finish, motion.fade.duration + 80);
  });
}

function enterView(section) {
  markChromeReady();
  section.classList.remove('view-leave', 'view-loading');
  void section.offsetWidth;
  section.classList.add('view-enter');

  const iframes = Array.from(section.querySelectorAll('iframe'));

  iframes.forEach(iframe => {
    iframe.classList.remove('iframe-enter');
    void iframe.offsetWidth;
    iframe.classList.add('iframe-enter');
  });

  let settled = false;
  let timer;

  const finish = () => {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    section.removeEventListener('animationend', onEnd);
    section.classList.remove('view-enter');
    iframes.forEach(iframe => iframe.classList.remove('iframe-enter'));
  };

  const onEnd = event => {
    if (event.target === section && event.animationName === 'intro-rise') {
      finish();
    }
  };

  section.addEventListener('animationend', onEnd);
  timer = setTimeout(finish, motion.spatial.duration + 120);
}

/* Load the HTML files from ./assets/pages into their section */

class PageLoader extends HTMLElement {
  constructor() {
    super();
    this.ready = new Promise(resolve => {
      this._resolveReady = resolve;
    });
  }

  getPageName() {
    return this.getAttribute('page');
  }

  async connectedCallback() {
    if (this.dataset.loaded) {
      this._resolveReady();
      return;
    }
    this.dataset.loaded = 'true';

    const name = this.getPageName();
    if (!name) {
      this._resolveReady();
      return;
    }

    try {
      const response = await fetch(`./assets/pages/${name}.html`);
      if (!response.ok) throw new Error(`Could not load ${name}.html (${response.status})`);
      this.innerHTML = await response.text();
    } catch (error) {
      console.error(error);
      this.innerHTML = `<p>Could not load <b>${name}.html</b>. If you opened index.html directly, use a local server (VS Code Live Server, or run <code>python -m http.server</code>).</p>`;
    } finally {
      this._resolveReady();
    }
  }
}

['home', 'projects', 'comission', 'about', 'links'].forEach(name => {
  customElements.define(`${name}-page`, class extends PageLoader {
    getPageName() {
      return name;
    }
  });
});

/* Switch sections without leaving index.html */

let navigationToken = 0;
let initialViewShown = false;

async function showTab(name) {
  const token = ++navigationToken;
  const incoming = document.getElementById('tab-' + name);

  /* Skip the pill bounce on the initial load so it doesn't fight the navbar entrance */
  updateNav(name, initialViewShown);

  if (!incoming) return;

  const outgoing = document.querySelector('main .content-row.active');

  /* Initial index load: use the same smooth enterView() once partial HTML is ready */
  if (!initialViewShown) {
    initialViewShown = true;

    const loader = incoming.firstElementChild;
    if (loader && loader.ready) await loader.ready;
    if (token !== navigationToken) return;

    activateView(incoming);

    if (!reduceMotionQuery.matches) {
      enterView(incoming);
    }
    return;
  }

  if (incoming === outgoing) {
    incoming.classList.remove('view-leave');
    return;
  }

  resetScrollToTop();

  if (reduceMotionQuery.matches) {
    activateView(incoming);
    return;
  }

  const loader = incoming.firstElementChild;
  if (loader && loader.ready) await loader.ready;
  if (token !== navigationToken) return;

  if (outgoing) {
    await leaveView(outgoing);
    if (token !== navigationToken) return;
  }

  incoming.classList.add('view-loading', 'active');
  void incoming.offsetWidth;

  if (outgoing) {
    outgoing.classList.remove('active', 'view-leave');
    void outgoing.offsetWidth;
  }

  enterView(incoming);
}

function showTabFromHash() {
  const name = window.location.hash.slice(1) || 'home';
  showTab(name);
}

window.addEventListener('hashchange', showTabFromHash);
document.addEventListener('DOMContentLoaded', showTabFromHash);

/* MouseTrap */

Mousetrap.bind('d a r k o n', function() {
  alert("Hey, don't you dare make him sad or anything. I'll beat you up! Love u bab (lessThanThree).");
});

Mousetrap.bind('n e s h', function() {
  alert("Ixnywy :3 - gosh I am so retarded lol.");
});

Mousetrap.bind('s n y w y', function() {
  alert("The heck you touching me bro, back off.");
});

Mousetrap.bind('c a t', function() {
  alert("Meeow pprrr prrrr.. you done?");
});

Mousetrap.bind('w o l f', function() {
  alert("Heyy.. I'm back from the dead! So who are you.. exactly...?");
});

Mousetrap.bind('s e a l', function() {
  alert("WAWRRFF WARFF -tongue-");
});

Mousetrap.bind('b o l a', function() {
  alert("bola.");
});

Mousetrap.bind('m i n t h', function() {
  alert("Are you.. trying to get access to my files? Do I need to invite Zonia? Hm?");
});

Mousetrap.bind('z o n i a', function() {
  alert("So much stuff in here! Wonder how can I be just like Minth..");
});

/* Secret links page button */

Mousetrap.bind('d i s c o r d', function() {
  const secret = document.getElementById('secret-discord');
  if (!secret) return;

  const card = secret.closest('.linkCard');
  if (card) {
    card.hidden = false;
    const image = card.querySelector('img');
    if (image) image.hidden = false;
  }

  secret.hidden = false;
});

/* Mousetrap easter egg: p a w */

const eggImg = document.createElement('img');
eggImg.className = 'pawb';
eggImg.src = 'https://i.imgur.com/x4it5BK.png';
eggImg.alt = '';
document.body.appendChild(eggImg);

const vineBoomSrc = './assets/sounds/vine-boom-low-quality.mp3';

const vineBoomPreload = new Audio(vineBoomSrc);
vineBoomPreload.preload = 'auto';

let eggAnim = null;

Mousetrap.bind('p a w', () => {
  const sfx = new Audio(vineBoomSrc);
  sfx.volume = 0.6;
  sfx.play();

  if (eggAnim) eggAnim.cancel();

  eggAnim = eggImg.animate(
    [
      { opacity: 1 },
      { opacity: 1, offset: 0.15 },
      { opacity: 0 }
    ],
    {
      duration: reduceMotionQuery.matches ? 900 : 1200,
      easing: motion.fade.easing
    }
  );
});

/* RefSheet fullscreen viewer */

const lightbox = document.createElement('div');
lightbox.className = 'lightbox';
lightbox.setAttribute('role', 'dialog');
lightbox.setAttribute('aria-modal', 'true');
lightbox.setAttribute('aria-label', 'Image preview');

const lightboxImg = document.createElement('img');
lightbox.appendChild(lightboxImg);

const lightboxClose = document.createElement('button');
lightboxClose.type = 'button';
lightboxClose.className = 'lightbox-close';
lightboxClose.setAttribute('aria-label', 'Close image');
lightboxClose.innerHTML = '&times;';
lightbox.appendChild(lightboxClose);

document.body.appendChild(lightbox);

function openLightbox(image) {
  lightboxImg.src = image.currentSrc || image.src;
  lightboxImg.alt = image.alt || '';
  lightbox.classList.add('show');
  document.body.style.overflow = 'hidden';
}

function closeLightbox() {
  lightbox.classList.remove('show');
  document.body.style.overflow = '';
  lightboxImg.src = '';
}

document.addEventListener('click', event => {
  const image = event.target.closest('.cardRef img');
  if (image) {
    openLightbox(image);
    return;
  }

  if (event.target === lightbox || event.target === lightboxClose) {
    closeLightbox();
  }
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && lightbox.classList.contains('show')) {
    closeLightbox();
  }
});

/* Theme Selector */

const themes = {
  dragon: {
    '--color-main': '#84fec5',
    '--color-accent': '#57b996',
    '--color-darkVr': '#0e4849',
    '--color-dark': '#082929',
    '--text-light': 'white',
    '--text-black': 'black',
  },
  cat: {
    '--color-main': '#7A5A94',
    '--color-accent': '#5E4475',
    '--color-darkVr': '#4B2F63',
    '--color-dark': '#361B4E',
    '--text-light': 'white',
    '--text-black': 'black',
  },
  seal: {
    '--color-main': '#5C617A',
    '--color-accent': '#464A63',
    '--color-darkVr': '#1D2645',
    '--color-dark': '#1f2342',
    '--text-light': 'white',
    '--text-black': 'black',
  },
  wolf: {
    '--color-main': '#BC29EF',
    '--color-accent': '#61147E',
    '--color-darkVr': '#290935',
    '--color-dark': '#390f4b',
    '--text-light': 'white',
    '--text-black': 'black',
  }
};

const themeOrder = ['dragon', 'cat', 'seal', 'wolf'];
let currentTheme = 'dragon';

function applyTheme(name) {
  const root = document.documentElement;
  const theme = themes[name];
  Object.keys(theme).forEach(property => {
    root.style.setProperty(property, theme[property]);
  });
}

function getNextTheme() {
  const currentIndex = themeOrder.indexOf(currentTheme);
  return themeOrder[(currentIndex + 1) % themeOrder.length];
}

function updateThemeButton() {
  const button = document.getElementById('themeToggleBtn');
  if (!button) return;
  const nextTheme = getNextTheme();
  const labelMap = {
    dragon: 'Dragon Theme',
    dog: 'Dog Theme',
    deer: 'Deer Theme',
  };
  // Update the accessible label only, never the visible content.
  button.setAttribute('aria-label', `Switch to ${labelMap[nextTheme] || 'next theme'}`);
}

function swColor() {
  currentTheme = getNextTheme();
  applyTheme(currentTheme);
  updateThemeButton();
}

const themeButton = document.getElementById('themeToggleBtn');
if (themeButton) {
  themeButton.addEventListener('click', swColor);
}

window.addEventListener('load', function() {
  applyTheme(currentTheme);
  updateThemeButton();
});