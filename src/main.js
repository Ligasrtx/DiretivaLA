import { esc, toast } from './ui.js';
import { initAuth, onAuthChange, isAdmin, getProfile, loginGoogle, logout } from './auth.js';
import { Eventos, Documentos, Galeria, MensagensContato } from './api.js';

/* ── SCROLL PROGRESS ── */
window.addEventListener('scroll', () => {
  const s = document.documentElement;
  const prog = (s.scrollTop / (s.scrollHeight - s.clientHeight)) * 100;
  document.getElementById('progress-bar').style.width = prog + '%';
});

/* ── NAVBAR BG ── */
window.addEventListener('scroll', () => {
  const nav = document.getElementById('navbar');
  nav.style.background = window.scrollY > 60 ? 'rgba(5,14,8,0.95)' : 'rgba(5,14,8,0.72)';
});

/* ── HAMBURGER ── */
window.toggleMenu = function toggleMenu() {
  const links = document.querySelector('.nav-links');
  links.style.display = links.style.display === 'flex' ? 'none' : 'flex';
};

/* ── COUNTER ANIMATION ── */
const nums = document.querySelectorAll('.num[data-target]');
const counterObs = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    const el = e.target;
    const target = parseInt(el.dataset.target);
    let curr = 0;
    const step = Math.ceil(target / 40);
    const timer = setInterval(() => {
      curr += step;
      if (curr >= target) { curr = target; clearInterval(timer); }
      el.textContent = curr + (target >= 100 ? '+' : '');
    }, 40);
    counterObs.unobserve(el);
  });
}, { threshold: .4 });
nums.forEach((n) => counterObs.observe(n));

/* ── CORES PADRONIZADAS POR LIGA ──
   Fonte única de verdade: usada nas tags e nos pontinhos do calendário. */
const LIGA_COLOR = {
  LAPA: { hex: '#e6484a', cls: 'etag-red' },
  Pediatria: { hex: '#e8729f', cls: 'etag-pink' },
  LAMF: { hex: '#f58220', cls: 'etag-orange' },
  LASM: { hex: '#F5A623', cls: 'etag-gold' },
  LAEM: { hex: '#b98ee0', cls: 'etag-purple' },
  General: { hex: '#3EC878', cls: 'etag-green' },
  'Exámenes': { hex: '#6ab0f0', cls: 'etag-blue' },
};
const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const MON_ABBR = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

/* ── CALENDÁRIO / EVENTOS (dados reais do Supabase) ── */
let EVENTS = {}; // { 'YYYY-MM-DD': [{titulo,descricao,liga,hora}, ...] }
const today = new Date();
let calYear = today.getFullYear();
let calMonth = today.getMonth();

function agruparEventosPorData(rows) {
  const map = {};
  rows.forEach((ev) => {
    (map[ev.data] ||= []).push(ev);
  });
  return map;
}

function renderCal() {
  const lbl = document.getElementById('cal-month-label');
  lbl.textContent = `${MONTHS[calMonth]} ${calYear}`;
  const grid = document.getElementById('cal-days');
  grid.innerHTML = '';
  const first = new Date(calYear, calMonth, 1).getDay();
  const days = new Date(calYear, calMonth + 1, 0).getDate();
  for (let i = 0; i < first; i++) {
    const d = document.createElement('div');
    d.className = 'cal-day empty';
    grid.appendChild(d);
  }
  for (let d = 1; d <= days; d++) {
    const el = document.createElement('div');
    el.className = 'cal-day';
    el.textContent = d;
    const key = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    if (today.getFullYear() === calYear && today.getMonth() === calMonth && today.getDate() === d) el.classList.add('today');
    if (EVENTS[key]) {
      el.classList.add('has-event');
      const dotsWrap = document.createElement('div');
      dotsWrap.className = 'cal-day-dots';
      const ligasDoDia = [...new Set(EVENTS[key].map((ev) => ev.liga))].slice(0, 3);
      ligasDoDia.forEach((liga) => {
        const dot = document.createElement('span');
        dot.style.background = (LIGA_COLOR[liga] || LIGA_COLOR.General).hex;
        dotsWrap.appendChild(dot);
      });
      el.appendChild(dotsWrap);
    }
    el.onclick = () => selectDay(d, key, el);
    grid.appendChild(el);
  }
  renderEventList(null);
}

