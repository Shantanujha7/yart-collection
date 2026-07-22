const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(pointer: fine)').matches;

// A short brand reveal runs once per browser session.
const pageIntro = document.querySelector('.page-intro');
if (pageIntro) {
  let introSeen = reducedMotion;
  try { introSeen = introSeen || sessionStorage.getItem('yart-intro-seen') === '1'; } catch {}
  if (introSeen) {
    pageIntro.classList.add('is-skip');
  } else {
    window.setTimeout(() => pageIntro.classList.add('is-complete'), 1450);
    try { sessionStorage.setItem('yart-intro-seen', '1'); } catch {}
  }
}

// Pointer light and custom cursor
const cursorDot = document.querySelector('.cursor-dot');
const cursorRing = document.querySelector('.cursor-ring');
let pointerX = window.innerWidth / 2;
let pointerY = window.innerHeight / 3;
let ringX = pointerX;
let ringY = pointerY;
let frameRequested = false;

function renderPointer() {
  document.documentElement.style.setProperty('--mx', `${pointerX}px`);
  document.documentElement.style.setProperty('--my', `${pointerY}px`);

  if (finePointer && cursorDot && cursorRing) {
    cursorDot.style.transform = `translate3d(${pointerX - 2.5}px, ${pointerY - 2.5}px, 0)`;
  }
  frameRequested = false;
}

window.addEventListener('pointermove', (event) => {
  pointerX = event.clientX;
  pointerY = event.clientY;
  if (!frameRequested) {
    frameRequested = true;
    requestAnimationFrame(renderPointer);
  }
});

if (finePointer && cursorRing && !reducedMotion) {
  const followCursor = () => {
    ringX += (pointerX - ringX) * 0.14;
    ringY += (pointerY - ringY) * 0.14;
    cursorRing.style.transform = `translate3d(${ringX - 17}px, ${ringY - 17}px, 0)`;
    requestAnimationFrame(followCursor);
  };
  requestAnimationFrame(followCursor);
}

document.querySelectorAll('a, button, input, select').forEach((element) => {
  element.addEventListener('mouseenter', () => document.body.classList.add('cursor-hover'));
  element.addEventListener('mouseleave', () => document.body.classList.remove('cursor-hover'));
});

// Subtle 3D depth follows the cursor without changing the layout.
if (finePointer && !reducedMotion) {
  document.querySelectorAll('.depth').forEach((element) => {
    element.addEventListener('pointermove', (event) => {
      const rect = element.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      const depth = Number(element.dataset.depth || 4);
      element.style.transform = `perspective(1200px) rotateX(${-y * depth}deg) rotateY(${x * depth}deg) translateZ(0)`;
    });
    element.addEventListener('pointerleave', () => {
      element.style.transform = '';
    });
  });
}

// Reveal content and animate the journey rule.
const revealObserver = new IntersectionObserver((entries, observer) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('is-visible');
    observer.unobserve(entry.target);
  });
}, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

document.querySelectorAll('.reveal').forEach((element) => revealObserver.observe(element));

// Keep direct anchor links visible even when the browser restores scroll late.
window.addEventListener('load', () => {
  window.setTimeout(() => {
    document.querySelectorAll('.reveal:not(.is-visible)').forEach((element) => {
      const rect = element.getBoundingClientRect();
      if (rect.top < window.innerHeight && rect.bottom > 0) element.classList.add('is-visible');
    });
  }, 180);
});

const journey = document.querySelector('.journey');
if (journey) {
  const journeyObserver = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) journey.classList.add('in-view');
  }, { threshold: 0.25 });
  journeyObserver.observe(journey);
}

// KPI count-up
const countObserver = new IntersectionObserver((entries, observer) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    const element = entry.target;
    const target = Number(element.dataset.count);
    if (reducedMotion || !Number.isFinite(target)) {
      element.textContent = String(target);
    } else {
      const start = performance.now();
      const duration = 1100;
      const tick = (now) => {
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        element.textContent = String(Math.round(target * eased));
        if (progress < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
    observer.unobserve(element);
  });
}, { threshold: 0.55 });

document.querySelectorAll('[data-count]').forEach((element) => countObserver.observe(element));

// Signature page rail and metallic cursor light.
const railLinks = [...document.querySelectorAll('.page-rail a[data-section]')];
const railSections = railLinks
  .map((link) => ({ link, section: document.getElementById(link.dataset.section) }))
  .filter((item) => item.section);
