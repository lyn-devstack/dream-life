// Estado de la app: vive en memoria y cada cambio se guarda.
// Con sesión iniciada, se guarda en Supabase (nube.js). En modo de prueba, en este navegador.
import { hoy, lunes, semana, diasEntre as diasEntreIso, sumar as sumarIso } from './util/fechas.js';

// Tipos iniciales de "Mis fechas". Se pueden crear más desde Agenda.
const TIPOS_FECHA = () => [
  { id: 'unas', nombre: 'Uñas', icono: '💅', color: '#B0306A', visible: true },
  { id: 'regla', nombre: 'Regla', icono: '🌸', color: '#8E3B8E', visible: true, regla: true },
  { id: 'sabanas', nombre: 'Sábanas', icono: '🛏️', color: '#2F6F73', visible: true },
];

const CLAVE = 'dream-life-ejemplo-v1';
export const VERSION = 6;
let s;
let persistir = null; // con sesión: guarda en Supabase (lo pone nube.js)
const oyentes = new Set();

export const GRUPOS = ['empezar', 'pereza', 'terminar'];

// Los datos iniciales personales están en datos/ejemplo.js, que es privado y no está en GitHub.
// Si no existe, se usa una plantilla genérica.
export async function moduloInicial() {
  try { return await import('./datos/ejemplo.js'); }
  catch { return import('./datos/plantilla.js'); }
}

// inicial: el estado que viene de Supabase (o la semilla de la primera vez).
// Sin él (modo de prueba), se lee de este navegador.
export async function cargar(inicial = null, { guardarCon = null } = {}) {
  persistir = guardarCon;
  if (inicial) s = inicial;
  else {
    try { s = JSON.parse(localStorage.getItem(CLAVE)); } catch { s = null; }
    if (!s) s = (await moduloInicial()).crearEjemplo();
  }
  await migrar();
  repasarDia(hoy());
  if (!s.frases) await sembrarFrases();
  return s;
}
// Cambia todo el estado por uno nuevo (p. ej. al volver a la app con datos de otro dispositivo).
export function reemplazar(nuevo) {
  s = nuevo;
  repasarDia(hoy());
  oyentes.forEach((fn) => fn());
}

// Pasa un estado guardado con una versión anterior a la actual, sin perder lo registrado.
async function migrar() {
  const v = s.version || 1;
  if (v >= VERSION) return;
  const m = await moduloInicial();
  const ej = m.crearEjemplo();
  if (v < 2) {
    s.habitos = ej.habitos;       // nuevo hábito y activos/pausados; los registros se conservan por id
    s.metas = ej.metas;
    s.proyectos ||= m.PROYECTOS();
    s.ideas ||= [];
    s.registros.rutina ||= {};
  }
  s.ajustes.nombre ??= ej.ajustes.nombre; // el nombre vive en los ajustes, no en el código
  if (v < 4) s.camino ??= ej.camino || null; // meta de "Mi camino" en Cómo voy
  if (v < 5) for (const t of s.tareas) t.rapida ??= false; // cosas rápidas y Pendientes
  if (v < 6) { s.tiposFecha ??= TIPOS_FECHA(); s.misFechas ??= []; } // Mis fechas en Agenda
  s.version = VERSION;
  guardarSilencioso();
}

// Las frases iniciales vienen de un archivo personal (fuera de git); si no existe, de uno genérico.
async function sembrarFrases() {
  let m;
  try { m = (await import('./datos/frases.js')).default; }
  catch { m = (await import('./datos/frases.ejemplo.js')).default; }
  let n = 0;
  s.frases = {}; s.frasesVistas = {}; s.frase = {};
  for (const g of GRUPOS) {
    s.frases[g] = (m[g] || []).map((texto) => ({ id: 'f' + ++n, texto }));
    s.frasesVistas[g] = [];
  }
  guardarSilencioso();
}
export const datos = () => s;
export const alCambiar = (fn) => { oyentes.add(fn); return () => oyentes.delete(fn); };
function guardarSilencioso() {
  if (persistir) { persistir(s); return; }
  try { localStorage.setItem(CLAVE, JSON.stringify(s)); } catch { /* sin almacenamiento: sigue en memoria */ }
}
function guardar() {
  guardarSilencioso();
  oyentes.forEach((fn) => fn());
}

export const nombre = () => s.ajustes.nombre || '';
export function fijarNombre(texto) { s.ajustes.nombre = texto.trim(); guardar(); }

