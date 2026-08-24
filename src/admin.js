import { esc, toast } from './ui.js';
import { initAuth, onAuthChange, isAdmin, getProfile, loginGoogle, logout } from './auth.js';
import { Eventos, Documentos, Galeria, MensagensContato } from './api.js';

const app = document.getElementById('app');
let abaAtual = 'eventos';

function renderShell() {
  const profile = getProfile();

  if (!profile) {
    app.innerHTML = `
      <div class="admin-gate">
        <h1>Panel de Administración</h1>
        <p>Iniciá sesión con tu cuenta Google para gestionar el contenido del sitio.</p>
        <button class="btn-primary" id="gate-login">Iniciar sesión con Google</button>
      </div>`;
    document.getElementById('gate-login').addEventListener('click', loginGoogle);
    return;
  }

  if (!isAdmin()) {
    app.innerHTML = `
      <div class="admin-gate">
        <h1>Sin permisos</h1>
        <p>Tu cuenta (${esc(profile.email)}) no tiene acceso de administrador todavía.<br/>
        Pedile a un admin que te habilite en la tabla <code>profiles</code>.</p>
        <button class="btn-secondary" id="gate-logout">Cerrar sesión</button>
      </div>`;
    document.getElementById('gate-logout').addEventListener('click', logout);
    return;
  }

  app.innerHTML = `
    <div class="admin-sidebar">
      <div style="padding:0 14px 20px;font-family:'Syne',sans-serif;font-weight:700">Diretiva · Admin</div>
      <button data-tab="eventos">📅 Eventos</button>
      <button data-tab="documentos">📄 Documentos</button>
      <button data-tab="galeria">🖼 Galería</button>
      <button data-tab="mensajes">✉️ Mensajes</button>
      <div style="flex:1"></div>
      <button id="admin-logout" style="color:var(--white2)">← Cerrar sesión (${esc(profile.email)})</button>
    </div>
    <div class="admin-main" id="admin-main"></div>`;

  document.getElementById('admin-logout').addEventListener('click', logout);
  app.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => { abaAtual = btn.dataset.tab; renderTabs(); });
  });
  renderTabs();
}

function renderTabs() {
  app.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === abaAtual);
  });
  if (abaAtual === 'eventos') renderEventos();
  else if (abaAtual === 'documentos') renderDocumentos();
  else if (abaAtual === 'galeria') renderGaleria();
  else if (abaAtual === 'mensajes') renderMensajes();
}

/* ══════════════ EVENTOS ══════════════ */
const LIGAS_OPCOES = ['General', 'LAPA', 'Pediatria', 'LAMF', 'LASM', 'LAEM', 'Exámenes'];

