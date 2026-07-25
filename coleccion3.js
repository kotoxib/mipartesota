/* ============================================================
   DE MI PARTE — coleccion3.js
   Detalle de invitación: galería, comprar por WhatsApp y
   personalización (colores/letra/música/ubicación) con precio
   en vivo, también enviado por WhatsApp.
   ============================================================ */

import { getInvitacionPorId, getColeccionPorId, getPreciosPersonalizacion } from './firebase-config.js';
import { escapeHtml, formatPrecio, activarGalerias } from './coleccion-shared.js';

/* REEMPLAZAR: número de WhatsApp del negocio (código de país + número,
   sin +, espacios ni guiones). Ej: 51987654321 */
const WHATSAPP_NUMBER = '51999999999';

const OPCIONES = [
  { campo: 'precioColor', id: 'color', label: 'Cambiar colores', nota: '¿Qué colores te gustaría?' },
  { campo: 'precioLetra', id: 'letra', label: 'Cambiar tipografía', nota: '¿Qué estilo de letra te gustaría?' },
  { campo: 'precioMusica', id: 'musica', label: 'Agregar música', nota: 'Canción o artista sugerido (opcional)' },
  { campo: 'precioUbicacion', id: 'ubicacion', label: 'Agregar ubicación (Google Maps)', nota: 'Dirección o link de Google Maps' },
];

const statusEl = document.getElementById('detalleStatus');
const bodyEl = document.getElementById('detalleBody');
const personalizarSection = document.getElementById('personalizarSection');
const volverLink = document.getElementById('volverLink');
const coleccionNombreEl = document.getElementById('coleccionNombre');
const tituloEl = document.getElementById('tituloEl');
const descripcionEl = document.getElementById('descripcionEl');
const musicaBadge = document.getElementById('musicaBadge');
const precioBaseEl = document.getElementById('precioBaseEl');
const comprarBtn = document.getElementById('comprarBtn');
const demoLink = document.getElementById('demoLink');
const galeriaPrincipal = document.getElementById('galeriaPrincipal');
const galeriaThumbs = document.getElementById('galeriaThumbs');
const opcionesContainer = document.getElementById('opcionesContainer');
const totalPersonalizadoEl = document.getElementById('totalPersonalizadoEl');
const enviarResumenBtn = document.getElementById('enviarResumenBtn');

const invitacionId = new URLSearchParams(window.location.search).get('invitacion');

