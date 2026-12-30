const one = selector => document.querySelector(selector);
const roles = [...document.querySelectorAll('[data-role]')];
const languages = document.querySelectorAll('.locale button');
const shot = one('#shot');
const dialog = one('dialog');
const descriptions = {
  organizer: [
    'Organizers can filter teams by missing checkpoints, submissions or mentoring bookings.',
    'A organização pode filtrar as equipes que ainda não enviaram o checkpoint ou o projeto, ou que não reservaram mentoria.'
  ],
  participant: [
    'Teammates share one submission. The first judge to score the project locks it for editing.',
    'A equipe compartilha uma entrega. O primeiro voto do júri bloqueia a edição do projeto.'
  ],
  mentor: [
    'Mentors set their availability and add a meeting link to each booking.',
    'Cada mentor define seus horários e adiciona o link da reunião a cada reserva.'
  ],
  judge: [
    'Judges score submitted projects on impact (40%), execution (35%) and originality (25%).',
    'O júri avalia os projetos enviados por impacto (40%), execução (35%) e originalidade (25%).'
  ]
};
let pt = false;
const local = (en, br) => pt ? br : en;

function showRole(button) {
  roles.forEach(item => item.setAttribute('aria-pressed', item === button));
  const role = button.dataset.role;
  const file = './screens/' + role + local('-en', '-pt');
  one('source').srcset = file + '-small.png';
  shot.src = file + '.png';
  shot.alt = button.textContent + ': Open City Sprint';
  one('figcaption').textContent = local(...descriptions[role]);
}
roles.forEach(button => button.onclick = () => showRole(button));

function label(selector, text) {
  const element = one(selector);
  element.title = text;
  element.setAttribute('aria-label', text);
}

languages.forEach(button => button.onclick = () => {
  pt = button.lang === 'pt-BR';
  document.documentElement.lang = button.lang;
  languages.forEach(item => item.setAttribute('aria-pressed', item === button));
  document.querySelectorAll('[data-pt]').forEach(element => {
    element.dataset.en ??= element.textContent;
    element.textContent = local(element.dataset.en, element.dataset.pt);
  });
  document.title = 'Hackathon Kit | ' + one('.intro p').textContent;
  document.querySelectorAll('.readme').forEach(link => {
    link.href = one('.primary').href + local('#readme', '/blob/main/README.pt-BR.md');
  });
  label('#expand', local('Expand screenshot', 'Ampliar captura'));
  label('#close', local('Close', 'Fechar'));
  label('#copy', local('Copy commands', 'Copiar comandos'));
  one('#status').textContent = '';
  showRole(one('.roles [aria-pressed=true]'));
});

one('#expand').onclick = () => {
  one('dialog img').src = matchMedia(one('source').media).matches ? one('source').srcset : shot.src;
  one('#caption').textContent = shot.alt;
  dialog.showModal();
  dialog.scrollTo(0, 0);
};
one('#close').onclick = () => dialog.close();
dialog.onclick = event => {
  if (event.target === dialog) dialog.close();
};

let timer;
one('#copy').onclick = async () => {
  const code = one('pre code');
  try {
    await navigator.clipboard.writeText(code.textContent);
    one('#status').textContent = local('Copied', 'Copiado');
  } catch {
    const range = document.createRange();
    range.selectNodeContents(code);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    one('#status').textContent = local('Text selected', 'Texto selecionado');
  }
  clearTimeout(timer);
  timer = setTimeout(() => one('#status').textContent = '', 2500);
};

// A halftone ribbon on each margin. Draw once per layout change.
const canvas = one('canvas');
function draw() {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const scale = Math.min(devicePixelRatio, 2);
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(scale, scale);
  const narrow = width < 800;
  const span = narrow ? width * .22 : (width - 480) * .5;
  const step = narrow ? 5 : 8;
  for (const right of [false, true]) {
    for (let x = 0; x < span; x += step) {
      const t = x / span;
      for (let i = 0; i < 42; i++) {
        const v = i / 41;
        const wave = Math.sin(t * 5.5 + v * 3 + (right ? 2.2 : -.6));
        const y = height * (.07 + .59 * t + .67 * v + .17 * wave);
        const alpha = Math.pow(1 - t, 1.25) * Math.sin(v * Math.PI);
        ctx.globalAlpha = alpha * (narrow ? .32 : .93) * Math.max(0, Math.min(1, (height - y) / 55));
        ctx.fillStyle = (right ? v > .68 : v < .18) ? '#18aa79' : '#193fc9';
        ctx.beginPath();
        ctx.arc(right ? width - x : x, y, step * (.09 + .19 * alpha), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}
new ResizeObserver(draw).observe(canvas);
