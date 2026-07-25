/* ============================================================
   DE MI PARTE — firebase-config.js
   Conexión a Firebase (SDK modular v12, vía CDN gstatic.com) para
   el panel de administración de Colecciones e Invitaciones.

   Este archivo es un ES Module: cárgalo siempre como
     <script type="module" src="firebase-config.js"></script>
   o impórtalo desde otro módulo:
     import { loginAdmin, getColecciones } from './firebase-config.js';
   ============================================================ */

import { initializeApp } from "https://www.gstatic.com/firebasejs/12.15.0/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-auth.js";
import {
  getFirestore,
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-firestore.js";
import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject,
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-storage.js";

const firebaseConfig = {
  apiKey: "AIzaSyDr_tvZN0x9y1CWAXreLIgbXvthnkkDDhU",
  authDomain: "demiparte-wedding-design.firebaseapp.com",
  projectId: "demiparte-wedding-design",
  storageBucket: "demiparte-wedding-design.firebasestorage.app",
  messagingSenderId: "661046116145",
  appId: "1:661046116145:web:4d29d2684cc3afc1c7fa10",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

/* ════════════════════════════════════════════════════════════
   AUTENTICACIÓN
   ════════════════════════════════════════════════════════════ */

export async function loginAdmin(email, password) {
  const { user } = await signInWithEmailAndPassword(auth, email, password);
  return user;
}

export async function loginConGoogle() {
  // Redirect en vez de popup: evita fallos silenciosos por cookies de
  // terceros bloqueadas o bloqueadores de ventanas emergentes.
  await signInWithRedirect(auth, new GoogleAuthProvider());
}

export async function obtenerResultadoRedirectGoogle() {
  return getRedirectResult(auth);
}

export async function logoutAdmin() {
  await signOut(auth);
}

export function getCurrentUser() {
  return new Promise((resolve, reject) => {
    const unsubscribe = onAuthStateChanged(
      auth,
      (user) => { unsubscribe(); resolve(user); },
      (error) => { unsubscribe(); reject(error); }
    );
  });
}

/* ════════════════════════════════════════════════════════════
   FIRESTORE — Colecciones
   Documento: { nombre, descripcion, portada_url,
                fecha_creacion, orden }
   ════════════════════════════════════════════════════════════ */

const coleccionesRef = collection(db, "colecciones");

export async function getColecciones() {
  const snapshot = await getDocs(query(coleccionesRef, orderBy("orden", "asc")));
  return snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
}

export async function getColeccionPorId(id) {
  const docSnap = await getDoc(doc(db, "colecciones", id));
  return docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } : null;
}

export async function addColeccion(datos) {
  const docRef = await addDoc(coleccionesRef, {
    nombre: datos.nombre ?? "",
    descripcion: datos.descripcion ?? "",
    portada_url: datos.portada_url ?? "",
    orden: datos.orden ?? 0,
    fecha_creacion: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateColeccion(id, datos) {
  await updateDoc(doc(db, "colecciones", id), datos);
}

export async function deleteColeccion(id) {
  await deleteDoc(doc(db, "colecciones", id));
}

/* ════════════════════════════════════════════════════════════
   FIRESTORE — Invitaciones
   Documento: { coleccionId, titulo, descripcion, precio,
                incluyeMusica, fotos: [urls], demoUrl, fecha_creacion }
   demoUrl es opcional: para invitaciones con movimiento/música/
   animaciones, un link a una mini-web de demo (alternativa a fotos).
   ════════════════════════════════════════════════════════════ */

const invitacionesRef = collection(db, "invitaciones");

export async function getInvitacionesPorColeccion(coleccionId) {
  const snapshot = await getDocs(
    query(invitacionesRef, where("coleccionId", "==", coleccionId))
  );
  return snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
}

export async function getInvitacionPorId(id) {
  const docSnap = await getDoc(doc(db, "invitaciones", id));
  return docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } : null;
}

export async function addInvitacion(datos) {
  const docRef = await addDoc(invitacionesRef, {
    coleccionId: datos.coleccionId,
    titulo: datos.titulo ?? "",
    descripcion: datos.descripcion ?? "",
    precio: datos.precio ?? 0,
    incluyeMusica: datos.incluyeMusica ?? false,
    fotos: datos.fotos ?? [],
    demoUrl: datos.demoUrl ?? "",
    fecha_creacion: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateInvitacion(id, datos) {
  await updateDoc(doc(db, "invitaciones", id), datos);
}

export async function deleteInvitacion(id) {
  await deleteDoc(doc(db, "invitaciones", id));
}

/* ════════════════════════════════════════════════════════════
   FIRESTORE — Precios de personalización (globales, un solo doc)
   configuracion/personalizacion: { precioColor, precioLetra,
   precioMusica, precioUbicacion }
   ════════════════════════════════════════════════════════════ */

const preciosPersonalizacionRef = doc(db, "configuracion", "personalizacion");

export async function getPreciosPersonalizacion() {
  const docSnap = await getDoc(preciosPersonalizacionRef);
  return docSnap.exists()
    ? docSnap.data()
    : { precioColor: 0, precioLetra: 0, precioMusica: 0, precioUbicacion: 0 };
}

export async function updatePreciosPersonalizacion(datos) {
  await setDoc(preciosPersonalizacionRef, datos, { merge: true });
}

/* ════════════════════════════════════════════════════════════
   STORAGE — Fotos
   ════════════════════════════════════════════════════════════ */

export async function subirFoto(archivo, path) {
  const rutaArchivo = path ?? `invitaciones/${Date.now()}_${archivo.name}`;
  const storageRef = ref(storage, rutaArchivo);
  const snapshot = await uploadBytes(storageRef, archivo);
  const url = await getDownloadURL(snapshot.ref);
  return { url, path: snapshot.ref.fullPath };
}

export async function deleteFoto(path) {
  await deleteObject(ref(storage, path));
}

export { app, auth, db, storage };