// ---- frases ----
// Cada grupo recorre todas sus frases antes de repetir ninguna.
function elegirFrase(grupo) {
  const todas = s.frases[grupo];
  if (!todas.length) return null;
  const ids = new Set(todas.map((f) => f.id));
  let vistas = (s.frasesVistas[grupo] || []).filter((id) => ids.has(id));
  let pool = todas.filter((f) => !vistas.includes(f.id));
  if (!pool.length) { // ya salieron todas: empieza otra vuelta, sin repetir la última de seguido
    const ultima = vistas[vistas.length - 1];
    vistas = todas.length > 1 ? [ultima] : [];
    pool = todas.filter((f) => !vistas.includes(f.id));
  }
  const elegida = pool[Math.floor(Math.random() * pool.length)];
  s.frasesVistas[grupo] = [...vistas, elegida.id];
  return elegida.id;
}
const buscarFrase = (grupo, id) => s.frases[grupo]?.find((f) => f.id === id) || null;

// La frase que toca mostrar: la de "empezar" del día, o la de pereza / terminar si se ha pulsado algo hoy.
export function fraseActual(fecha) {
  const a = s.frase.actual;
  if (a && a.fecha === fecha) { const f = buscarFrase(a.grupo, a.id); if (f) return { grupo: a.grupo, ...f }; }
  let e = s.frase.empezar;
  if (!e || e.fecha !== fecha || !buscarFrase('empezar', e.id)) {
    const id = elegirFrase('empezar');
    e = s.frase.empezar = { fecha, id };
    guardarSilencioso();
  }
  const f = buscarFrase('empezar', e.id);
  return f ? { grupo: 'empezar', ...f } : null;
}
function mostrarFrase(fecha, grupo) {
  const id = elegirFrase(grupo);
  s.frase.actual = id ? { fecha, grupo, id } : null;
}
export function anadirFrase(grupo, texto) {
  texto = texto.trim();
  if (!texto || !s.frases[grupo]) return false;
  s.frases[grupo].push({ id: 'f' + Date.now() + Math.floor(Math.random() * 1000), texto });
  guardar();
  return true;
}
export function editarFrase(id, texto) {
  texto = texto.trim();
  for (const g of GRUPOS) {
    const f = s.frases[g].find((x) => x.id === id);
    if (f && texto) { f.texto = texto; guardar(); return true; }
  }
  return false;
}
export function borrarFrase(id) {
  for (const g of GRUPOS) {
    s.frases[g] = s.frases[g].filter((x) => x.id !== id);
    s.frasesVistas[g] = s.frasesVistas[g].filter((x) => x !== id);
  }
  guardar();
}

export const habito = (id) => s.habitos.find((h) => h.id === id);
export const habitosActivos = () => s.habitos.filter((h) => h.activo !== false);
export const registro = (id, fecha) => s.registros[id]?.[fecha] || null;
function reg(id, fecha) { return ((s.registros[id] ||= {})[fecha] ||= { hecho: false }); }

// ---- lectura ----
export function objetivoSemana(id, fecha) {
  const h = habito(id);
  return s.objetivosSemana?.[id]?.[lunes(fecha)] ?? h.objetivo;
}
export function diasHechos(id, fecha) {
  return semana(fecha).filter((d) => s.registros[id]?.[d]?.hecho).length;
}
export const esMinimo = (fecha) => !!s.dias[fecha]?.minimo;
export function diaMinimoCumplido(fecha) {
  const otros = habitosActivos().some((h) => h.id !== s.importante.habito && registro(h.id, fecha)?.hecho);
  return !!registro(s.importante.habito, fecha)?.hecho && otros;
}
// Minutos de estudio de un día: los registrados; si no hay, 25 (10 en versión mínima).
export function minutosDia(id, fecha) {
  const r = registro(id, fecha);
  if (!r?.hecho) return 0;
  return r.minutos ?? (esMinimo(fecha) ? s.importante.minimo : s.importante.bloque);
}
// Suma de la semana de `lunesIso`, contando solo hasta `hasta` (incluido).
export function minutosSemana(id, lunesIso, hasta) {
  return semana(lunesIso).filter((d) => d <= hasta).reduce((t, d) => t + minutosDia(id, d), 0);
}
// Días hechos de la semana de `lunesIso`, contando solo hasta `hasta`.
export function hechosHasta(id, lunesIso, hasta) {
  return semana(lunesIso).filter((d) => d <= hasta && s.registros[id]?.[d]?.hecho).length;
}
// Primer día con algún registro: antes de él, todo es "sin datos".
export function primerRegistro() {
  let min = null;
  for (const porDia of Object.values(s.registros)) for (const d of Object.keys(porDia)) if (!min || d < min) min = d;
  return min;
}
// ---- tareas: otras tareas (máx. 2 al día), cosas rápidas (máx. 5) y Pendientes (sin día) ----
export const MAX_EXTRA = 2; // la importante + 2 = 3 como máximo
export const MAX_RAPIDAS = 5;
export const tareasDe = (fecha) => s.tareas.filter((t) => t.fecha === fecha && !t.rapida);
export const rapidasDe = (fecha) => s.tareas.filter((t) => t.fecha === fecha && t.rapida);
export const hayHuecoTarea = (fecha) => tareasDe(fecha).length < MAX_EXTRA;
export const hayHueco = (fecha, rapida) => (rapida ? rapidasDe(fecha).length < MAX_RAPIDAS : hayHuecoTarea(fecha));
// Pendientes: lo que no tiene día y lo que está puesto para un día que aún no ha llegado.
export function pendientes(hoyIso) {
  return s.tareas.filter((t) => !t.hecha && (!t.fecha || t.fecha > hoyIso))
    .sort((a, b) => (a.fecha || '9999').localeCompare(b.fecha || '9999'));
}
// Al cambiar de día, lo que no se hizo vuelve solo a Pendientes. Sin aviso, sin rojo.
export function repasarDia(hoyIso) {
  let n = 0;
  for (const t of s.tareas) if (t.fecha && t.fecha < hoyIso && !t.hecha) { t.fecha = null; n++; }
  if (n) guardarSilencioso();
  return n;
}
export const proyectosDe = (col) => s.proyectos.filter((p) => p.columna === col);

