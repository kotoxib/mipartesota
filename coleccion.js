/* ============================================================
   DE MI PARTE — coleccion.js
   Pinta dinámicamente el catálogo de colecciones en coleccion1.html.
   Cada tarjeta enlaza a coleccion2.html?coleccion=<id>, que
   muestra el detalle (invitaciones) de esa colección.
   ============================================================ */

import { getColecciones } from './firebase-config.js';
import { escapeHtml } from './coleccion-shared.js';

const grid = document.getElementById('coleccionesGrid');
const gridStatus = document.getElementById('coleccionesStatus');

/* Reengancha el fade-in-on-scroll para tarjetas creadas después
   de que el observer original de coleccion1.html ya corrió. */
const fadeObserver = new IntersectionObserver(
  (entries) => entries.forEach((entry) => {
    if (entry.isIntersecting) { entry.target.classList.add('visible'); fadeObserver.unobserve(entry.target); }
  }),
  { threshold: 0.1 }
);

/* Filas alternadas (imagen izquierda / derecha), igual al diseño
   original: .col-item ya existente en coleccion.css. */
function renderColecciones(colecciones) {
  grid.innerHTML = colecciones.map((c, i) => `
    <article class="col-item ${i % 2 === 0 ? 'col-item--left' : 'col-item--right'} fade-in">
      <div class="col-item__image">
        <img src="${escapeHtml(c.portada_url)}" alt="${escapeHtml(c.nombre)}" loading="lazy">
      </div>
      <div class="col-item__info">
        <h2 class="col-item__title">${escapeHtml(c.nombre)}</h2>
        <p class="col-item__desc">${escapeHtml(c.descripcion)}</p>
        <div class="col-item__cta">
          <a href="coleccion2.html?coleccion=${encodeURIComponent(c.id)}" class="btn btn--dark">Ver más</a>
        </div>
      </div>
    </article>
  `).join('');

  grid.querySelectorAll('.fade-in').forEach((el) => fadeObserver.observe(el));
}

async function cargarColecciones() {
  try {
    const colecciones = await getColecciones();
    if (!colecciones.length) {
      gridStatus.textContent = 'Todavía no hay colecciones publicadas.';
      return;
    }
    gridStatus.hidden = true;
    renderColecciones(colecciones);
  } catch (error) {
    console.error('Error al cargar colecciones:', error);
    gridStatus.textContent = 'No se pudieron cargar las colecciones. Intenta de nuevo más tarde.';
    gridStatus.classList.add('col-list__status--error');
  }
}

cargarColecciones();