let scrollFrame = false;

const updatePageRail = () => {
  const scrollable = document.documentElement.scrollHeight - window.innerHeight;
  const progress = scrollable > 0 ? Math.min(window.scrollY / scrollable, 1) : 0;
  document.documentElement.style.setProperty('--scroll-progress', progress.toFixed(4));

  let current = railSections[0];
  railSections.forEach((item) => {
    if (item.section.getBoundingClientRect().top <= window.innerHeight * 0.46) current = item;
  });
  railLinks.forEach((link) => link.classList.toggle('active', link === current?.link));
  scrollFrame = false;
};

window.addEventListener('scroll', () => {
  if (!scrollFrame) {
    scrollFrame = true;
    requestAnimationFrame(updatePageRail);
  }
}, { passive: true });
updatePageRail();

document.querySelectorAll('.art-card').forEach((card) => {
  card.addEventListener('pointermove', (event) => {
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--card-x', `${event.clientX - rect.left}px`);
    card.style.setProperty('--card-y', `${event.clientY - rect.top}px`);
  });
});

// Full-screen collection viewer.
const experienceDialog = document.querySelector('.experience-dialog');
const experienceData = [
  {
    key: 'hospitality',
    title: 'Hospitality',
    image: 'assets/resort_exterior.png',
    alt: 'Yart mountain hotel and private lodge at golden hour',
    lead: 'A stay shaped around attention, privacy and the unhurried character of the mountains.',
    details: ['Signature hotel suites', 'Private forest cabins', 'Concierge-led stays'],
    quote: 'Ancient roots. Modern comforts. Pure Carpathians.'
  },
  {
    key: 'wellness',
    title: 'Wellness',
    image: 'assets/spa_interior.png',
    alt: 'Yart mountain spa with open views across snow-capped peaks',
    lead: 'A restorative world where water, warmth and modern longevity practices move at nature\'s pace.',
    details: ['Mountain spa rituals', 'Longevity programmes', 'Beauty and recovery'],
    quote: 'Sustaining the land that restores your soul.'
  },
  {
    key: 'living',
    title: 'Living',
    image: 'assets/yart-living-v1.png',
    alt: 'Private Yart villa interior filled with Carpathian sunlight',
    lead: 'Private homes composed around long views, honest materials and a quieter definition of luxury.',
    details: ['Private mountain villas', 'Serviced apartments', 'Owner privileges'],
    quote: 'Rooted in tradition. Built for tomorrow.'
  },
  {
    key: 'dining',
    title: 'Dining',
    image: 'assets/yart-dining-v1.png',
    alt: 'Candlelit Yart dining room overlooking the mountain valley',
    lead: 'A culinary collection that brings local seasons, generous tables and contemporary Ukrainian craft together.',
    details: ['Signature restaurants', 'All-day food hall', 'Private dining rituals'],
    quote: 'Tradition meets tranquility.'
  }
];