function buildWhatsAppUrl(mensaje) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(mensaje)}`;
}

function renderGaleria(fotos, titulo) {
  const primera = fotos[0] ?? '';
  galeriaPrincipal.src = primera;
  galeriaPrincipal.alt = titulo;
  galeriaThumbs.innerHTML = fotos.map((url, i) => `
    <button type="button" class="invitacion-item__thumb${i === 0 ? ' is-active' : ''}" data-src="${escapeHtml(url)}">
      <img src="${escapeHtml(url)}" alt="Foto ${i + 1} de ${escapeHtml(titulo)}">
    </button>
  `).join('');
  activarGalerias(document.querySelector('.invitacion-item__gallery'));
}

function renderOpciones(precios) {
  opcionesContainer.innerHTML = OPCIONES.map((op) => {
    const precio = Number(precios[op.campo]) || 0;
    const precioTexto = precio > 0 ? `+ ${formatPrecio(precio)}` : 'Incluido';
    return `
      <label class="personalizar__opcion">
        <span class="personalizar__opcion-check">
          <input type="checkbox" id="chk-${op.id}" data-campo="${op.campo}" data-precio="${precio}" data-label="${escapeHtml(op.label)}">
          ${escapeHtml(op.label)}
        </span>
        <span class="personalizar__opcion-precio">${precioTexto}</span>
      </label>
      <input type="text" class="personalizar__nota" id="nota-${op.id}" placeholder="${escapeHtml(op.nota)}" hidden>
    `;
  }).join('');
}

function calcularTotal(precioBase, tituloInv) {
  let total = precioBase;
  const seleccionadas = [];

  opcionesContainer.querySelectorAll('input[type="checkbox"]').forEach((chk) => {
    if (!chk.checked) return;
    const precioOpcion = Number(chk.dataset.precio) || 0;
    total += precioOpcion;
    const nota = document.getElementById(`nota-${chk.id.replace('chk-', '')}`).value.trim();
    seleccionadas.push({ label: chk.dataset.label, precio: precioOpcion, nota });
  });

  totalPersonalizadoEl.textContent = formatPrecio(total);

  const lineas = [`Hola, quiero personalizar la invitación "${tituloInv}":`];
  if (seleccionadas.length) {
    seleccionadas.forEach((s) => {
      lineas.push(`• ${s.label}${s.nota ? `: ${s.nota}` : ''} (${formatPrecio(s.precio)})`);
    });
  } else {
    lineas.push('(sin personalizaciones adicionales)');
  }
  lineas.push(`Total: ${formatPrecio(total)}`);
  lineas.push('¿Me ayudan a continuar?');
  enviarResumenBtn.href = buildWhatsAppUrl(lineas.join('\n'));
}

async function init() {
  if (!invitacionId) {
    statusEl.textContent = 'No se especificó ninguna invitación. Vuelve al catálogo e intenta de nuevo.';
    statusEl.classList.add('col-list__status--error');
    return;
  }

  try {
    const [inv, precios] = await Promise.all([
      getInvitacionPorId(invitacionId),
      getPreciosPersonalizacion(),
    ]);

    if (!inv) {
      statusEl.textContent = 'Esta invitación ya no existe o el enlace es inválido.';
      statusEl.classList.add('col-list__status--error');
      return;
    }

    if (inv.coleccionId) {
      volverLink.href = `coleccion2.html?coleccion=${encodeURIComponent(inv.coleccionId)}`;
      getColeccionPorId(inv.coleccionId).then((coleccion) => {
        if (coleccion) coleccionNombreEl.textContent = coleccion.nombre;
      });
    }

    document.title = `${inv.titulo} — De Mi Parte`;
    tituloEl.textContent = inv.titulo ?? '';
    descripcionEl.textContent = inv.descripcion ?? '';
    precioBaseEl.textContent = formatPrecio(inv.precio);

    if (inv.incluyeMusica) {
      musicaBadge.textContent = '♪ Incluye música';
    } else {
      musicaBadge.hidden = true;
    }

    if (inv.demoUrl) {
      demoLink.href = inv.demoUrl;
      demoLink.hidden = false;
    }

    renderGaleria(inv.fotos || [], inv.titulo ?? '');

    comprarBtn.href = buildWhatsAppUrl(
      `Hola, quiero comprar la invitación "${inv.titulo}" (${formatPrecio(inv.precio)}). ¿Me ayudan a continuar?`
    );

    renderOpciones(precios);
    calcularTotal(Number(inv.precio) || 0, inv.titulo ?? '');

    opcionesContainer.addEventListener('change', (e) => {
      if (e.target.type === 'checkbox') {
        const nota = document.getElementById(`nota-${e.target.id.replace('chk-', '')}`);
        nota.hidden = !e.target.checked;
      }
      calcularTotal(Number(inv.precio) || 0, inv.titulo ?? '');
    });
    opcionesContainer.addEventListener('input', (e) => {
      if (e.target.type === 'text') calcularTotal(Number(inv.precio) || 0, inv.titulo ?? '');
    });

    statusEl.hidden = true;
    bodyEl.hidden = false;
    personalizarSection.hidden = false;
  } catch (error) {
    console.error('Error al cargar la invitación:', error);
    statusEl.textContent = 'No se pudo cargar la invitación. Intenta de nuevo más tarde.';
    statusEl.classList.add('col-list__status--error');
  }
}

init();
