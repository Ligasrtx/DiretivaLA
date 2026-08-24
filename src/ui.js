// Helpers de UI compartilhados entre o site público e o admin.

/** Escapa texto vindo do banco antes de injetar via innerHTML — previne XSS armazenado. */
export function esc(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

let toastTimer = null;

export function toast(msg, tipo = 'info') {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.className = `toast toast-${tipo} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3500);
}

/** Desabilita o botão durante uma ação async e restaura o texto original ao final. */
export function onClickOnce(btn, fn) {
  btn.addEventListener('click', async (ev) => {
    if (btn.disabled) return;
    const original = btn.innerHTML;
    btn.disabled = true;
    try {
      await fn(ev);
    } finally {
      btn.disabled = false;
      btn.innerHTML = original;
    }
  });
}