// ---- escritura ----
export function alternar(id, fecha) {
  const r = reg(id, fecha);
  r.hecho = !r.hecho;
  if (!r.hecho) { delete r.minutos; if (habito(id).tipo === 'agua') r.vasos = 0; }
  guardar();
}
export function vaso(id, fecha, delta) {
  const r = reg(id, fecha);
  r.vasos = Math.max(0, (r.vasos || 0) + delta);
  r.hecho = r.vasos >= s.ajustes.vasosDia;
  guardar();
}
export function fijarMinutos(id, fecha, m) {
  const r = reg(id, fecha);
  r.hecho = true;
  r.minutos = r.minutos === m ? undefined : m;
  guardar();
}
// Solo lo usa el temporizador al acabar un bloque: además de guardar, toca una frase de "terminar".
export function sumarMinutos(id, fecha, m) {
  const r = reg(id, fecha);
  r.hecho = true;
  r.minutos = (r.minutos || 0) + m;
  mostrarFrase(fecha, 'terminar');
  guardar();
}
export function tipoEjercicio(id, fecha, tipo) {
  const r = reg(id, fecha);
  r.hecho = true;
  const t = (r.tipos ||= []);
  const i = t.indexOf(tipo);
  if (i >= 0) t.splice(i, 1); else t.push(tipo);
  guardar();
}
export function fijarMinimo(fecha, valor) {
  (s.dias[fecha] ||= {}).minimo = valor;
  if (valor) mostrarFrase(fecha, 'pereza'); else s.frase.actual = null; // al volver, otra vez la de empezar
  guardar();
}
// ---- hábitos: crear, pausar, reactivar ----
export function crearHabito(nombre, objetivo) {
  nombre = nombre.trim();
  const o = Math.round(Number(objetivo));
  if (!nombre || !(o >= 1 && o <= 7)) return false;
  s.habitos.push({ id: 'h' + Date.now(), area: 'Mis hábitos', nombre, objetivo: o, tipo: 'toque', activo: true });
  guardar();
  return true;
}
// El hábito de la tarea importante no se puede pausar.
export function pausarHabito(id, pausado) {
  const h = habito(id);
  if (!h || (pausado && id === s.importante.habito)) return false;
  h.activo = !pausado;
  guardar();
  return true;
}

// ---- rutina de noche: pasos (cuentan) y extras (no cuentan) ----
export function pasoRutina(id, fecha, paso) {
  const h = habito(id), r = reg(id, fecha);
  const p = (r.pasos ||= []);
  const antes = h.pasos.every((x) => p.includes(x));
  const i = p.indexOf(paso);
  if (i >= 0) p.splice(i, 1); else p.push(paso);
  const ahora = h.pasos.every((x) => p.includes(x));
  if (ahora) r.hecho = true;
  else if (antes) r.hecho = false; // se había completado con los pasos y ahora falta uno
  guardar();
}
export function extraRutina(id, fecha, extra) {
  const r = reg(id, fecha);
  const e = (r.extras ||= []);
  const i = e.indexOf(extra);
  if (i >= 0) e.splice(i, 1); else e.push(extra);
  guardar(); // los extras nunca cambian "hecho"
}

