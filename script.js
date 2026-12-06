document.getElementById("current-year").textContent = new Date().getFullYear();

/* Material 3 Expressive motion helpers */

const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

const motion = {
  spatialFast: {
    duration: 350,
    easing: 'cubic-bezier(0.42, 1.67, 0.21, 0.90)'
  },
  fade: {
    duration: 200,
    easing: 'cubic-bezier(0.34, 0.80, 0.34, 1.00)'
  }
};

function animatePageIn(section) {
  if (!section || reduceMotionQuery.matches) return;

  section.classList.remove('page-enter');
  void section.offsetWidth; /* restart the spring animation */
  section.classList.add('page-enter');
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
  getPageName() {
    return this.getAttribute('page');
  }

  async connectedCallback() {
    if (this.dataset.loaded) return;
    this.dataset.loaded = 'true';

    const name = this.getPageName();
    if (!name) return;

    try {
      const response = await fetch(`./assets/pages/${name}.html`);
      if (!response.ok) throw new Error(`Could not load ${name}.html (${response.status})`);
      this.innerHTML = await response.text();

      const section = this.closest('.content-row');
      if (section && section.classList.contains('active')) {
        animatePageIn(section);
      }
    } catch (error) {
      console.error(error);
      this.innerHTML = `<p>Could not load <b>${name}.html</b>. If you opened index.html directly, use a local server (VS Code Live Server, or run <code>python -m http.server</code>).</p>`;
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

function showTab(name) {
  let activeSection = null;

  document.querySelectorAll('main .content-row').forEach(section => {
    const isActive = section.id === 'tab-' + name;
    section.classList.toggle('active', isActive);
    if (isActive) activeSection = section;
  });

  animatePageIn(activeSection);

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