async function renderEventos(editando = null) {
  const main = document.getElementById('admin-main');
  main.innerHTML = `<h2>Eventos del calendario</h2><div class="admin-card" id="ev-form-card"></div><div class="admin-card"><table class="admin-table" id="ev-table"><thead><tr><th>Fecha</th><th>Título</th><th>Liga</th><th>Hora</th><th></th></tr></thead><tbody><tr><td colspan="5">Cargando…</td></tr></tbody></table></div>`;

  document.getElementById('ev-form-card').innerHTML = `
    <div class="admin-form">
      <div><label>Fecha</label><input type="date" id="ev-data" value="${editando?.data || ''}"/></div>
      <div><label>Hora (texto libre, ej: 08:00 o —)</label><input type="text" id="ev-hora" value="${esc(editando?.hora ?? '—')}"/></div>
      <div><label>Liga</label><select id="ev-liga">${LIGAS_OPCOES.map((l) => `<option ${editando?.liga === l ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div><label>Título</label><input type="text" id="ev-titulo" value="${esc(editando?.titulo || '')}"/></div>
      <div class="full"><label>Descripción</label><textarea id="ev-descricao">${esc(editando?.descricao || '')}</textarea></div>
    </div>
    <button class="btn-primary" id="ev-salvar">${editando ? 'Guardar cambios' : 'Crear evento'}</button>
    ${editando ? '<button class="btn-secondary" id="ev-cancelar" style="margin-left:10px">Cancelar</button>' : ''}`;

  document.getElementById('ev-salvar').addEventListener('click', async () => {
    const patch = {
      data: document.getElementById('ev-data').value,
      hora: document.getElementById('ev-hora').value || '—',
      liga: document.getElementById('ev-liga').value,
      titulo: document.getElementById('ev-titulo').value.trim(),
      descricao: document.getElementById('ev-descricao').value.trim(),
    };
    if (!patch.data || !patch.titulo) { toast('Fecha y título son obligatorios.', 'error'); return; }
    try {
      if (editando) await Eventos.atualizar(editando.id, patch);
      else await Eventos.criar(patch);
      toast('Evento guardado.', 'success');
      renderEventos();
    } catch (err) { toast('Error al guardar: ' + err.message, 'error'); }
  });
  document.getElementById('ev-cancelar')?.addEventListener('click', () => renderEventos());

  try {
    const rows = await Eventos.listar();
    const tbody = document.querySelector('#ev-table tbody');
    tbody.innerHTML = rows.length ? rows.map((ev) => `
      <tr>
        <td>${ev.data}</td>
        <td>${esc(ev.titulo)}</td>
        <td>${esc(ev.liga)}</td>
        <td>${esc(ev.hora)}</td>
        <td class="admin-actions">
          <button data-edit="${ev.id}">Editar</button>
          <button class="danger" data-del="${ev.id}">Eliminar</button>
        </td>
      </tr>`).join('') : '<tr><td colspan="5">Ningún evento todavía.</td></tr>';

    tbody.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => {
      const ev = rows.find((r) => r.id === b.dataset.edit);
      renderEventos(ev);
    }));
    tbody.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('¿Eliminar este evento?')) return;
      try { await Eventos.remover(b.dataset.del); toast('Evento eliminado.', 'success'); renderEventos(); }
      catch (err) { toast('Error al eliminar: ' + err.message, 'error'); }
    }));
  } catch (err) {
    document.querySelector('#ev-table tbody').innerHTML = `<tr><td colspan="5">Error al cargar: ${esc(err.message)}</td></tr>`;
  }
}

/* ══════════════ DOCUMENTOS ══════════════ */
const DOC_CATEGORIAS = ['documento', 'modelo', 'cronograma', 'identidade', 'edital'];

async function renderDocumentos() {
  const main = document.getElementById('admin-main');
  main.innerHTML = `<h2>Documentos</h2><div class="admin-card" id="doc-form-card"></div><div class="admin-card"><table class="admin-table" id="doc-table"><thead><tr><th>Título</th><th>Categoría</th><th>Fecha</th><th></th></tr></thead><tbody><tr><td colspan="4">Cargando…</td></tr></tbody></table></div>`;

  document.getElementById('doc-form-card').innerHTML = `
    <div class="admin-form">
      <div><label>Título</label><input type="text" id="doc-titulo"/></div>
      <div><label>Subtítulo</label><input type="text" id="doc-subtitulo"/></div>
      <div><label>Categoría</label><select id="doc-categoria">${DOC_CATEGORIAS.map((c) => `<option>${c}</option>`).join('')}</select></div>
      <div><label>Fecha de publicación</label><input type="date" id="doc-data" value="${new Date().toISOString().slice(0, 10)}"/></div>
      <div class="full"><label>Archivo (PDF u otro)</label><input type="file" id="doc-arquivo"/></div>
    </div>
    <button class="btn-primary" id="doc-salvar">Subir documento</button>`;

  document.getElementById('doc-salvar').addEventListener('click', async () => {
    const titulo = document.getElementById('doc-titulo').value.trim();
    const arquivo = document.getElementById('doc-arquivo').files[0];
    if (!titulo) { toast('El título es obligatorio.', 'error'); return; }
    const btn = document.getElementById('doc-salvar');
    btn.disabled = true;
    try {
      let file_path = null, tamanho_kb = null, tipo_arquivo = 'PDF';
      if (arquivo) {
        file_path = await Documentos.upload(arquivo);
        tamanho_kb = Math.round(arquivo.size / 1024);
        tipo_arquivo = (arquivo.name.split('.').pop() || 'PDF').toUpperCase();
      }
      await Documentos.criar({
        titulo,
        subtitulo: document.getElementById('doc-subtitulo').value.trim(),
        categoria: document.getElementById('doc-categoria').value,
        data_publicacao: document.getElementById('doc-data').value,
        file_path, tamanho_kb, tipo_arquivo,
      });
      toast('Documento publicado.', 'success');
      renderDocumentos();
    } catch (err) { toast('Error: ' + err.message, 'error'); btn.disabled = false; }
  });

  try {
    const rows = await Documentos.listar();
    const tbody = document.querySelector('#doc-table tbody');
    tbody.innerHTML = rows.length ? rows.map((d) => `
      <tr>
        <td>${esc(d.titulo)}</td>
        <td>${esc(d.categoria)}</td>
        <td>${d.data_publicacao}</td>
        <td class="admin-actions"><button class="danger" data-del="${d.id}">Eliminar</button></td>
      </tr>`).join('') : '<tr><td colspan="4">Ningún documento todavía.</td></tr>';

    tbody.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('¿Eliminar este documento?')) return;
      const d = rows.find((r) => r.id === b.dataset.del);
      try { await Documentos.remover(d.id, d.file_path); toast('Eliminado.', 'success'); renderDocumentos(); }
      catch (err) { toast('Error al eliminar: ' + err.message, 'error'); }
    }));
  } catch (err) {
    document.querySelector('#doc-table tbody').innerHTML = `<tr><td colspan="4">Error al cargar: ${esc(err.message)}</td></tr>`;
  }
}

/* ══════════════ GALERIA ══════════════ */
const GAL_CATEGORIAS = ['eventos', 'workshops', 'congressos'];

async function renderGaleria() {
  const main = document.getElementById('admin-main');
  main.innerHTML = `<h2>Galería de fotos</h2><div class="admin-card" id="gal-form-card"></div><div class="admin-card"><table class="admin-table" id="gal-table"><thead><tr><th>Foto</th><th>Título</th><th>Categoría</th><th>Destaque</th><th></th></tr></thead><tbody><tr><td colspan="5">Cargando…</td></tr></tbody></table></div>`;

  document.getElementById('gal-form-card').innerHTML = `
    <div class="admin-form">
      <div><label>Título</label><input type="text" id="gal-titulo"/></div>
      <div><label>Categoría</label><select id="gal-categoria">${GAL_CATEGORIAS.map((c) => `<option>${c}</option>`).join('')}</select></div>
      <div><label><input type="checkbox" id="gal-destaque"/> Destacar (foto grande)</label></div>
      <div class="full"><label>Foto</label><input type="file" id="gal-arquivo" accept="image/*"/></div>
    </div>
    <button class="btn-primary" id="gal-salvar">Subir foto</button>`;

  document.getElementById('gal-salvar').addEventListener('click', async () => {
    const titulo = document.getElementById('gal-titulo').value.trim();
    const arquivo = document.getElementById('gal-arquivo').files[0];
    if (!titulo || !arquivo) { toast('Título y foto son obligatorios.', 'error'); return; }
    const btn = document.getElementById('gal-salvar');
    btn.disabled = true;
    try {
      const image_path = await Galeria.upload(arquivo);
      await Galeria.criar({
        titulo,
        categoria: document.getElementById('gal-categoria').value,
        destaque: document.getElementById('gal-destaque').checked,
        image_path,
      });
      toast('Foto publicada.', 'success');
      renderGaleria();
    } catch (err) { toast('Error: ' + err.message, 'error'); btn.disabled = false; }
  });

  try {
    const rows = await Galeria.listar();
    const tbody = document.querySelector('#gal-table tbody');
    tbody.innerHTML = rows.length ? rows.map((g) => `
      <tr>
        <td>${g.image_path ? `<img src="${esc(Galeria.urlPublica(g.image_path))}" style="width:48px;height:48px;object-fit:cover;border-radius:8px"/>` : '—'}</td>
        <td>${esc(g.titulo)}</td>
        <td>${esc(g.categoria)}</td>
        <td>${g.destaque ? 'Sí' : 'No'}</td>
        <td class="admin-actions"><button class="danger" data-del="${g.id}">Eliminar</button></td>
      </tr>`).join('') : '<tr><td colspan="5">Ninguna foto todavía.</td></tr>';

    tbody.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('¿Eliminar esta foto?')) return;
      const g = rows.find((r) => r.id === b.dataset.del);
      try { await Galeria.remover(g.id, g.image_path); toast('Eliminada.', 'success'); renderGaleria(); }
      catch (err) { toast('Error al eliminar: ' + err.message, 'error'); }
    }));
  } catch (err) {
    document.querySelector('#gal-table tbody').innerHTML = `<tr><td colspan="5">Error al cargar: ${esc(err.message)}</td></tr>`;
  }
}

/* ══════════════ MENSAJES DE CONTACTO ══════════════ */
async function renderMensajes() {
  const main = document.getElementById('admin-main');
  main.innerHTML = `<h2>Mensajes de contacto</h2><div class="admin-card"><table class="admin-table" id="msg-table"><thead><tr><th></th><th>Nombre</th><th>Correo</th><th>Asunto</th><th>Mensaje</th><th>Fecha</th><th></th></tr></thead><tbody><tr><td colspan="7">Cargando…</td></tr></tbody></table></div>`;

  try {
    const rows = await MensagensContato.listar();
    const tbody = document.querySelector('#msg-table tbody');
    tbody.innerHTML = rows.length ? rows.map((m) => `
      <tr>
        <td>${m.lida ? '' : '<span class="badge-unread"></span>'}</td>
        <td>${esc(m.nome)}</td>
        <td>${esc(m.email)}</td>
        <td>${esc(m.assunto || '—')}</td>
        <td style="max-width:280px">${esc(m.mensagem)}</td>
        <td>${new Date(m.created_at).toLocaleDateString('es-PY')}</td>
        <td class="admin-actions">
          <button data-lida="${m.id}" data-valor="${!m.lida}">${m.lida ? 'Marcar no leído' : 'Marcar leído'}</button>
          <button class="danger" data-del="${m.id}">Eliminar</button>
        </td>
      </tr>`).join('') : '<tr><td colspan="7">Ningún mensaje todavía.</td></tr>';

    tbody.querySelectorAll('[data-lida]').forEach((b) => b.addEventListener('click', async () => {
      try { await MensagensContato.marcarLida(b.dataset.lida, b.dataset.valor === 'true'); renderMensajes(); }
      catch (err) { toast('Error: ' + err.message, 'error'); }
    }));
    tbody.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('¿Eliminar este mensaje?')) return;
      try { await MensagensContato.remover(b.dataset.del); toast('Eliminado.', 'success'); renderMensajes(); }
      catch (err) { toast('Error al eliminar: ' + err.message, 'error'); }
    }));
  } catch (err) {
    document.querySelector('#msg-table tbody').innerHTML = `<tr><td colspan="7">Error al cargar: ${esc(err.message)}</td></tr>`;
  }
}

/* ── BOOT ── */
(async function boot() {
  await initAuth();
  onAuthChange(renderShell);
})();