// ---- ideas y proyectos ----
export function anadirIdea(texto) {
  texto = texto.trim();
  if (!texto) return false;
  s.ideas.push({ id: 'i' + Date.now() + Math.floor(Math.random() * 1000), texto });
  guardar();
  return true;
}
export function borrarIdea(id) { s.ideas = s.ideas.filter((x) => x.id !== id); guardar(); }
// La idea pasa a tarea de hoy si cabe; si no, a Pendientes. Devuelve la fecha con la que quedó.
export function ideaATarea(id, fecha) {
  const i = s.ideas.find((x) => x.id === id);
  if (!i) return undefined;
  const f = hayHuecoTarea(fecha) ? fecha : null;
  s.tareas.push({ id: nuevoId('t'), fecha: f, texto: i.texto, hecha: false, rapida: false });
  s.ideas = s.ideas.filter((x) => x.id !== id);
  guardar();
  return f;
}
export function ideaAProyecto(id) {
  const i = s.ideas.find((x) => x.id === id);
  if (!i) return false;
  s.proyectos.push({ id: 'p' + Date.now(), nombre: i.texto, columna: 'despues' });
  s.ideas = s.ideas.filter((x) => x.id !== id);
  guardar();
  return true;
}
export function anadirProyecto(nombre) {
  nombre = nombre.trim();
  if (!nombre) return false;
  s.proyectos.push({ id: 'p' + Date.now(), nombre, columna: 'despues' });
  guardar();
  return true;
}
// En "Ahora" solo cabe uno: para meter otro hay que mover antes el actual.
export function moverProyecto(id, columna) {
  const p = s.proyectos.find((x) => x.id === id);
  if (!p || p.columna === columna) return false;
  if (columna === 'ahora' && proyectosDe('ahora').length) return false;
  p.columna = columna;
  guardar();
  return true;
}

const nuevoId = (p) => p + Date.now() + Math.floor(Math.random() * 1000);
// Una tarea siempre se guarda: si el día pedido ya está completo, va a Pendientes.
// Devuelve la fecha con la que quedó (null = Pendientes), o undefined si no había texto.
export function guardarTarea(texto, { fecha = null, rapida = false } = {}) {
  texto = texto.trim();
  if (!texto) return undefined;
  const f = fecha && hayHueco(fecha, rapida) ? fecha : null;
  s.tareas.push({ id: nuevoId('t'), fecha: f, texto, hecha: false, rapida: !!rapida });
  guardar();
  return f;
}
// Pasar a un día (o a Pendientes con null). No entra si ese día ya está completo.
export function moverTarea(id, fecha) {
  const t = s.tareas.find((x) => x.id === id);
  if (!t) return false;
  if (fecha && t.fecha !== fecha && !hayHueco(fecha, t.rapida)) return false;
  t.fecha = fecha || null;
  guardar();
  return true;
}
// ---- metas: crear, editar, completar ----
// precision 'dia': fecha AAAA-MM-DD y hora opcional. precision 'mes': solo mes y año (se guarda el día 1).
function datosMeta({ nombre, precision, fecha, hora }) {
  nombre = (nombre || '').trim();
  precision = precision === 'mes' ? 'mes' : 'dia';
  if (precision === 'mes' && /^\d{4}-\d{2}$/.test(fecha || '')) fecha += '-01';
  if (!nombre || !/^\d{4}-\d{2}-\d{2}$/.test(fecha || '')) return null;
  return { nombre, precision, fecha, hora: precision === 'dia' && hora ? hora : null };
}
export function crearMeta(d) {
  const m = datosMeta(d);
  if (!m) return false;
  s.metas.push({ id: nuevoId('m'), ...m, hecha: false });
  guardar();
  return true;
}
export function editarMeta(id, d) {
  const m = s.metas.find((x) => x.id === id), nuevo = datosMeta(d);
  if (!m || !nuevo) return false;
  Object.assign(m, nuevo);
  if (!m.hora) delete m.hora;
  guardar();
  return true;
}
export function completarMeta(id, hecha, hoyIso) {
  const m = s.metas.find((x) => x.id === id);
  if (!m) return;
  m.hecha = hecha;
  if (hecha) m.hechaEl = hoyIso; else delete m.hechaEl;
  guardar();
}
export function borrarMeta(id) {
  s.metas = s.metas.filter((x) => x.id !== id);
  if (s.camino?.meta === id) s.camino = null;
  guardar();
}
// "Mi camino" en Cómo voy pasa a esta meta, empezando esta semana.
export function ponerEnCamino(id, hoyIso) {
  const m = s.metas.find((x) => x.id === id);
  if (!m || m.precision !== 'dia') return false;
  s.camino = { meta: id, desde: lunes(hoyIso) };
  guardar();
  return true;
}

