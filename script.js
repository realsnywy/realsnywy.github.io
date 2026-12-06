document.getElementById("current-year").textContent = new Date().getFullYear();

/* Start every reload at the top instead of restoring an old scroll offset */
if ('scrollRestoration' in history) {
  history.scrollRestoration = 'manual';
}

function resetScrollToTop() {
  window.scrollTo(0, 0);
}

resetScrollToTop();
document.addEventListener('DOMContentLoaded', resetScrollToTop, { once: true });

/* Material 3 Expressive motion helpers */

const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

const motion = {
  spatial: {
    duration: 500,
    easing: 'cubic-bezier(0.38, 1.21, 0.22, 1.00)'
  },
  spatialFast: {
    duration: 350,
    easing: 'cubic-bezier(0.42, 1.67, 0.21, 0.90)'
  },
  fade: {
    duration: 200,
    easing: 'cubic-bezier(0.34, 0.80, 0.34, 1.00)'
  }
};

const IFRAME_LOAD_TIMEOUT = 2000;

/* Material 3 view/iframe transition helpers */

function trackIframes(root) {
  root.querySelectorAll('iframe').forEach(iframe => {
    if (iframe.dataset.motionTracked === 'true') return;
    iframe.dataset.motionTracked = 'true';

    if (iframe.contentDocument?.readyState === 'complete') {
      iframe.dataset.loaded = 'true';
    }

    iframe.addEventListener('load', () => {
      iframe.dataset.loaded = 'true';
    }, { once: true });
  });
}

function waitForIframes(section) {
  if (!section) return Promise.resolve();

  const pending = Array.from(section.querySelectorAll('iframe'))
    .filter(iframe => iframe.dataset.loaded !== 'true');

  if (pending.length === 0) return Promise.resolve();

  return new Promise(resolve => {
    let remaining = pending.length;
    let settled = false;
    let timer;

    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      pending.forEach(iframe => iframe.removeEventListener('load', onLoad));
      resolve();
    };

    const onLoad = () => {
      remaining -= 1;
      if (remaining <= 0) finish();
    };

    pending.forEach(iframe => iframe.addEventListener('load', onLoad, { once: true }));
    timer = setTimeout(finish, IFRAME_LOAD_TIMEOUT);
  });
}

function updateNav(name) {
  document.querySelectorAll('.containerBtn a').forEach(link => {
    const isActive = link.dataset.tab === name;
    link.classList.toggle('active', isActive);

    /* The selected nav pill gets the one expressive micro-bounce */
    if (isActive && !reduceMotionQuery.matches) {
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
      /* Keep view-leave in place so the faded view stays invisible until hidden. */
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
    void section.offsetWidth; /* force the fade to start from the current frame */
    timer = setTimeout(finish, motion.fade.duration + 80);
  });
}

function enterView(section) {
  section.classList.remove('view-leave', 'view-loading');
  void section.offsetWidth; /* commit the visible display/layout state first */
  section.classList.add('view-enter');

  const iframes = Array.from(section.querySelectorAll('iframe'));

  iframes.forEach(iframe => {
    iframe.classList.remove('iframe-enter');
    void iframe.offsetWidth; /* restart the iframe spring after layout */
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

function setTheme(theme) { // theme = 'light' or 'dark'
  document.querySelectorAll('.theme-icon').forEach(el => {
    const newSrc = el.dataset[theme];
    if (!newSrc) return;
    if (el.tagName === 'LINK') {
      el.href = newSrc;
    } else {
      el.src = newSrc;
    }
  });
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
      trackIframes(this);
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

  updateNav(name);

  if (!incoming) return;

  const outgoing = document.querySelector('main .content-row.active');

  /* Initial index load: the CSS entrance runs as soon as the partial is ready */
  if (!initialViewShown) {
    initialViewShown = true;

    if (reduceMotionQuery.matches) {
      activateView(incoming);
      return;
    }

    const loader = incoming.firstElementChild;
    if (loader && loader.ready) await loader.ready;
    if (token !== navigationToken) return;

    activateView(incoming);
    return;
  }

  if (incoming === outgoing) {
    incoming.classList.remove('view-leave');
    return;
  }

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

  /* Commit the incoming display state before applying any animation. */
  incoming.classList.add('view-loading', 'active');
  void incoming.offsetWidth;

  /* Hide the outgoing view only after the incoming view is display-committed. */
  if (outgoing) {
    outgoing.classList.remove('active', 'view-leave');
    void outgoing.offsetWidth;
  }

  incoming.setAttribute('aria-busy', 'true');

  await waitForIframes(incoming);
  if (token !== navigationToken) return;

  incoming.removeAttribute('aria-busy');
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