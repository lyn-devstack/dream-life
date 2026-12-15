import * as E from './estado.js';
import * as N from './nube.js';
import { hoy } from './util/fechas.js';
import { ESTILOS, ESTILO_POR_DEFECTO, aplicarEstilo } from './estilos/index.js';
import { montarAnadir } from './pantallas/anadir.js';
import { montarHoy } from './pantallas/hoy.js';
import { montarAgenda } from './pantallas/agenda.js';
import { montarComoVoy } from './pantallas/como-voy.js';
import { montarMetas } from './pantallas/metas.js';

const NOMBRE = 'Dream Life';
const PANTALLAS = {
  hoy: { titulo: 'Hoy', montar: montarHoy },
  agenda: { titulo: 'Agenda', montar: montarAgenda },
  'como-voy': { titulo: 'Cómo voy', montar: montarComoVoy },
  metas: { titulo: 'Metas', montar: montarMetas },
};
const $ = (id) => document.getElementById(id);

// Modo de prueba (datos solo en este navegador): sin conexión configurada,
// o con ?demo en un servidor local. En cualquier otro caso, hay que entrar.
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
const prueba = !N.configurada || (local && new URLSearchParams(location.search).has('demo'));
document.documentElement.dataset.modo = prueba ? 'prueba' : 'nube';
aplicarEstilo(ESTILOS[ESTILO_POR_DEFECTO]); // para la pantalla de entrada

let uid = null;
let ultimaCarga = 0;

// ---------- Entrar ----------
function pedirEntrada() {
  $('entrada').hidden = false;
  $('en-correo').focus();
  return new Promise((listo) => {
    $('f-entrada').addEventListener('submit', async (e) => {
      e.preventDefault();
      const boton = e.target.querySelector('button');
      boton.disabled = true;
      $('en-error').textContent = '';
      const error = await N.entrar($('en-correo').value, $('en-clave').value);
      boton.disabled = false;
      if (error) { $('en-error').textContent = error; return; }
      $('en-clave').value = '';
      $('entrada').hidden = true;
      listo(await N.usuario());
    });
  });
}

// La primera vez: los datos iniciales (hábitos, metas, proyectos, enlaces), sin nada de ejemplo.
async function semilla() {
  const s = (await E.moduloInicial()).crearEjemplo();
  return { ...s, citas: [], registros: {}, tareas: [], ideas: [], dias: {} };
}

const avisos = {
  alFallar: () => { $('nube-error').hidden = false; },
  alRecuperar: () => { $('nube-error').hidden = true; },
};

async function cargarDeLaNube() {
  let filas = null;
  try { filas = await N.leerTodo(); } catch { /* sin conexión */ }
  const copia = N.copiaLocal(uid);
  let s;
  if (copia?.pendiente && copia.s) s = copia.s;               // cambios que aún no se habían subido
  else if (filas) s = N.deFilas(filas, E.VERSION) || await semilla();
  else if (copia?.s) s = copia.s;                             // sin conexión: lo último de este dispositivo
  else throw new Error('sin datos');
  N.preparar(uid, filas || vacias(), avisos);
  await E.cargar(s, { guardarCon: N.programar });
  if (!filas || !N.deFilas(filas, E.VERSION) || copia?.pendiente) N.programar(E.datos()); // subir lo que falte
  ultimaCarga = Date.now();
}
const vacias = () => Object.fromEntries(['ajustes', 'habitos', 'objetivos_semana', 'registros', 'tipos_ejercicio', 'tipos_fecha', 'fechas', 'tareas', 'citas', 'dias', 'metas', 'proyectos', 'ideas', 'frases'].map((t) => [t, []]));

// Al volver a la app: lo apuntado en otro dispositivo aparece aquí.
async function refrescar() {
  if (prueba || document.hidden) return;
  if (N.pendiente()) { N.guardarYa(); return; }
  if (Date.now() - ultimaCarga < 60000) return;
  try {
    const filas = await N.leerTodo();
    const s = N.deFilas(filas, E.VERSION);
    if (!s || N.pendiente()) return;
    N.fijarFoto(filas);
    ultimaCarga = Date.now();
    E.reemplazar(s);
  } catch { /* sin conexión: seguimos con lo que hay */ }
}

// ---------- Arranque ----------
if (prueba) {
  await E.cargar();
} else {
  let u = await N.usuario();
  if (!u) u = await pedirEntrada();
  uid = u.id;
  try { await cargarDeLaNube(); }
  catch {
    $('entrada').hidden = false;
    $('f-entrada').hidden = true;
    $('en-fallo').hidden = false;
    throw new Error('No se han podido cargar los datos');
  }
  $('nube-reintentar').addEventListener('click', () => N.guardarYa());
  document.addEventListener('visibilitychange', refrescar);
  document.addEventListener('dream-life:salir', async () => {
    await N.guardarYa();
    await N.salir(uid);
    location.reload();
  });
}
$('app').hidden = false;

const estilo = ESTILOS[E.datos().ajustes.estilo] || ESTILOS[ESTILO_POR_DEFECTO];
aplicarEstilo(estilo);

// Al volver a la app otro día, lo que no se hizo pasa a Pendientes antes de repintar.
// (Este oyente se registra antes que los de las pantallas, así que va primero.)
document.addEventListener('visibilitychange', () => { if (!document.hidden) E.repasarDia(hoy()); });
montarAnadir($('mas-global'));

const raiz = $('pantalla');
let actual = null;

function ir() {
  const id = (location.hash || '#hoy').slice(1);
  const p = PANTALLAS[id] || PANTALLAS.hoy;
  actual?.destruir?.();
  actual = null;
  document.title = `${p.titulo} · ${NOMBRE}`;
  document.querySelectorAll('nav a').forEach((a) => {
    const on = a.getAttribute('href') === '#' + (PANTALLAS[id] ? id : 'hoy');
    a.toggleAttribute('aria-current', on);
    if (on) a.setAttribute('aria-current', 'page');
  });
  actual = p.montar(raiz, { estilo });
}
addEventListener('hashchange', ir);
ir();
