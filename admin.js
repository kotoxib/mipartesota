/* ============================================================
   DE MI PARTE — admin.js
   Panel de administración: auth + CRUD de colecciones e
   invitaciones sobre firebase-config.js.
   ============================================================ */

import {
  auth, loginConGoogle, obtenerResultadoRedirectGoogle, logoutAdmin,
  getColecciones, addColeccion, updateColeccion, deleteColeccion,
  getInvitacionesPorColeccion, addInvitacion, updateInvitacion, deleteInvitacion,
  subirFoto, deleteFoto,
  getPreciosPersonalizacion, updatePreciosPersonalizacion,
} from './firebase-config.js';
import { onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/12.15.0/firebase-auth.js';

/* Cuentas de Google autorizadas a administrar (deben coincidir con las
   reglas de seguridad de Firestore/Storage). */
const ADMINS_PERMITIDOS = ['kotochib@gmail.com', 'nmarin.fotografia@gmail.com'];

/* ── DOM refs ────────────────────────────────────────────── */
const loginScreen = document.getElementById('loginScreen');
const loginError = document.getElementById('loginError');
const googleLoginBtn = document.getElementById('googleLoginBtn');
const panel = document.getElementById('panel');
const userEmailEl = document.getElementById('userEmail');
const userPhotoEl = document.getElementById('userPhoto');
const logoutBtn = document.getElementById('logoutBtn');

const coleccionesBody = document.getElementById('coleccionesBody');
const coleccionesStatus = document.getElementById('coleccionesStatus');
const nuevaColeccionBtn = document.getElementById('nuevaColeccionBtn');

const coleccionSelect = document.getElementById('coleccionSelect');
const invitacionesBody = document.getElementById('invitacionesBody');
const invitacionesStatus = document.getElementById('invitacionesStatus');
const nuevaInvitacionBtn = document.getElementById('nuevaInvitacionBtn');

const modal = document.getElementById('modal');
const modalContent = document.getElementById('modalContent');
const toastContainer = document.getElementById('toastContainer');

const preciosForm = document.getElementById('preciosForm');
const preciosError = document.getElementById('preciosError');
const preciosSubmit = document.getElementById('preciosSubmit');

let colecciones = [];
let invitacionesActuales = [];
let coleccionSeleccionadaId = '';
let fotosExistentes = [];
let fotosNuevas = [];

/* ── Utilidades ──────────────────────────────────────────── */
function escapeHtml(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}
function formatPrecio(precio) {
  const n = Number(precio) || 0;
  return `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
function toast(mensaje, tipo = 'success') {
  const el = document.createElement('div');
  el.className = `toast toast--${tipo}`;
  el.textContent = mensaje;
  toastContainer.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}
function mostrarErrorForm(el, mensaje) {
  el.textContent = mensaje;
  el.hidden = false;
}
function esUrlWebValida(valor) {
  try {
    const url = new URL(valor);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}
function extraerPathStorage(url) {
  try {
    const m = decodeURIComponent(url).match(/\/o\/(.+?)\?/);
    return m ? m[1] : null;
  } catch { return null; }
}
async function borrarFotoSilenciosa(url) {
  const path = extraerPathStorage(url);
  if (!path) return;
  try { await deleteFoto(path); } catch (err) { console.warn('No se pudo borrar del Storage:', err); }
}

function abrirModal(html) {
  modalContent.innerHTML = html;
  modal.hidden = false;
}
function cerrarModal() {
  modal.hidden = true;
  modalContent.innerHTML = '';
}
modal.querySelectorAll('[data-modal-close]').forEach((el) => el.addEventListener('click', cerrarModal));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal.hidden) cerrarModal(); });

/* ── Autenticación (Google Sign-In, con redirect) ────────── */
googleLoginBtn.addEventListener('click', async () => {
  loginError.hidden = true;
  googleLoginBtn.disabled = true;
  try {
    await loginConGoogle(); // navega a Google y vuelve a esta misma página
  } catch (err) {
    console.error('Error al iniciar signInWithRedirect:', err);
    loginError.textContent = `No se pudo iniciar sesión: ${err.code || err.message}`;
    loginError.hidden = false;
    googleLoginBtn.disabled = false;
  }
});

/* Al volver de Google, revisa si el redirect trajo un error específico
   (ej. cuenta ya existe con otro proveedor). Los errores de "no autorizado"
   los maneja onAuthStateChanged más abajo. */
obtenerResultadoRedirectGoogle().catch((err) => {
  console.error('Error en el resultado del redirect:', err);
  loginError.textContent = `No se pudo iniciar sesión: ${err.code || err.message}`;
  loginError.hidden = false;
});

logoutBtn.addEventListener('click', () => logoutAdmin());

onAuthStateChanged(auth, (user) => {
  const emailNormalizado = user?.email?.trim().toLowerCase();
  console.log('onAuthStateChanged →', user ? emailNormalizado : 'sin sesión');
  if (user && ADMINS_PERMITIDOS.includes(emailNormalizado)) {
    loginScreen.hidden = true;
    panel.hidden = false;
    userEmailEl.textContent = user.email;
    if (user.photoURL) {
      userPhotoEl.src = user.photoURL;
      userPhotoEl.hidden = false;
    }
    cargarColecciones();
    cargarPreciosPersonalizacion();
  } else if (user) {
    // Cuenta de Google válida pero no autorizada para este panel.
    loginError.textContent = `La cuenta ${user.email} no tiene permiso para administrar este panel.`;
    loginError.hidden = false;
    logoutAdmin();
  } else {
    panel.hidden = true;
    loginScreen.hidden = false;
    userPhotoEl.hidden = true;
  }
});

/* ── Colecciones ─────────────────────────────────────────── */
async function cargarColecciones() {
  coleccionesStatus.hidden = false;
  coleccionesStatus.textContent = 'Cargando…';
  coleccionesStatus.classList.remove('panel__status--error');
  try {
    colecciones = await getColecciones();
    pintarColecciones();
    pintarSelectColecciones();
    coleccionesStatus.hidden = colecciones.length > 0;
    if (!colecciones.length) coleccionesStatus.textContent = 'Todavía no hay colecciones. Crea la primera.';
  } catch (err) {
    console.error(err);
    coleccionesStatus.hidden = false;
    coleccionesStatus.textContent = 'Error al cargar las colecciones.';
    coleccionesStatus.classList.add('panel__status--error');
  }
}

function pintarColecciones() {
  coleccionesBody.innerHTML = colecciones.map((c) => `
    <tr>
      <td><img class="admin-table__thumb" src="${escapeHtml(c.portada_url)}" alt=""></td>
      <td>${escapeHtml(c.nombre)}</td>
      <td class="admin-table__desc">${escapeHtml(c.descripcion)}</td>
      <td class="admin-table__actions">
        <button type="button" data-editar-coleccion="${c.id}">Editar</button>
        <button type="button" class="is-danger" data-eliminar-coleccion="${c.id}">Eliminar</button>
      </td>
    </tr>
  `).join('');
}

function pintarSelectColecciones() {
  const actual = coleccionSelect.value;
  coleccionSelect.innerHTML = '<option value="">Elige una colección…</option>'
    + colecciones.map((c) => `<option value="${c.id}">${escapeHtml(c.nombre)}</option>`).join('');
  if (colecciones.some((c) => c.id === actual)) coleccionSelect.value = actual;
}

function formularioColeccion(coleccion = null) {
  const esEdicion = !!coleccion;
  abrirModal(`
    <h3>${esEdicion ? 'Editar colección' : 'Nueva colección'}</h3>
    <form id="coleccionForm" novalidate>
      <div class="form__field">
        <label for="cNombre">Nombre</label>
        <input type="text" id="cNombre" required value="${esEdicion ? escapeHtml(coleccion.nombre) : ''}">
      </div>
      <div class="form__field">
        <label for="cDescripcion">Descripción</label>
        <textarea id="cDescripcion">${esEdicion ? escapeHtml(coleccion.descripcion) : ''}</textarea>
      </div>
      <div class="form__field">
        <label for="cOrden">Orden</label>
        <input type="number" id="cOrden" min="0" step="1" value="${esEdicion ? (coleccion.orden ?? 0) : colecciones.length}">
      </div>
      <div class="form__field">
        <label for="cPortada">Foto de portada${esEdicion ? ' (opcional, reemplaza la actual)' : ''}</label>
        <input type="file" id="cPortada" accept="image/*" ${esEdicion ? '' : 'required'}>
      </div>
      <div class="fotos-preview" id="cPortadaPreview">
        ${esEdicion && coleccion.portada_url ? `<div class="foto-thumb"><img src="${escapeHtml(coleccion.portada_url)}" alt=""></div>` : ''}
      </div>
      <p class="form__error" id="cError" hidden></p>
      <div class="form__actions">
        <button type="button" class="btn btn--dark" data-modal-close>Cancelar</button>
        <button type="submit" class="btn btn--dark" id="cSubmit">${esEdicion ? 'Guardar cambios' : 'Crear colección'}</button>
      </div>
    </form>
  `);

  document.getElementById('cPortada').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    document.getElementById('cPortadaPreview').innerHTML =
      `<div class="foto-thumb"><img src="${URL.createObjectURL(file)}" alt=""></div>`;
  });

  document.getElementById('coleccionForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const cError = document.getElementById('cError');
    cError.hidden = true;

    const nombre = document.getElementById('cNombre').value.trim();
    const descripcion = document.getElementById('cDescripcion').value.trim();
    const orden = Number(document.getElementById('cOrden').value) || 0;
    const archivo = document.getElementById('cPortada').files[0];

    if (!nombre) return mostrarErrorForm(cError, 'El nombre es obligatorio.');
    if (!esEdicion && !archivo) return mostrarErrorForm(cError, 'Sube una foto de portada.');
    const duplicado = colecciones.some((c) =>
      c.nombre.trim().toLowerCase() === nombre.toLowerCase() && c.id !== coleccion?.id
    );
    if (duplicado) return mostrarErrorForm(cError, 'Ya existe una colección con ese nombre.');

    const submitBtn = document.getElementById('cSubmit');
    submitBtn.disabled = true;
    submitBtn.textContent = archivo ? 'Subiendo foto…' : 'Guardando…';

    try {
      let portada_url = esEdicion ? coleccion.portada_url : '';
      if (archivo) {
        const subida = await subirFoto(archivo, `colecciones/${Date.now()}_${archivo.name}`);
        portada_url = subida.url;
      }
      if (esEdicion) {
        await updateColeccion(coleccion.id, { nombre, descripcion, orden, portada_url });
        toast('Colección actualizada con éxito.');
      } else {
        await addColeccion({ nombre, descripcion, orden, portada_url });
        toast('Colección creada con éxito.');
      }
      cerrarModal();
      await cargarColecciones();
    } catch (err) {
      console.error(err);
      mostrarErrorForm(cError, 'Error al guardar. Intenta de nuevo.');
      submitBtn.disabled = false;
      submitBtn.textContent = esEdicion ? 'Guardar cambios' : 'Crear colección';
    }
  });
}

nuevaColeccionBtn.addEventListener('click', () => formularioColeccion());

coleccionesBody.addEventListener('click', async (e) => {
  const editarId = e.target.closest('[data-editar-coleccion]')?.dataset.editarColeccion;
  const eliminarId = e.target.closest('[data-eliminar-coleccion]')?.dataset.eliminarColeccion;

  if (editarId) {
    const c = colecciones.find((x) => x.id === editarId);
    if (c) formularioColeccion(c);
  }
  if (eliminarId) {
    const c = colecciones.find((x) => x.id === eliminarId);
    if (!c || !confirm(`¿Eliminar la colección "${c.nombre}"? Esta acción no se puede deshacer.`)) return;
    try {
      await deleteColeccion(eliminarId);
      if (c.portada_url) borrarFotoSilenciosa(c.portada_url);
      toast('Colección eliminada.');
      if (coleccionSeleccionadaId === eliminarId) {
        coleccionSeleccionadaId = '';
        invitacionesActuales = [];
        invitacionesBody.innerHTML = '';
        invitacionesStatus.hidden = false;
        invitacionesStatus.textContent = 'Elige una colección para ver sus invitaciones.';
        nuevaInvitacionBtn.disabled = true;
      }
      await cargarColecciones();
    } catch (err) {
      console.error(err);
      toast('No se pudo eliminar la colección.', 'error');
    }
  }
});

/* ── Invitaciones ────────────────────────────────────────── */
coleccionSelect.addEventListener('change', () => {
  coleccionSeleccionadaId = coleccionSelect.value;
  nuevaInvitacionBtn.disabled = !coleccionSeleccionadaId;
  if (coleccionSeleccionadaId) {
    cargarInvitaciones();
  } else {
    invitacionesActuales = [];
    invitacionesBody.innerHTML = '';
    invitacionesStatus.hidden = false;
    invitacionesStatus.textContent = 'Elige una colección para ver sus invitaciones.';
  }
});

async function cargarInvitaciones() {
  invitacionesStatus.hidden = false;
  invitacionesStatus.textContent = 'Cargando…';
  invitacionesStatus.classList.remove('panel__status--error');
  try {
    invitacionesActuales = await getInvitacionesPorColeccion(coleccionSeleccionadaId);
    pintarInvitaciones();
    invitacionesStatus.hidden = invitacionesActuales.length > 0;
    if (!invitacionesActuales.length) invitacionesStatus.textContent = 'Esta colección todavía no tiene invitaciones.';
  } catch (err) {
    console.error(err);
    invitacionesStatus.hidden = false;
    invitacionesStatus.textContent = 'Error al cargar las invitaciones.';
    invitacionesStatus.classList.add('panel__status--error');
  }
}

function pintarInvitaciones() {
  invitacionesBody.innerHTML = invitacionesActuales.map((inv) => `
    <tr>
      <td>
        <div class="admin-table__thumbs">
          ${(inv.fotos || []).slice(0, 3).map((url) => `<img class="admin-table__thumb" src="${escapeHtml(url)}" alt="">`).join('')}
        </div>
      </td>
      <td>${escapeHtml(inv.titulo)}</td>
      <td>${formatPrecio(inv.precio)}</td>
      <td><span class="badge-music ${inv.incluyeMusica ? 'is-yes' : 'is-no'}">${inv.incluyeMusica ? 'Sí' : 'No'}</span></td>
      <td class="admin-table__actions">
        <button type="button" data-ver-invitacion="${inv.id}">Ver</button>
        <button type="button" data-editar-invitacion="${inv.id}">Editar</button>
        <button type="button" class="is-danger" data-eliminar-invitacion="${inv.id}">Eliminar</button>
        ${inv.demoUrl ? `<a href="${escapeHtml(inv.demoUrl)}" target="_blank" rel="noopener">Demo ↗</a>` : ''}
      </td>
    </tr>
  `).join('');
}

function renderFotosPreview() {
  const cont = document.getElementById('invFotosPreview');
  if (!cont) return;
  const existentesHtml = fotosExistentes.map((url, i) => `
    <div class="foto-thumb">
      <img src="${escapeHtml(url)}" alt="">
      <button type="button" class="foto-thumb__remove" data-quitar-existente="${i}">&times;</button>
    </div>
  `).join('');
  const nuevasHtml = fotosNuevas.map((file, i) => `
    <div class="foto-thumb">
      <img src="${URL.createObjectURL(file)}" alt="">
      <button type="button" class="foto-thumb__remove" data-quitar-nueva="${i}">&times;</button>
    </div>
  `).join('');
  cont.innerHTML = existentesHtml + nuevasHtml;
}

function formularioInvitacion(invitacion = null) {
  const esEdicion = !!invitacion;
  fotosExistentes = esEdicion ? [...(invitacion.fotos || [])] : [];
  fotosNuevas = [];

  abrirModal(`
    <h3>${esEdicion ? 'Editar invitación' : 'Nueva invitación'}</h3>
    <form id="invitacionForm" novalidate>
      <div class="form__field">
        <label for="iTitulo">Título</label>
        <input type="text" id="iTitulo" required value="${esEdicion ? escapeHtml(invitacion.titulo) : ''}">
      </div>
      <div class="form__field">
        <label for="iDescripcion">Descripción</label>
        <textarea id="iDescripcion">${esEdicion ? escapeHtml(invitacion.descripcion) : ''}</textarea>
      </div>
      <div class="form__field">
        <label for="iPrecio">Precio</label>
        <input type="number" id="iPrecio" min="0" step="0.01" required value="${esEdicion ? invitacion.precio : ''}">
      </div>
      <div class="form__checkbox">
        <input type="checkbox" id="iMusica" ${esEdicion && invitacion.incluyeMusica ? 'checked' : ''}>
        <label for="iMusica">Incluye música</label>
      </div>
      <div class="form__field">
        <label for="iFotos">Fotos (1 a 5)</label>
        <input type="file" id="iFotos" accept="image/*" multiple>
      </div>
      <p class="form__hint">Puedes seleccionar varias veces hasta llegar a 5 fotos en total.</p>
      <div class="fotos-preview" id="invFotosPreview"></div>
      <div class="form__field">
        <label for="iDemoUrl">URL de demo web (opcional)</label>
        <input type="url" id="iDemoUrl" placeholder="https://..." value="${esEdicion ? escapeHtml(invitacion.demoUrl) : ''}">
      </div>
      <p class="form__hint">Alternativa a las fotos: para invitaciones con movimiento, música o animaciones, pega aquí el link a esa mini-web de demo.</p>
      <p class="form__error" id="iError" hidden></p>
      <div class="form__actions">
        <button type="button" class="btn btn--dark" data-modal-close>Cancelar</button>
        <button type="submit" class="btn btn--dark" id="iSubmit">${esEdicion ? 'Guardar cambios' : 'Crear invitación'}</button>
      </div>
    </form>
  `);

  renderFotosPreview();

  document.getElementById('iFotos').addEventListener('change', (e) => {
    const iError = document.getElementById('iError');
    const disponibles = Math.max(5 - (fotosExistentes.length + fotosNuevas.length), 0);
    const elegidas = Array.from(e.target.files).slice(0, disponibles);
    if (e.target.files.length > disponibles) {
      mostrarErrorForm(iError, `Máximo 5 fotos en total. Se agregaron ${elegidas.length} de ${e.target.files.length} seleccionadas.`);
    } else {
      iError.hidden = true;
    }
    fotosNuevas.push(...elegidas);
    e.target.value = '';
    renderFotosPreview();
  });

  document.getElementById('invFotosPreview').addEventListener('click', (e) => {
    const quitarExistente = e.target.closest('[data-quitar-existente]');
    const quitarNueva = e.target.closest('[data-quitar-nueva]');
    if (quitarExistente) fotosExistentes.splice(Number(quitarExistente.dataset.quitarExistente), 1);
    if (quitarNueva) fotosNuevas.splice(Number(quitarNueva.dataset.quitarNueva), 1);
    if (quitarExistente || quitarNueva) renderFotosPreview();
  });

  document.getElementById('invitacionForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const iError = document.getElementById('iError');
    iError.hidden = true;

    const titulo = document.getElementById('iTitulo').value.trim();
    const descripcion = document.getElementById('iDescripcion').value.trim();
    const precio = Number(document.getElementById('iPrecio').value);
    const incluyeMusica = document.getElementById('iMusica').checked;
    const demoUrl = document.getElementById('iDemoUrl').value.trim();
    const totalFotos = fotosExistentes.length + fotosNuevas.length;

    if (!titulo) return mostrarErrorForm(iError, 'El título es obligatorio.');
    if (!(precio > 0)) return mostrarErrorForm(iError, 'El precio debe ser un número mayor a 0.');
    if (totalFotos < 1) return mostrarErrorForm(iError, 'Sube al menos 1 foto.');
    if (totalFotos > 5) return mostrarErrorForm(iError, 'Máximo 5 fotos.');
    if (demoUrl && !esUrlWebValida(demoUrl)) {
      return mostrarErrorForm(iError, 'La URL de demo debe ser un link web válido (http:// o https://).');
    }

    const submitBtn = document.getElementById('iSubmit');
    submitBtn.disabled = true;

    try {
      const urlsNuevas = [];
      for (let i = 0; i < fotosNuevas.length; i++) {
        submitBtn.textContent = `Subiendo foto ${i + 1} de ${fotosNuevas.length}…`;
        const subida = await subirFoto(fotosNuevas[i], `invitaciones/${Date.now()}_${fotosNuevas[i].name}`);
        urlsNuevas.push(subida.url);
      }
      const fotos = [...fotosExistentes, ...urlsNuevas];

      submitBtn.textContent = 'Guardando…';
      if (esEdicion) {
        await updateInvitacion(invitacion.id, { titulo, descripcion, precio, incluyeMusica, fotos, demoUrl });
        toast('Invitación actualizada con éxito.');
      } else {
        await addInvitacion({ coleccionId: coleccionSeleccionadaId, titulo, descripcion, precio, incluyeMusica, fotos, demoUrl });
        toast('Invitación creada con éxito.');
      }
      cerrarModal();
      await cargarInvitaciones();
    } catch (err) {
      console.error(err);
      mostrarErrorForm(iError, 'Error al guardar. Intenta de nuevo.');
      submitBtn.disabled = false;
      submitBtn.textContent = esEdicion ? 'Guardar cambios' : 'Crear invitación';
    }
  });
}

function verInvitacion(inv) {
  abrirModal(`
    <h3>${escapeHtml(inv.titulo)}</h3>
    <div class="detalle-fotos">
      ${(inv.fotos || []).map((url) => `<img src="${escapeHtml(url)}" alt="">`).join('')}
    </div>
    <dl class="detalle-lista">
      <div><dt>Descripción:</dt><dd>${escapeHtml(inv.descripcion) || '—'}</dd></div>
      <div><dt>Precio:</dt><dd>${formatPrecio(inv.precio)}</dd></div>
      <div><dt>Incluye música:</dt><dd>${inv.incluyeMusica ? 'Sí' : 'No'}</dd></div>
      <div><dt>Demo web:</dt><dd>${inv.demoUrl ? `<a href="${escapeHtml(inv.demoUrl)}" target="_blank" rel="noopener">${escapeHtml(inv.demoUrl)}</a>` : '—'}</dd></div>
    </dl>
    <div class="form__actions">
      <button type="button" class="btn btn--dark" data-modal-close>Cerrar</button>
    </div>
  `);
}

nuevaInvitacionBtn.addEventListener('click', () => formularioInvitacion());

invitacionesBody.addEventListener('click', async (e) => {
  const verId = e.target.closest('[data-ver-invitacion]')?.dataset.verInvitacion;
  const editarId = e.target.closest('[data-editar-invitacion]')?.dataset.editarInvitacion;
  const eliminarId = e.target.closest('[data-eliminar-invitacion]')?.dataset.eliminarInvitacion;

  if (verId) {
    const inv = invitacionesActuales.find((x) => x.id === verId);
    if (inv) verInvitacion(inv);
  }
  if (editarId) {
    const inv = invitacionesActuales.find((x) => x.id === editarId);
    if (inv) formularioInvitacion(inv);
  }
  if (eliminarId) {
    const inv = invitacionesActuales.find((x) => x.id === eliminarId);
    if (!inv || !confirm(`¿Eliminar la invitación "${inv.titulo}"? Esta acción no se puede deshacer.`)) return;
    try {
      await deleteInvitacion(eliminarId);
      (inv.fotos || []).forEach(borrarFotoSilenciosa);
      toast('Invitación eliminada.');
      await cargarInvitaciones();
    } catch (err) {
      console.error(err);
      toast('No se pudo eliminar la invitación.', 'error');
    }
  }
});

/* ── Precios de personalización (colores/letra/música/ubicación) ── */
async function cargarPreciosPersonalizacion() {
  try {
    const precios = await getPreciosPersonalizacion();
    document.getElementById('precioColor').value = precios.precioColor ?? 0;
    document.getElementById('precioLetra').value = precios.precioLetra ?? 0;
    document.getElementById('precioMusica').value = precios.precioMusica ?? 0;
    document.getElementById('precioUbicacion').value = precios.precioUbicacion ?? 0;
  } catch (err) {
    console.error(err);
    mostrarErrorForm(preciosError, 'No se pudieron cargar los precios de personalización.');
  }
}

preciosForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  preciosError.hidden = true;

  const precioColor = Number(document.getElementById('precioColor').value);
  const precioLetra = Number(document.getElementById('precioLetra').value);
  const precioMusica = Number(document.getElementById('precioMusica').value);
  const precioUbicacion = Number(document.getElementById('precioUbicacion').value);

  if ([precioColor, precioLetra, precioMusica, precioUbicacion].some((p) => !(p >= 0))) {
    return mostrarErrorForm(preciosError, 'Todos los precios deben ser números de 0 o más.');
  }

  preciosSubmit.disabled = true;
  preciosSubmit.textContent = 'Guardando…';
  try {
    await updatePreciosPersonalizacion({ precioColor, precioLetra, precioMusica, precioUbicacion });
    toast('Precios de personalización actualizados.');
  } catch (err) {
    console.error(err);
    mostrarErrorForm(preciosError, 'Error al guardar los precios. Intenta de nuevo.');
  } finally {
    preciosSubmit.disabled = false;
    preciosSubmit.textContent = 'Guardar precios';
  }
});
