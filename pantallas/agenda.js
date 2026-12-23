import * as E from '../estado.js';
import { hoy, sumar, lunes, fechaLarga, fechaCorta, fechaMini } from '../util/fechas.js';
import { avisar } from './anadir.js';

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LETRAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const mesFmt = new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', month: 'long', year: 'numeric' });
const mesDe = (iso) => mesFmt.format(new Date(iso + 'T00:00:00Z'));
const primeroMes = (iso) => iso.slice(0, 8) + '01';
function sumarMes(iso, n) {
  let [y, m] = iso.split('-').map(Number);
  m += n; y += Math.floor((m - 1) / 12); m = (((m - 1) % 12) + 12) % 12 + 1;
  return `${y}-${String(m).padStart(2, '0')}-01`;
}
const haceDias = (n) => (n === 0 ? 'hoy' : n === 1 ? 'ayer' : `hace ${n} días`);

export function montarAgenda(raiz) {
  const f0 = hoy();
  // ref: primer día del mes que se ve; sel: día elegido.
  const ui = { ref: primeroMes(f0), sel: f0, otro: null, borrar: null, hist: null, gestion: false };

  // Lo apuntado de los tipos visibles, con su tipo. En la regla, los días
  // siguientes al primero (hasta el último) salen con el icono más suave.
  const misFechas = (d) => E.misFechasDe(d).map((x) => ({ x, t: E.tipoFecha(x.tipo) })).filter((o) => o.t?.visible);
  const iconos = (d) => misFechas(d).map(({ x, t }) => `<span class="mf-ico${x.fecha === d ? '' : ' tenue'}" style="--tc:${t.color}">${esc(t.icono)}</span>`).join('');

  // ---------- Mes: barra compacta (‹ mes › Hoy) y rejilla ----------
  function vistaMes(f) {
    const ini = lunes(ui.ref), mes = ui.ref.slice(0, 7);
    const fin = sumar(lunes(sumar(sumarMes(ui.ref, 1), -1)), 6);
    const celdas = [];
    for (let d = ini; d <= fin; d = sumar(d, 1)) {
      const nombres = misFechas(d).map(({ x, t }) => (x.fecha === d ? t.nombre : `${t.nombre} (en curso)`));
      const desc = [fechaLarga(d), ...nombres].join('. ');
      celdas.push(`<button class="mes-dia${d.slice(0, 7) === mes ? '' : ' fuera'}${d === f ? ' hoy' : ''}${d === ui.sel ? ' sel' : ''}" data-a="sel" data-d="${d}" aria-pressed="${d === ui.sel}" aria-label="${esc(desc)}">
        <b aria-hidden="true">${Number(d.slice(8))}</b><span class="mf-fila" aria-hidden="true">${iconos(d)}</span></button>`);
    }
    const enHoy = mes === f.slice(0, 7) && ui.sel === f;
    return `<section class="cd ag-mes" id="ag-mes" aria-labelledby="t-mes">
      <div class="ag-barra">
        <button class="nav-btn" data-a="nav" data-n="-1" aria-label="Mes anterior">‹</button>
        <h2 class="ag-titulo" id="t-mes" aria-live="polite">${esc(mesDe(ui.ref))}</h2>
        <button class="nav-btn" data-a="nav" data-n="1" aria-label="Mes siguiente">›</button>
        <button class="chip ag-hoy" data-a="a-hoy" ${enHoy ? 'disabled' : ''}>Hoy</button>
      </div>
      <div class="mes"><div class="mes-cab" aria-hidden="true">${LETRAS.map((l) => `<span>${l}</span>`).join('')}</div>
        <div class="mes-rejilla">${celdas.join('')}</div></div></section>`;
  }

  // ---------- El día elegido: qué tiene y apuntar con un toque ----------
  function detalleDia(d, f) {
    const visibles = E.tiposFecha().filter((t) => t.visible);
    const chips = visibles.map((t) => {
      const on = E.registrosDe(t.id).some((x) => x.fecha === d);
      return `<button class="mf-chip" aria-pressed="${on}" data-a="mf" data-t="${t.id}" style="--tc:${t.color}"><span class="mf-ico" aria-hidden="true">${esc(t.icono)}</span><span>${esc(t.nombre)}${t.regla ? ': primer día' : ''}</span></button>`;
    });
    const regla = visibles.find((t) => t.regla);
    let curso = '';
    if (regla && !E.registrosDe(regla.id).some((x) => x.fecha === d)) {
      const ab = E.reglaAbierta(regla.id, d);
      if (ab) chips.push(`<button class="mf-chip" aria-pressed="${ab.fin === d}" data-a="mf-fin" data-id="${ab.id}" data-d="${d}" style="--tc:${regla.color}"><span class="mf-ico tenue" aria-hidden="true">${esc(regla.icono)}</span><span>${esc(regla.nombre)}: último día</span></button>`);
      // En curso: entre el primer día y el último, o sin último día todavía (14 días como mucho).
      const desde = misFechas(d).find(({ t }) => t.regla)?.x.fecha || ab?.fecha;
      if (desde) curso = `<p class="s">${esc(regla.nombre)} en curso desde el ${esc(fechaMini(desde))}.</p>`;
    }
    return `<section class="cd ag-dia" id="ag-dia" aria-labelledby="t-dia">
      <h2 id="t-dia">${esc(fechaLarga(d))}${d === f ? ' <span class="s">· hoy</span>' : ''}</h2>
      ${curso}
      ${chips.length ? `<div class="mf-chips">${chips.join('')}</div><p class="s nota-pie">Un toque apunta, otro lo quita. También en días pasados.</p>` : '<p class="s">Todos los tipos están ocultos. Se muestran en "Gestionar tipos".</p>'}</section>`;
  }

  // ---------- Fichas: última vez, hace cuántos días, cada cuánto ----------
  function seccionFichas(f) {
    const tarjetas = E.tiposFecha().filter((t) => t.visible).map((t) => {
      const fi = E.fichaFecha(t.id, f), abierta = ui.hist === t.id;
      const cada = fi.media ? `${t.regla ? 'Ciclo de unos' : 'Cada unos'} ${fi.media} días` : `Cada cuánto: a partir de 3 ${t.regla ? 'ciclos' : 'registros'}`;
      const hist = fi.historial.slice(0, 12).map((x) => `<li>${esc(fechaCorta(x.fecha))}${x.fin ? ` – ${esc(fechaMini(x.fin))}` : ''}</li>`).join('');
      return `<li class="ficha-t">
        <span class="mf-ico grande" style="--tc:${t.color}" aria-hidden="true">${esc(t.icono)}</span>
        <div class="ficha-txt"><h3>${esc(t.nombre)}</h3>
          <p>${fi.ultima ? `Última vez: <b>${esc(fechaMini(fi.ultima.fecha))}</b>, ${haceDias(fi.dias)}` : 'Aún no hay registros'}</p>
          <p class="s">${cada}${t.regla && fi.siguiente ? `. Siguiente, fecha aproximada: ${esc(fechaMini(fi.siguiente))}` : ''}</p>
          ${hist ? `<button class="enlace-btn" data-a="hist" data-t="${t.id}" aria-expanded="${abierta}">${abierta ? 'Ocultar historial' : 'Historial'}</button>` : ''}
          ${abierta ? `<ul class="hist">${hist}</ul>` : ''}</div></li>`;
    }).join('');
    const gestion = E.tiposFecha().map((t) => `<li class="tf-fila"><span class="mf-ico" style="--tc:${t.color}" aria-hidden="true">${esc(t.icono)}</span>
        <span class="tf-nom">${esc(t.nombre)}${t.visible ? '' : ' <span class="s">(oculto)</span>'}</span>
        <button class="enlace-btn" data-a="tf-ver" data-t="${t.id}" aria-pressed="${!t.visible}">${t.visible ? 'Ocultar' : 'Mostrar'}</button></li>`).join('');
    return `<section class="cd" id="ag-mf" aria-labelledby="t-mf"><h2 id="t-mf">Mis fechas</h2>
      ${tarjetas ? `<ul class="fichas">${tarjetas}</ul>` : '<p class="vacio">Todos los tipos están ocultos.</p>'}
      <details class="mas-det" id="ag-gestion"${ui.gestion ? ' open' : ''}><summary>Gestionar tipos</summary>
        <ul class="tipos-f">${gestion}</ul>
        <form class="nueva tf-form" data-a="tf-nuevo"><label class="sr" for="tf-n">Nombre</label><input class="campo" id="tf-n" name="nombre" maxlength="30" placeholder="Tipo nuevo (p. ej. Peluquería)" autocomplete="off" required>
          <label class="sr" for="tf-i">Icono</label><input class="campo icono-in" id="tf-i" name="icono" maxlength="4" placeholder="✂️" autocomplete="off">
          <label class="sr" for="tf-c">Color</label><input class="color-in" id="tf-c" type="color" name="color" value="#B0306A">
          <button class="sec" type="submit">Crear</button></form></details></section>`;
  }

  // ---------- Pendientes ----------
  function seccionPendientes(f) {
    const man = sumar(f, 1);
    const filas = E.pendientes(f).map((t) => {
      const otro = ui.otro === t.id;
      return `<li class="pend"><p class="pend-txt"><span>${esc(t.texto)}</span>${t.rapida ? ' <span class="etiq">Rápida</span>' : ''}
          ${t.fecha ? `<span class="s"> · para el ${esc(fechaCorta(t.fecha))}</span>` : ''}</p>
        <div class="botones">
          <button class="sec chico" data-a="p-mover" data-id="${t.id}" data-f="${f}">Hoy</button>
          <button class="sec chico" data-a="p-mover" data-id="${t.id}" data-f="${man}" ${t.fecha === man ? 'disabled' : ''}>Mañana</button>
          <button class="sec chico" data-a="p-otro" data-id="${t.id}" aria-expanded="${otro}">Otro día</button>
          ${t.fecha ? `<button class="sec chico" data-a="p-mover" data-id="${t.id}" data-f="">Sin fecha</button>` : ''}
          <button class="${ui.borrar === t.id ? 'go' : 'sec'} chico" data-a="p-borrar" data-id="${t.id}">${ui.borrar === t.id ? '¿Borrar?' : 'Borrar'}</button></div>
        ${otro ? `<form class="nueva" data-a="p-dia" data-id="${t.id}"><label class="sr" for="pd-${t.id}">Día</label><input class="campo" id="pd-${t.id}" type="date" name="dia" min="${f}" value="${t.fecha || sumar(f, 2)}" required><button class="go chico" type="submit">Pasar a ese día</button></form>` : ''}</li>`;
    }).join('');
    return `<section class="cd" id="ag-pend" aria-labelledby="t-pend"><h2 id="t-pend">Pendientes</h2>
      <p class="s nota">Sin prisa: con un toque pasan a hoy, a mañana o a otro día. Lo que no se hace vuelve aquí solo al acabar el día.</p>
      ${filas ? `<ul class="pends">${filas}</ul>` : '<p class="vacio">No hay nada en Pendientes.</p>'}</section>`;
  }

  function pintar() {
    const f = hoy();
    E.repasarDia(f);
    raiz.innerHTML = `<h1 class="sr">Agenda</h1><div class="agenda">
      <div class="ag-princ">${vistaMes(f)}${seccionPendientes(f)}</div>
      <div class="ag-lado">${detalleDia(ui.sel, f)}${seccionFichas(f)}</div></div>`;
  }

  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-a]');
    if (!b) return;
    const id = b.dataset.id, f = hoy();
    switch (b.dataset.a) {
      case 'nav':
        ui.ref = sumarMes(ui.ref, Number(b.dataset.n));
        ui.sel = ui.ref === primeroMes(f) ? f : ui.ref;
        pintar(); raiz.querySelector(`[data-a="nav"][data-n="${b.dataset.n}"]`)?.focus();
        break;
      case 'a-hoy': ui.ref = primeroMes(f); ui.sel = f; pintar(); raiz.querySelector('[data-a="sel"][aria-pressed="true"]')?.focus(); break;
      case 'sel':
        ui.sel = b.dataset.d;
        if (ui.sel.slice(0, 7) !== ui.ref.slice(0, 7)) ui.ref = primeroMes(ui.sel);
        pintar();
        raiz.querySelector(`[data-a="sel"][data-d="${ui.sel}"]`)?.focus({ preventScroll: true });
        // En el iPhone el día va justo debajo del mes: que se vea, sin perder el calendario.
        if (matchMedia('(max-width: 860px)').matches) raiz.querySelector('#ag-dia')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        break;
      case 'mf': E.alternarMiFecha(b.dataset.t, ui.sel); break; // sin aviso: pueden ser datos de salud
      case 'mf-fin': E.fijarFin(id, b.getAttribute('aria-pressed') === 'true' ? null : b.dataset.d); break;
      case 'hist': ui.hist = ui.hist === b.dataset.t ? null : b.dataset.t; pintar(); break;
      case 'tf-ver': E.verTipoFecha(b.dataset.t, !E.tipoFecha(b.dataset.t).visible); break;
      case 'p-mover': mover(id, b.dataset.f || null); break;
      case 'p-otro': ui.otro = ui.otro === id ? null : id; pintar(); raiz.querySelector(`#pd-${id}`)?.focus(); break;
      case 'p-borrar':
        if (ui.borrar === id) { ui.borrar = null; E.quitarTarea(id); } else { ui.borrar = id; pintar(); }
        break;
    }
    // Tras repintar, el foco vuelve al botón de Mis fechas que se ha tocado.
    if (b.dataset.a === 'mf' || b.dataset.a === 'mf-fin' || b.dataset.a === 'tf-ver' || b.dataset.a === 'hist') {
      raiz.querySelector(`[data-a="${b.dataset.a}"][data-t="${b.dataset.t || ''}"]${b.dataset.id ? `,[data-a="mf-fin"]` : ''}`)?.focus({ preventScroll: true });
    }
  });
  raiz.addEventListener('toggle', (e) => { if (e.target.id === 'ag-gestion') ui.gestion = e.target.open; }, true);
  raiz.addEventListener('submit', (e) => {
    const form = e.target.closest('form[data-a]');
    if (!form) return;
    e.preventDefault();
    const el = form.elements;
    switch (form.dataset.a) {
      case 'p-dia': mover(form.dataset.id, el.dia.value || null); break;
      case 'tf-nuevo': E.crearTipoFecha(el.nombre.value, el.icono.value, el.color.value); break;
    }
  });
  function mover(id, fecha) {
    const f = hoy();
    const antes = ui.otro;
    ui.otro = null; // antes de mover: al mover se repinta
    if (!E.moverTarea(id, fecha)) { ui.otro = antes; avisar('Ese día ya está completo. Sigue en Pendientes.'); return; }
    avisar(!fecha ? 'Queda en Pendientes, sin fecha.' : fecha === f ? 'Pasada a hoy.' : fecha === sumar(f, 1) ? 'Pasada a mañana.' : `Pasada al ${fechaCorta(fecha)}.`);
  }

  const quitar = E.alCambiar(() => { ui.borrar = null; pintar(); });
  const visible = () => { if (!document.hidden) pintar(); };
  document.addEventListener('visibilitychange', visible);
  pintar();
  return { destruir() { quitar(); document.removeEventListener('visibilitychange', visible); } };
}
