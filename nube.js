// Conexión con Supabase: entrar, leer los datos y guardar los cambios.
// Cada toque se ve al instante; se guarda en la nube poco después. Si falla, se queda en este
// dispositivo y se reintenta; nunca se pierde en silencio.
// Privacidad: aquí no se escribe nada en la consola ni en registros de errores (hay datos de salud).
import { SUPABASE_URL, SUPABASE_CLAVE_PUBLICA } from './config.js';

export const configurada = /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(SUPABASE_URL) && SUPABASE_CLAVE_PUBLICA.startsWith('sb_publishable_');

let sb = null;
async function cliente() {
  if (!sb) {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
    sb = createClient(SUPABASE_URL, SUPABASE_CLAVE_PUBLICA, { auth: { persistSession: true, autoRefreshToken: true } });
  }
  return sb;
}

// ---------- Sesión ----------
export async function usuario() {
  const { data } = await (await cliente()).auth.getSession();
  return data.session?.user || null;
}
// Devuelve null si ha ido bien, o un texto para mostrar (sin detalles técnicos).
export async function entrar(correo, clave) {
  const { error } = await (await cliente()).auth.signInWithPassword({ email: correo.trim(), password: clave });
  if (!error) return null;
  if (error.status === 400 || /invalid/i.test(error.message)) return 'Correo o contraseña incorrectos.';
  return 'No se ha podido entrar. Revisa la conexión y vuelve a intentarlo.';
}
export async function salir(uid) {
  try { localStorage.removeItem(claveCache(uid)); } catch { /* nada */ }
  await (await cliente()).auth.signOut();
}

// ---------- Tablas: clave de cada fila (sin user_id) ----------
const CLAVES = {
  ajustes: [], habitos: ['id'], objetivos_semana: ['habito', 'lunes'], registros: ['habito', 'fecha'],
  tipos_ejercicio: ['nombre'], tipos_fecha: ['id'], fechas: ['id'], tareas: ['id'], citas: ['id'],
  dias: ['fecha'], metas: ['id'], proyectos: ['id'], ideas: ['id'], frases: ['id'],
};
const TABLAS = Object.keys(CLAVES);
const n = (v) => (v === undefined || v === '' ? null : v);
const hm = (t) => (t ? String(t).slice(0, 5) : null); // "17:00:00" -> "17:00"
const arr = (a) => (Array.isArray(a) ? a : []);

// Estado de la app -> filas de cada tabla.
export function aFilas(s, uid) {
  const f = Object.fromEntries(TABLAS.map((t) => [t, []]));
  f.ajustes.push({
    user_id: uid, estilo: s.ajustes.estilo, vasos_dia: s.ajustes.vasosDia, nombre: s.ajustes.nombre || '',
    importante_habito: n(s.importante?.habito), importante_titulo: n(s.importante?.titulo),
    bloque_min: s.importante?.bloque ?? 25, minimo_min: s.importante?.minimo ?? 10,
    enlace_plan: n(s.enlaces?.plan), enlace_practica: n(s.enlaces?.practica), enlace_practica_nombre: n(s.enlaces?.practicaNombre),
    camino_meta: n(s.camino?.meta), camino_desde: n(s.camino?.desde),
    estado_frases: { vistas: s.frasesVistas || {}, frase: s.frase || {} },
  });
  s.habitos.forEach((h, i) => f.habitos.push({ user_id: uid, id: h.id, area: h.area || '', nombre: h.nombre, objetivo: h.objetivo, tipo: h.tipo, activo: h.activo !== false, pasos: arr(h.pasos), extras: arr(h.extras), orden: i }));
  for (const [habito, porLunes] of Object.entries(s.objetivosSemana || {})) for (const [lunes, objetivo] of Object.entries(porLunes)) f.objetivos_semana.push({ user_id: uid, habito, lunes, objetivo });
  for (const [habito, porDia] of Object.entries(s.registros || {})) {
    for (const [fecha, r] of Object.entries(porDia)) {
      f.registros.push({ user_id: uid, habito, fecha, hecho: !!r.hecho, minutos: n(r.minutos), vasos: n(r.vasos), tipos: arr(r.tipos), pasos: arr(r.pasos), extras: arr(r.extras) });
    }
  }
  (s.tiposEjercicio || []).forEach((nombre, i) => f.tipos_ejercicio.push({ user_id: uid, nombre, orden: i, activo: true }));
  (s.tiposFecha || []).forEach((t, i) => f.tipos_fecha.push({ user_id: uid, id: t.id, nombre: t.nombre, icono: t.icono, color: t.color, visible: t.visible !== false, regla: !!t.regla, orden: i }));
  for (const x of s.misFechas || []) f.fechas.push({ user_id: uid, id: x.id, tipo: x.tipo, fecha: x.fecha, fin: n(x.fin), nota: n(x.nota) });
  for (const t of s.tareas || []) f.tareas.push({ user_id: uid, id: t.id, fecha: n(t.fecha), texto: t.texto, rapida: !!t.rapida, hecha: !!t.hecha });
  for (const c of s.citas || []) f.citas.push({ user_id: uid, id: c.id, titulo: c.titulo, fecha: c.fecha, hora: n(c.hora), lugar: n(c.lugar), nota: n(c.nota) });
  for (const [fecha, d] of Object.entries(s.dias || {})) f.dias.push({ user_id: uid, fecha, minimo: !!d.minimo });
  for (const m of s.metas || []) f.metas.push({ user_id: uid, id: m.id, nombre: m.nombre, fecha: m.fecha, hora: n(m.hora), precision: m.precision, hecha: !!m.hecha, hecha_el: n(m.hechaEl) });
  (s.proyectos || []).forEach((p, i) => f.proyectos.push({ user_id: uid, id: p.id, nombre: p.nombre, columna: p.columna, orden: i }));
  for (const i of s.ideas || []) f.ideas.push({ user_id: uid, id: i.id, texto: i.texto });
  for (const g of ['empezar', 'pereza', 'terminar']) (s.frases?.[g] || []).forEach((x, i) => f.frases.push({ user_id: uid, id: x.id, grupo: g, texto: x.texto, orden: i }));
  return f;
}