function selectDay(d, key, el) {
  document.querySelectorAll('.cal-day.selected').forEach((x) => x.classList.remove('selected'));
  el.classList.add('selected');
  renderEventList(key);
}

function renderEventList(filter) {
  const list = document.getElementById('eventos-list');
  const entries = [];
  Object.entries(EVENTS).forEach(([k, evs]) => {
    if (!filter || k === filter) evs.forEach((ev) => entries.push([k, ev]));
  });
  entries.sort(([a], [b]) => a.localeCompare(b));
  if (entries.length === 0) {
    list.innerHTML = '<div class="estado-vazio">Ningún evento en este día.<br><span style="font-size:.75rem">Seleccione una fecha con ● para ver eventos.</span></div>';
    return;
  }
  list.innerHTML = entries.slice(0, filter ? entries.length : 5).map(([key, ev]) => {
    const dt = new Date(key + 'T00:00:00');
    const cor = LIGA_COLOR[ev.liga] || LIGA_COLOR.General;
    return `
      <div class="evento-item">
        <div class="evento-date-bar">
          <span class="day">${dt.getDate()}</span>
          <span class="month">${MON_ABBR[dt.getMonth()]}</span>
        </div>
        <div class="evento-info">
          <h4>${esc(ev.titulo)}</h4>
          <p>${esc(ev.descricao)}</p>
          <div class="evento-tags">
            <span class="etag ${cor.cls}">${esc(ev.liga)}</span>
            <span class="etag etag-green"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg> ${esc(ev.hora)}</span>
          </div>
        </div>
      </div>`;
  }).join('');
}

window.changeMonth = function changeMonth(dir) {
  calMonth += dir;
  if (calMonth < 0) { calMonth = 11; calYear--; }
  if (calMonth > 11) { calMonth = 0; calYear++; }
  renderCal();
};

function atualizarBannerProximoEvento(rows) {
  const banner = document.getElementById('notice-banner');
  const hojeStr = today.toISOString().slice(0, 10);
  const futuros = rows.filter((ev) => ev.data >= hojeStr).sort((a, b) => a.data.localeCompare(b.data));
  if (futuros.length === 0) {
    banner.style.display = 'none';
    return;
  }
  const proximo = futuros[0];
  const dt = new Date(proximo.data + 'T00:00:00');
  document.getElementById('notice-text').textContent =
    `${proximo.titulo} · ${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}/${dt.getFullYear()}`;
}

async function carregarEventos() {
  try {
    const rows = await Eventos.listar();
    EVENTS = agruparEventosPorData(rows);
    document.getElementById('notice-banner').style.display = '';
    atualizarBannerProximoEvento(rows);
  } catch (err) {
    console.error(err);
    EVENTS = {};
    document.getElementById('notice-banner').style.display = 'none';
  } finally {
    renderCal(); // sempre desenha a grade do mês atual, mesmo sem eventos
  }
}

/* ── DOCUMENTOS ── */
async function carregarDocumentos() {
  const wrap = document.getElementById('docs-rows');
  try {
    const docs = await Documentos.listar();
    if (docs.length === 0) {
      wrap.innerHTML = '<div class="estado-vazio">Todavía no hay documentos publicados.</div>';
      return;
    }
    wrap.innerHTML = docs.map((doc) => {
      const dt = new Date(doc.data_publicacao + 'T00:00:00');
      const dataFmt = `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}/${dt.getFullYear()}`;
      const tamanho = doc.tamanho_kb ? `${doc.tamanho_kb} KB` : '';
      return `
        <div class="doc-row">
          <div class="doc-icon"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h9l5 5v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z"/><path d="M15 3v5h5"/><path d="M8 13h8M8 17h5"/></svg></div>
          <div class="doc-info">
            <h5>${esc(doc.titulo)}</h5>
            <small>${esc(doc.subtitulo || '')}</small>
          </div>
          <div class="doc-meta">${dataFmt}<br/><span style="color:var(--g5);font-size:.7rem">${esc(doc.tipo_arquivo)}${tamanho ? ' · ' + esc(tamanho) : ''}</span></div>
          <a class="doc-dl" href="${esc(Documentos.urlPublica(doc.file_path))}" target="_blank" rel="noopener">↓ Descargar</a>
        </div>`;
    }).join('');
  } catch (err) {
    console.error(err);
    wrap.innerHTML = '<div class="estado-vazio">No se pudieron cargar los documentos.</div>';
  }
}

