/* ============================================================
   DE MI PARTE — coleccion-shared.js
   Helpers y componentes compartidos entre coleccion1.html
   (catálogo de colecciones) y coleccion2.html (detalle de una
   colección con sus invitaciones).
   ============================================================ */

export function escapeHtml(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

export function formatPrecio(precio) {
  const numero = Number(precio) || 0;
  return `S/ ${numero.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/* Tarjeta de una invitación: galería (imagen grande + thumbnails),
   título, descripción, precio y si incluye música. */
export function renderInvitacion(inv) {
  const fotos = Array.isArray(inv.fotos) && inv.fotos.length ? inv.fotos : [];
  const fotoPrincipal = fotos[0] ?? '';

  const thumbs = fotos.map((url, i) => `
    <button type="button" class="invitacion-item__thumb${i === 0 ? ' is-active' : ''}" data-src="${escapeHtml(url)}">
      <img src="${escapeHtml(url)}" alt="Foto ${i + 1} de ${escapeHtml(inv.titulo)}">
    </button>
  `).join('');

  return `
    <article class="invitacion-item">
      <div class="invitacion-item__gallery">
        <div class="invitacion-item__main">
          <img src="${escapeHtml(fotoPrincipal)}" alt="${escapeHtml(inv.titulo)}" class="invitacion-item__main-img">
        </div>
        <div class="invitacion-item__thumbs">${thumbs}</div>
      </div>
      <div class="invitacion-item__info">
        <h3 class="invitacion-item__title">${escapeHtml(inv.titulo)}</h3>
        <p class="invitacion-item__desc">${escapeHtml(inv.descripcion)}</p>
        <div class="invitacion-item__meta">
          <span class="invitacion-item__price">${formatPrecio(inv.precio)}</span>
          <span class="invitacion-item__music ${inv.incluyeMusica ? 'is-yes' : 'is-no'}">
            ${inv.incluyeMusica ? '♪ Incluye música' : 'Sin música'}
          </span>
        </div>
      </div>
    </article>
  `;
}

/* Delegación de eventos: clic en un thumbnail cambia la imagen
   grande de SU propia galería. Un solo listener sirve para
   cualquier cantidad de invitaciones dentro de `contenedor`. */
export function activarGalerias(contenedor) {
  contenedor.addEventListener('click', (event) => {
    const thumb = event.target.closest('.invitacion-item__thumb');
    if (!thumb) return;

    const gallery = thumb.closest('.invitacion-item__gallery');
    gallery.querySelector('.invitacion-item__main-img').src = thumb.dataset.src;
    gallery.querySelectorAll('.invitacion-item__thumb').forEach((t) => t.classList.remove('is-active'));
    thumb.classList.add('is-active');
  });
}