if (experienceDialog) {
  const dialogImage = experienceDialog.querySelector('.dialog-visual img');
  const dialogImageIndex = experienceDialog.querySelector('.dialog-image-index');
  const dialogCountCurrent = experienceDialog.querySelector('.dialog-count span');
  const dialogTitle = experienceDialog.querySelector('#experience-dialog-title');
  const dialogLead = experienceDialog.querySelector('.dialog-lead');
  const dialogDetails = experienceDialog.querySelector('.dialog-details');
  const dialogQuote = experienceDialog.querySelector('blockquote');
  const dialogClose = experienceDialog.querySelector('.dialog-close');
  const dialogPrevious = experienceDialog.querySelector('[data-dialog-nav="previous"]');
  const dialogNext = experienceDialog.querySelector('[data-dialog-nav="next"]');
  const dialogEnquire = experienceDialog.querySelector('.dialog-enquire');
  let activeExperience = 0;
  let changeTimer;

  const populateExperience = (index) => {
    const item = experienceData[index];
    const displayIndex = String(index + 1).padStart(2, '0');
    dialogImage.src = item.image;
    dialogImage.alt = item.alt;
    dialogImageIndex.textContent = displayIndex;
    dialogCountCurrent.textContent = displayIndex;
    dialogTitle.textContent = item.title;
    dialogLead.textContent = item.lead;
    dialogQuote.textContent = item.quote;
    dialogDetails.replaceChildren(...item.details.map((detail, detailIndex) => {
      const row = document.createElement('li');
      const number = document.createElement('span');
      number.textContent = String(detailIndex + 1).padStart(2, '0');
      row.append(number, document.createTextNode(detail));
      return row;
    }));
  };

  const showExperience = (index, opening = false) => {
    window.clearTimeout(changeTimer);
    activeExperience = (index + experienceData.length) % experienceData.length;
    experienceDialog.classList.remove('is-ready');
    const update = () => {
      populateExperience(activeExperience);
      requestAnimationFrame(() => experienceDialog.classList.add('is-ready'));
    };
    if (opening) update();
    else changeTimer = window.setTimeout(update, 240);
  };

  const openExperience = (key) => {
    const index = Math.max(0, experienceData.findIndex((item) => item.key === key));
    showExperience(index, true);
    if (!experienceDialog.open) experienceDialog.showModal();
    document.body.classList.add('dialog-open');
  };

  const closeExperience = () => {
    experienceDialog.classList.remove('is-ready');
    window.setTimeout(() => {
      if (experienceDialog.open) experienceDialog.close();
      document.body.classList.remove('dialog-open');
    }, 320);
  };

  document.querySelectorAll('.art-open[data-experience]').forEach((button) => {
    button.addEventListener('click', () => openExperience(button.dataset.experience));
  });
  dialogClose?.addEventListener('click', closeExperience);
  dialogPrevious?.addEventListener('click', () => showExperience(activeExperience - 1));
  dialogNext?.addEventListener('click', () => showExperience(activeExperience + 1));
  dialogEnquire?.addEventListener('click', () => {
    if (experienceDialog.open) experienceDialog.close();
    experienceDialog.classList.remove('is-ready');
    document.body.classList.remove('dialog-open');
  });
  experienceDialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeExperience();
  });
  experienceDialog.addEventListener('click', (event) => {
    if (event.target === experienceDialog) closeExperience();
  });
  experienceDialog.addEventListener('close', () => document.body.classList.remove('dialog-open'));
}

// Scroll-directed ritual chapter.
const ritualSteps = [...document.querySelectorAll('.ritual-step[data-ritual]')];
const ritualImages = [...document.querySelectorAll('.ritual-image[data-ritual-image]')];
const ritualMeta = document.querySelector('.ritual-visual-meta strong');
const ritualIndexCurrent = document.querySelector('.ritual-index span');
const ritualIndexLine = document.querySelector('.ritual-index i');
const ritualNames = ['First light', 'A ritual of water', 'The table at dusk', 'The quiet after'];

const setRitual = (index) => {
  ritualSteps.forEach((step) => step.classList.toggle('is-active', Number(step.dataset.ritual) === index));
  ritualImages.forEach((image) => image.classList.toggle('is-active', Number(image.dataset.ritualImage) === index));
  if (ritualMeta) ritualMeta.textContent = ritualNames[index] || ritualNames[0];
  if (ritualIndexCurrent) ritualIndexCurrent.textContent = String(index + 1).padStart(2, '0');
  if (ritualIndexLine) ritualIndexLine.style.width = `${22 + index * 14}px`;
};

if (ritualSteps.length) {
  const ritualObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) setRitual(Number(entry.target.dataset.ritual));
    });
  }, { rootMargin: '-38% 0px -38% 0px', threshold: 0 });
  ritualSteps.forEach((step) => {
    ritualObserver.observe(step);
    step.addEventListener('pointerenter', () => setRitual(Number(step.dataset.ritual)));
    step.addEventListener('focus', () => setRitual(Number(step.dataset.ritual)));
  });
  setRitual(0);
}