/* ── GALERIA ── */
async function carregarGaleria() {
  const wrap = document.getElementById('galeria-grid');
  try {
    const itens = await Galeria.listar();
    if (itens.length === 0) {
      wrap.innerHTML = '<div class="estado-vazio">Todavía no hay fotos en la galería.</div>';
      return;
    }
    wrap.innerHTML = itens.map((item, i) => {
      const url = Galeria.urlPublica(item.image_path);
      const conteudo = url
        ? `<img class="gal-img" src="${esc(url)}" alt="${esc(item.titulo)}"/>`
        : `<div class="gal-placeholder gal-grad-${i % 5}"><span>${iconeGaleria(item.categoria)}</span><p>${esc(item.titulo)}</p></div>`;
      return `
        <div class="gal-item${item.destaque ? ' big' : ''}" data-cat="${esc(item.categoria)}">
          ${conteudo}
          <div class="gal-overlay"><span class="gal-overlay-text">${esc(item.titulo)}</span></div>
        </div>`;
    }).join('');
  } catch (err) {
    console.error(err);
    wrap.innerHTML = '<div class="estado-vazio">No se pudo cargar la galería.</div>';
  }
}

function iconeGaleria(categoria) {
  const icones = {
    eventos: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>',
    workshops: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5h1a2 2 0 0 0 2-2V5a2 2 0 0 0 0-2Z"/><path d="M15 3a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5h-1a2 2 0 0 1-2-2V5a2 2 0 0 1 0-2Z"/></svg>',
    congressos: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 1 8l11 5 9-4.1V16h2V8Z"/><path d="M5 10.5V15c0 1.7 3.1 3 7 3s7-1.3 7-3v-4.5"/></svg>',
  };
  return icones[categoria] || icones.eventos;
}

window.filterGal = function filterGal(btn, cat) {
  document.querySelectorAll('.gf-btn').forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
  document.querySelectorAll('.gal-item').forEach((item) => {
    item.style.display = (cat === 'todos' || item.dataset.cat === cat) ? 'flex' : 'none';
  });
};

/* ── EQUIPE TOGGLE (estático, sem banco) ── */
window.toggleAux = function toggleAux(btn) {
  const list = btn.nextElementSibling;
  if (!list || !list.classList.contains('equipe-aux')) return;
  const isOpen = list.classList.toggle('open');
  const count = list.children.length;
  const label = count === 1 ? 'miembro auxiliar' : 'miembros auxiliares';
  btn.textContent = isOpen ? `− ${count} ${label} ▴` : `+ ${count} ${label} ▾`;
};

/* ── FORMULÁRIO DE CONTATO ── */
window.handleSubmit = async function handleSubmit() {
  const btn = document.getElementById('ct-submit');
  const nome = document.getElementById('ct-nome').value.trim();
  const email = document.getElementById('ct-email').value.trim();
  const semestre = document.getElementById('ct-semestre').value;
  const assunto = document.getElementById('ct-assunto').value;
  const mensagem = document.getElementById('ct-mensagem').value.trim();
  const honeypot = document.getElementById('ct-hp').value;

  if (!nome || !email || !mensagem) {
    toast('Complete nombre, correo y mensaje.', 'error');
    return;
  }

  const original = btn.innerHTML;
  btn.disabled = true;
  try {
    await MensagensContato.enviar({ nome, email, semestre, assunto, mensagem, honeypot });
    btn.innerHTML = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4 4L19 7"/></svg> ¡Mensaje enviado!';
    btn.style.background = 'linear-gradient(135deg,#1B4F8A,#2a6fba)';
    document.getElementById('ct-nome').value = '';
    document.getElementById('ct-email').value = '';
    document.getElementById('ct-semestre').value = '';
    document.getElementById('ct-assunto').value = '';
    document.getElementById('ct-mensagem').value = '';
    setTimeout(() => {
      btn.innerHTML = original;
      btn.style.background = '';
      btn.disabled = false;
    }, 3000);
  } catch (err) {
    console.error(err);
    toast('No se pudo enviar el mensaje. Intente de nuevo.', 'error');
    btn.disabled = false;
  }
};