// Filas de cada tabla -> estado de la app. Devuelve null si es la primera vez (sin ajustes).
export function deFilas(filas, version) {
  const d = Object.fromEntries(Object.entries(filas).map(([t, x]) => [t, [...x]])); // sin tocar lo recibido
  const a = d.ajustes[0];
  if (!a) return null;
  const orden = (x, y) => (x.orden ?? 0) - (y.orden ?? 0);
  const s = {
    version,
    ajustes: { estilo: a.estilo, vasosDia: a.vasos_dia, nombre: a.nombre },
    enlaces: { plan: a.enlace_plan || '', practica: a.enlace_practica || '', practicaNombre: a.enlace_practica_nombre || '' },
    importante: { habito: a.importante_habito, titulo: a.importante_titulo || '', bloque: a.bloque_min, minimo: a.minimo_min },
    camino: a.camino_meta ? { meta: a.camino_meta, desde: a.camino_desde } : null,
    frasesVistas: a.estado_frases?.vistas || {}, frase: a.estado_frases?.frase || {},
    habitos: d.habitos.sort(orden).map((h) => ({ id: h.id, area: h.area, nombre: h.nombre, objetivo: h.objetivo, tipo: h.tipo, activo: h.activo, ...(h.tipo === 'rutina' ? { pasos: h.pasos, extras: h.extras } : {}) })),
    objetivosSemana: {}, registros: {}, dias: {},
    tiposEjercicio: d.tipos_ejercicio.sort(orden).filter((t) => t.activo).map((t) => t.nombre),
    tiposFecha: d.tipos_fecha.sort(orden).map((t) => ({ id: t.id, nombre: t.nombre, icono: t.icono, color: t.color, visible: t.visible, ...(t.regla ? { regla: true } : {}) })),
    misFechas: d.fechas.map((x) => ({ id: x.id, tipo: x.tipo, fecha: x.fecha, ...(x.fin ? { fin: x.fin } : {}), ...(x.nota ? { nota: x.nota } : {}) })),
    tareas: d.tareas.sort((x, y) => String(x.creada).localeCompare(String(y.creada))).map((t) => ({ id: t.id, fecha: t.fecha, texto: t.texto, rapida: t.rapida, hecha: t.hecha })),
    citas: d.citas.map((c) => ({ id: c.id, titulo: c.titulo, fecha: c.fecha, hora: hm(c.hora), ...(c.lugar ? { lugar: c.lugar } : {}), ...(c.nota ? { nota: c.nota } : {}) })),
    metas: d.metas.map((m) => ({ id: m.id, nombre: m.nombre, fecha: m.fecha, hora: hm(m.hora), precision: m.precision, hecha: m.hecha, ...(m.hecha_el ? { hechaEl: m.hecha_el } : {}) })),
    proyectos: d.proyectos.sort(orden).map((p) => ({ id: p.id, nombre: p.nombre, columna: p.columna })),
    ideas: d.ideas.sort((x, y) => String(x.creada).localeCompare(String(y.creada))).map((i) => ({ id: i.id, texto: i.texto })),
    frases: { empezar: [], pereza: [], terminar: [] },
  };
  for (const o of d.objetivos_semana) (s.objetivosSemana[o.habito] ||= {})[o.lunes] = o.objetivo;
  for (const r of d.registros) {
    const x = { hecho: r.hecho };
    if (r.minutos != null) x.minutos = r.minutos;
    if (r.vasos != null) x.vasos = r.vasos;
    if (r.tipos?.length) x.tipos = r.tipos;
    if (r.pasos?.length) x.pasos = r.pasos;
    if (r.extras?.length) x.extras = r.extras;
    (s.registros[r.habito] ||= {})[r.fecha] = x;
  }
  for (const x of d.dias) s.dias[x.fecha] = { minimo: x.minimo };
  for (const x of d.frases.sort(orden)) s.frases[x.grupo]?.push({ id: x.id, texto: x.texto });
  return s;
}