// ---- citas ----
export function anadirCita({ titulo, fecha, hora, lugar, nota }) {
  titulo = (titulo || '').trim();
  if (!titulo || !/^\d{4}-\d{2}-\d{2}$/.test(fecha || '')) return false;
  const c = { id: nuevoId('c'), titulo, fecha, hora: hora || null };
  if (lugar?.trim()) c.lugar = lugar.trim();
  if (nota?.trim()) c.nota = nota.trim();
  s.citas.push(c);
  guardar();
  return true;
}
export function borrarCita(id) { s.citas = s.citas.filter((c) => c.id !== id); guardar(); }
export const citasDe = (fecha) => s.citas.filter((c) => c.fecha === fecha).sort((a, b) => (a.hora || '').localeCompare(b.hora || ''));
export const metasDe = (fecha) => s.metas.filter((m) => m.precision === 'dia' && m.fecha === fecha);

// ---- Mis fechas: cosas que apunto para llevar la cuenta (no son tareas ni cuentan en métricas) ----
// Los registros de "Regla" son datos de salud: no se envían a ningún sitio ni salen en avisos.
export const tiposFecha = () => s.tiposFecha;
export const tipoFecha = (id) => s.tiposFecha.find((t) => t.id === id);
export const registrosDe = (tipo) => s.misFechas.filter((x) => x.tipo === tipo).sort((a, b) => a.fecha.localeCompare(b.fecha));
// Lo apuntado en un día; en la regla, también los días entre el primero y el último.
export function misFechasDe(fecha) {
  return s.misFechas.filter((x) => x.fecha === fecha || (x.fin && x.fecha < fecha && fecha <= x.fin));
}
export function alternarMiFecha(tipo, fecha) {
  const i = s.misFechas.findIndex((x) => x.tipo === tipo && x.fecha === fecha);
  if (i >= 0) s.misFechas.splice(i, 1);
  else s.misFechas.push({ id: nuevoId('d'), tipo, fecha });
  guardar();
}
// Primer día más reciente en los 14 días anteriores a `fecha` que aún no tiene último día
// (o cuyo último día es justo `fecha`, para poder quitarlo).
export function reglaAbierta(tipo, fecha) {
  const x = registrosDe(tipo).filter((y) => y.fecha < fecha && diasEntreIso(y.fecha, fecha) <= 14).pop();
  return x && (!x.fin || x.fin === fecha) ? x : null;
}
export function fijarFin(id, fin) {
  const x = s.misFechas.find((y) => y.id === id);
  if (!x || (fin && fin < x.fecha)) return false;
  if (fin) x.fin = fin; else delete x.fin;
  guardar();
  return true;
}
export function crearTipoFecha(nombre, icono, color) {
  nombre = nombre.trim();
  if (!nombre) return false;
  s.tiposFecha.push({ id: nuevoId('tf'), nombre, icono: (icono || '').trim() || '●', color: /^#[0-9a-f]{6}$/i.test(color) ? color : '#B0306A', visible: true });
  guardar();
  return true;
}
export function verTipoFecha(id, visible) { const t = tipoFecha(id); if (t) { t.visible = visible; guardar(); } }
// Ficha: última vez, días desde entonces, cada cuánto suele ser (desde 3 registros)
// y, en la regla, la siguiente aproximada (desde 3 ciclos, contados de primer día a primer día).
export function fichaFecha(tipo, hoyIso) {
  const t = tipoFecha(tipo), rs = registrosDe(tipo).filter((x) => x.fecha <= hoyIso);
  const ultima = rs[rs.length - 1] || null;
  const saltos = rs.slice(1).map((x, i) => diasEntreIso(rs[i].fecha, x.fecha));
  const media = saltos.length ? Math.round(saltos.reduce((a, b) => a + b, 0) / saltos.length) : null;
  const ficha = { ultima, dias: ultima ? diasEntreIso(ultima.fecha, hoyIso) : null, historial: rs.slice().reverse(), media: null, siguiente: null };
  if (t?.regla) {
    if (saltos.length >= 3) { ficha.media = media; ficha.siguiente = sumarIso(ultima.fecha, media); }
  } else if (rs.length >= 3) ficha.media = media;
  return ficha;
}

export function alternarTarea(id) {
  const t = s.tareas.find((x) => x.id === id);
  if (t) { t.hecha = !t.hecha; guardar(); }
}
export function quitarTarea(id) {
  s.tareas = s.tareas.filter((x) => x.id !== id);
  guardar();
}