/* ── AUTENTICAÇÃO (login Google no nav) ── */
function renderNavAuth() {
  const el = document.getElementById('nav-auth');
  const profile = getProfile();
  if (!profile) {
    el.innerHTML = `
      <button class="nav-login" id="btn-login">
        <svg class="icon" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.5 12.2c0-.8-.1-1.5-.2-2.2H12v4.3h5.9c-.3 1.4-1 2.6-2.2 3.4v2.8h3.6c2.1-1.9 3.2-4.8 3.2-8.3Z"/><path fill="#34A853" d="M12 23c2.9 0 5.4-1 7.2-2.6l-3.6-2.8c-1 .7-2.2 1.1-3.6 1.1-2.8 0-5.1-1.9-6-4.4H2.3v2.9C4.1 20.5 7.8 23 12 23Z"/><path fill="#FBBC05" d="M6 14.3c-.2-.7-.4-1.5-.4-2.3s.1-1.6.4-2.3V6.8H2.3C1.5 8.4 1 10.2 1 12s.5 3.6 1.3 5.2Z"/><path fill="#EA4335" d="M12 5c1.6 0 3 .5 4.1 1.6l3.1-3.1C17.4 1.7 14.9.8 12 .8 7.8.8 4.1 3.2 2.3 6.8L6 9.7C6.9 7.2 9.2 5 12 5Z"/></svg>
        Iniciar sesión
      </button>`;
    document.getElementById('btn-login').addEventListener('click', loginGoogle);
    return;
  }
  const avatar = profile.avatar_url
    ? `<img src="${esc(profile.avatar_url)}" alt=""/>`
    : `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4.4 3.6-8 8-8s8 3.6 8 8"/></svg>`;
  el.innerHTML = `
    <button class="nav-login" id="btn-logout" title="${isAdmin() ? 'Admin · ' : ''}${esc(profile.nome || profile.email)} — cerrar sesión">
      ${avatar} ${isAdmin() ? 'Admin' : esc((profile.nome || profile.email || '').split(' ')[0])}
    </button>`;
  document.getElementById('btn-logout').addEventListener('click', async () => {
    await logout();
    toast('Sesión cerrada.');
  });
}

/* ── FADE IN OBSERVER (com stagger em cascata por grupo) ──
   Ao revelar, os estilos inline de transform/transition são limpos no fim
   da transição para não bloquear os efeitos de :hover (que também usam
   transform) definidos no CSS. Roda de novo após cada fetch, pra pegar
   os cards inseridos dinamicamente (documentos/galeria/eventos). */
function ativarFadeIn() {
  const fadeEls = document.querySelectorAll(
    '.liga-card,.transp-card,.dir-card,.evento-item,.mes-card,.pilar-card,.equipe-card,.contact-item,.gal-item,.doc-row'
  );
  const fadeObs = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target;
      el.style.opacity = '1';
      el.style.transform = el.dataset.revealAxis === 'x' ? 'translateX(0)' : 'translateY(0)';
      el.addEventListener('transitionend', () => {
        el.style.transition = '';
        el.style.transform = '';
      }, { once: true });
      fadeObs.unobserve(el);
    });
  }, { threshold: .1 });
  fadeEls.forEach((el) => {
    if (el.dataset.faded) return; // já observado numa passada anterior
    el.dataset.faded = '1';
    const siblingIndex = [...el.parentElement.children].indexOf(el);
    const delay = Math.min(siblingIndex * 70, 420);
    const isX = el.classList.contains('dir-card') || el.classList.contains('evento-item') || el.classList.contains('contact-item');
    el.dataset.revealAxis = isX ? 'x' : 'y';
    el.style.opacity = '0';
    el.style.transform = isX ? 'translateX(16px)' : 'translateY(20px)';
    el.style.transition = `opacity .5s ease ${delay}ms, transform .5s ease ${delay}ms`;
    fadeObs.observe(el);
  });
}

/* ── BOOT ── */
async function boot() {
  await initAuth();
  onAuthChange(renderNavAuth);
  await Promise.all([carregarEventos(), carregarDocumentos(), carregarGaleria()]);
  ativarFadeIn();
  // novas seções (docs/galeria/eventos) chegam depois do primeiro fade-in — roda de novo.
  setTimeout(ativarFadeIn, 50);
}
boot();