// ---------- Leer todo ----------
async function leerTabla(c, t) {
  const filas = [];
  for (let desde = 0; ; desde += 1000) { // Supabase devuelve como mucho 1000 filas por consulta
    const { data, error } = await c.from(t).select('*').range(desde, desde + 999);
    if (error) throw new Error('lectura');
    filas.push(...data);
    if (data.length < 1000) return filas;
  }
}
export async function leerTodo() {
  const c = await cliente();
  const partes = await Promise.all(TABLAS.map((t) => leerTabla(c, t)));
  return Object.fromEntries(TABLAS.map((t, i) => [t, partes[i]]));
}

// ---------- Guardar los cambios ----------
const claveFila = (t, f) => CLAVES[t].map((k) => f[k]).join('|');
const claveCache = (uid) => `dream-life-nube-${uid}`;
let uid = null;
let foto = null;         // lo que hay en la nube: tabla -> (clave -> JSON de la fila)
let ultimo = null;       // último estado pedido para guardar
let temporizador = null;
let enCurso = null;
let alFallar = () => {}; let alRecuperar = () => {};

const fotografiar = (filas) => Object.fromEntries(TABLAS.map((t) => [t, new Map(filas[t].map((f) => [claveFila(t, f), JSON.stringify(f)]))]));

// Empieza a guardar para este usuario. `filasNube`: lo leído de Supabase (vacío la primera vez).
export function fijarFoto(filasNube) { foto = fotografiar(filasNube); }
export function preparar(usuarioId, filasNube, avisos) {
  uid = usuarioId;
  fijarFoto(filasNube);
  alFallar = avisos.alFallar; alRecuperar = avisos.alRecuperar;
  addEventListener('online', () => guardarYa());
  setInterval(() => { if (pendiente()) guardarYa(); }, 30000);
}
// Copia en este dispositivo por si se corta la conexión o se cierra antes de guardar.
export function copiaLocal(usuarioId) {
  try { return JSON.parse(localStorage.getItem(claveCache(usuarioId))); } catch { return null; }
}
export const pendiente = () => !!(ultimo || enCurso);

// Lo llama estado.js en cada cambio.
export function programar(s) {
  ultimo = s;
  try { localStorage.setItem(claveCache(uid), JSON.stringify({ pendiente: true, s })); } catch { /* sin espacio */ }
  clearTimeout(temporizador);
  temporizador = setTimeout(guardarYa, 400);
}
export async function guardarYa() {
  if (enCurso) { await enCurso.catch(() => {}); }
  if (!ultimo) return true;
  const s = ultimo; ultimo = null;
  enCurso = subir(s);
  try {
    await enCurso;
    try { localStorage.setItem(claveCache(uid), JSON.stringify({ pendiente: false, s })); } catch { /* nada */ }
    alRecuperar();
    return true;
  } catch {
    ultimo ||= s; // se reintentará
    alFallar();
    return false;
  } finally { enCurso = null; }
}

async function subir(s) {
  const c = await cliente();
  const filas = aFilas(s, uid);
  for (const t of TABLAS) {
    const antes = foto[t], ahora = new Map(filas[t].map((f) => [claveFila(t, f), JSON.stringify(f)]));
    const cambiadas = filas[t].filter((f) => antes.get(claveFila(t, f)) !== ahora.get(claveFila(t, f)));
    const quitadas = [...antes.keys()].filter((k) => !ahora.has(k));
    // Proyectos: primero los que salen de "Ahora", para no chocar con "solo uno en Ahora".
    const tandas = t === 'proyectos' ? [cambiadas.filter((f) => f.columna !== 'ahora'), cambiadas.filter((f) => f.columna === 'ahora')] : [cambiadas];
    for (const tanda of tandas) {
      if (!tanda.length) continue;
      const { error } = await c.from(t).upsert(tanda, { onConflict: ['user_id', ...CLAVES[t]].join(',') });
      if (error) throw new Error('guardado');
    }
    for (const k of quitadas) {
      const fila = JSON.parse(antes.get(k));
      const filtro = Object.fromEntries(CLAVES[t].map((x) => [x, fila[x]]));
      const { error } = await c.from(t).delete().match(filtro);
      if (error) throw new Error('borrado');
    }
    foto[t] = ahora;
  }
}
