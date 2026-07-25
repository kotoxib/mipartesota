/* ============================================================
   DE MI PARTE — coleccion-detalle.js
   coleccion2.html: lee ?coleccion=<id> de la URL y pinta el
   nombre de esa colección más el grid de sus invitaciones
   (imagen + título + Ver Demo).
   ============================================================ */

import { getColeccionPorId, getInvitacionesPorColeccion } from './firebase-config.js';
import { escapeHtml } from './coleccion-shared.js';

const nombreEl = document.getElementById('coleccionNombre');
const statusEl = document.getElementById('invitacionesStatus');
const listEl = document.getElementById('invitacionesList');

const coleccionId = new URLSearchParams(window.location.search).get('coleccion');

/* Reengancha el fade-in-on-scroll para tarjetas creadas después
   de que el observer inline de coleccion2.html ya corrió. */
const fadeObserver = new IntersectionObserver(
  (entries) => entries.forEach((entry) => {
    if (entry.isIntersecting) { entry.target.classList.add('visible'); fadeObserver.unobserve(entry.target); }
  }),
  { threshold: 0.08 }
);

function renderInvitaciones(invitaciones) {
  listEl.innerHTML = invitaciones.map((inv) => {
    const detalleHref = `coleccion3.html?invitacion=${encodeURIComponent(inv.id)}&coleccion=${encodeURIComponent(coleccionId)}`;
    return `
    <article class="invitacion-card fade-in">
      <a href="${detalleHref}" class="invitacion-card__image">
        <img src="${escapeHtml((inv.fotos || [])[0])}" alt="${escapeHtml(inv.titulo)}" loading="lazy">
      </a>
      <h2 class="invitacion-card__name">${escapeHtml(inv.titulo)}</h2>
      <a href="${detalleHref}" class="invitacion-card__cta btn btn--dark">Ver Detalle</a>
      ${inv.demoUrl ? `<a href="${escapeHtml(inv.demoUrl)}" target="_blank" rel="noopener" class="invitacion-card__demo-link">Ver demo animada ↗</a>` : ''}
    </article>
  `;
  }).join('');

  listEl.querySelectorAll('.fade-in').forEach((el) => fadeObserver.observe(el));
}

async function init() {
  if (!coleccionId) {
    nombreEl.textContent = 'Colección no encontrada';
    statusEl.textContent = 'No se especificó ninguna colección. Vuelve al catálogo e intenta de nuevo.';
    statusEl.classList.add('col-list__status--error');
    return;
  }

  try {
    const [coleccion, invitaciones] = await Promise.all([
      getColeccionPorId(coleccionId),
      getInvitacionesPorColeccion(coleccionId),
    ]);

    if (!coleccion) {
      nombreEl.textContent = 'Colección no encontrada';
      statusEl.textContent = 'Esta colección ya no existe o el enlace es inválido.';
      statusEl.classList.add('col-list__status--error');
      return;
    }

    nombreEl.textContent = coleccion.nombre ?? '';
    document.title = `${coleccion.nombre ?? 'Colección'} — Colección — De Mi Parte`;

    if (!invitaciones.length) {
      statusEl.textContent = 'Esta colección todavía no tiene invitaciones cargadas.';
      return;
    }

    statusEl.hidden = true;
    renderInvitaciones(invitaciones);
  } catch (error) {
    console.error('Error al cargar la colección:', error);
    statusEl.textContent = 'No se pudo cargar la colección. Intenta de nuevo más tarde.';
    statusEl.classList.add('col-list__status--error');
  }
}

init();