// Custom WebGL contour field gives the location its own living terrain identity.
const terrainCanvas = document.getElementById('terrain-map');
if (terrainCanvas) {
  const gl = terrainCanvas.getContext('webgl', { alpha: false, antialias: true });
  if (gl) {
    const vertexSource = `
      attribute vec2 position;
      void main() { gl_Position = vec4(position, 0.0, 1.0); }
    `;
    const fragmentSource = `
      precision highp float;
      uniform vec2 resolution;
      uniform vec2 mouse;
      uniform float time;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float value = 0.0;
        float amplitude = 0.5;
        for (int i = 0; i < 5; i++) {
          value += amplitude * noise(p);
          p = p * 2.02 + vec2(17.3, 9.2);
          amplitude *= 0.5;
        }
        return value;
      }
      void main() {
        vec2 uv = gl_FragCoord.xy / resolution.xy;
        vec2 p = uv;
        p.x *= resolution.x / resolution.y;
        float terrain = fbm(p * 3.0 + vec2(time * 0.018, -time * 0.01));
        terrain += 0.16 * sin(p.x * 3.4 + terrain * 4.5);
        float band = terrain * 17.0;
        float edge = min(fract(band), 1.0 - fract(band));
        float contour = 1.0 - smoothstep(0.018, 0.075, edge);
        float fineBand = terrain * 42.0;
        float fineEdge = min(fract(fineBand), 1.0 - fract(fineBand));
        float fine = (1.0 - smoothstep(0.012, 0.045, fineEdge)) * 0.22;
        vec3 deep = vec3(0.115, 0.061, 0.038);
        vec3 warm = vec3(0.27, 0.145, 0.082);
        vec3 color = mix(deep, warm, smoothstep(0.18, 0.88, terrain));
        color += (contour * 0.56 + fine) * vec3(0.72, 0.42, 0.22);
        float light = 1.0 - smoothstep(0.0, 0.48, distance(uv, mouse));
        color += light * vec3(0.22, 0.13, 0.065);
        float vignette = smoothstep(0.82, 0.22, distance(uv, vec2(0.5)));
        color *= 0.72 + vignette * 0.38;
        gl_FragColor = vec4(color, 1.0);
      }
    `;

    const compileShader = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
    };
    const vertexShader = compileShader(gl.VERTEX_SHADER, vertexSource);
    const fragmentShader = compileShader(gl.FRAGMENT_SHADER, fragmentSource);
    if (vertexShader && fragmentShader) {
      const program = gl.createProgram();
      gl.attachShader(program, vertexShader);
      gl.attachShader(program, fragmentShader);
      gl.linkProgram(program);
      gl.useProgram(program);

      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]), gl.STATIC_DRAW);
      const position = gl.getAttribLocation(program, 'position');
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
      const resolution = gl.getUniformLocation(program, 'resolution');
      const mouse = gl.getUniformLocation(program, 'mouse');
      const time = gl.getUniformLocation(program, 'time');

      const drawTerrain = (now) => {
        const rect = terrainCanvas.getBoundingClientRect();
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        const width = Math.max(1, Math.round(rect.width * ratio));
        const height = Math.max(1, Math.round(rect.height * ratio));
        if (terrainCanvas.width !== width || terrainCanvas.height !== height) {
          terrainCanvas.width = width;
          terrainCanvas.height = height;
          gl.viewport(0, 0, width, height);
        }
        const localX = Math.min(Math.max((pointerX - rect.left) / rect.width, 0), 1);
        const localY = 1 - Math.min(Math.max((pointerY - rect.top) / rect.height, 0), 1);
        gl.uniform2f(resolution, width, height);
        gl.uniform2f(mouse, localX, localY);
        gl.uniform1f(time, now * 0.001);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        if (!reducedMotion) requestAnimationFrame(drawTerrain);
      };
      requestAnimationFrame(drawTerrain);
    }
  }
}

// Header state and navigation.
const header = document.querySelector('.site-header');
const menuButton = document.querySelector('.menu-toggle');
const updateHeader = () => header?.classList.toggle('scrolled', window.scrollY > 30);
updateHeader();
window.addEventListener('scroll', updateHeader, { passive: true });

menuButton?.addEventListener('click', () => {
  const open = header.classList.toggle('menu-open');
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  document.body.style.overflow = open ? 'hidden' : '';
});

document.querySelectorAll('.site-nav a').forEach((link) => {
  link.addEventListener('click', () => {
    header?.classList.remove('menu-open');
    menuButton?.setAttribute('aria-expanded', 'false');
    menuButton?.setAttribute('aria-label', 'Open menu');
    document.body.style.overflow = '';
  });
});

// Local enquiry confirmation until the production form endpoint is connected.
const form = document.querySelector('.contact-form');
form?.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const status = form.querySelector('.form-status');
  const name = new FormData(form).get('name')?.toString().trim();
  status.textContent = `Thank you${name ? `, ${name}` : ''}. Your private enquiry has been noted.`;
  form.reset();
});
