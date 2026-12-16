// Movement for the story: scene changes, counting numbers and floating hearts.
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

const SCENES = [
  [{ opacity: 0, transform: 'scale(1.18)', filter: 'blur(10px)' }, { opacity: 1, transform: 'scale(1)', filter: 'blur(0)' }],
  [{ clipPath: 'circle(0% at 50% 55%)' }, { clipPath: 'circle(150% at 50% 55%)' }],
  [{ transform: 'translateX(100%) rotate(6deg)' }, { transform: 'translateX(0) rotate(0)' }],
  [{ opacity: 0, transform: 'perspective(900px) rotateY(-70deg)' }, { opacity: 1, transform: 'perspective(900px) rotateY(0)' }],
  [{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0 0 0 0)' }],
];
let lastScene = -1;
let glyphs = ['♥', '♥', '♥', '✦'];

// Each theme bursts with its own symbols (hearts, snowflakes, party poppers).
export function setGlyphs(list) {
  glyphs = list;
}

function countUp(node) {
  const target = Number(node.textContent);
  if (!Number.isInteger(target) || target < 2) return;
  const started = performance.now();
  const step = (now) => {
    const share = Math.min(1, Math.max(0, (now - started) / 1100));
    node.textContent = Math.round(target * (1 - (1 - share) ** 3));
    if (share < 1 && node.isConnected) requestAnimationFrame(step);
  };
  node.textContent = '0';
  requestAnimationFrame(step);
}

export function burstHearts(stage, x = 50, y = 80, count = 14) {
  if (calm.matches) return;
  for (let i = 0; i < count; i += 1) {
    const heart = document.createElement('span');
    heart.className = 'burst';
    heart.textContent = glyphs[i % glyphs.length];
    heart.style.left = `${x}%`;
    heart.style.top = `${y}%`;
    heart.style.fontSize = `${14 + Math.random() * 26}px`;
    stage.append(heart);
    const dx = (Math.random() - 0.5) * 240;
    const dy = -(120 + Math.random() * 280);
    heart.animate([
      { transform: 'translate(-50%, -50%) scale(0.3)', opacity: 1 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${dx / 4}deg) scale(1)`, opacity: 0 },
    ], { duration: 1500 + Math.random() * 900, easing: 'cubic-bezier(.2,.6,.3,1)' }).onfinish = () => heart.remove();
  }
}

export function playEffects(stage, slideIndex) {
  stage.querySelectorAll('.burst').forEach((node) => node.remove());
  if (calm.matches) return;
  const slide = stage.querySelector('.slide');
  let scene = Math.floor(Math.random() * SCENES.length);
  if (scene === lastScene) scene = (scene + 1) % SCENES.length;
  lastScene = scene;
  if (slideIndex > 0) {
    slide.animate(SCENES[scene], { duration: 750, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  [...slide.children].forEach((child, i) => {
    child.animate([{ opacity: 0, translate: '0 34px' }, { opacity: 1, translate: '0 0' }],
      { duration: 650, delay: 180 + i * 170, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
  });
  slide.querySelectorAll('.giant, .tally b, .keepers b, .seasons b').forEach(countUp);
  if (slide.querySelector('.letter, .divider, .bookends, .heart-photo')) {
    window.setTimeout(() => { if (stage.isConnected) burstHearts(stage); }, 500);
  }
}
