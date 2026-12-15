import * as E from '../estado.js';
import { hoy, sumar, lunes, semana, fechaLarga, fechaCorta, fechaMini } from '../util/fechas.js';
import { avisar } from './anadir.js';

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LETRAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const DIAS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
const mesFmt = new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', month: 'long', year: 'numeric' });
const mesDe = (iso) => mesFmt.format(new Date(iso + 'T00:00:00Z'));
const primeroMes = (iso) => iso.slice(0, 8) + '01';
function sumarMes(iso, n) {
  let [y, m] = iso.split('-').map(Number);
  m += n; y += Math.floor((m - 1) / 12); m = (((m - 1) % 12) + 12) % 12 + 1;
  return `${y}-${String(m).padStart(2, '0')}-01`;
}
const haceDias = (n) => (n === 0 ? 'hoy' : n === 1 ? 'ayer' : `hace ${n} días`);
const VISTAS = [['dia', 'Hoy'], ['semana', 'Semana'], ['mes', 'Mes']];

export function montarAgenda(raiz) {
  const f0 = hoy();
  const ui = { vista: 'semana', ref: f0, sel: f0, otro: null, borrar: null, ficha: null };

  // Lo apuntado de los tipos visibles, con su tipo.
  const misFechas = (d) => E.misFechasDe(d).map((x) => ({ x, t: E.tipoFecha(x.tipo) })).filter((o) => o.t?.visible);
  const iconos = (d) => misFechas(d).map(({ x, t }) => `<span class="mf-ico${x.fecha === d ? '' : ' tenue'}" style="--tc:${t.color}" title="${esc(t.nombre)}">${esc(t.icono)}</span>`).join('');

  // ---------- Barra: vista y navegación ----------
  function barra(f) {
    let titulo, enPeriodo;
    if (ui.vista === 'dia') { titulo = fechaLarga(ui.ref); enPeriodo = ui.ref === f; }
    else if (ui.vista === 'semana') { const l = lunes(ui.ref); titulo = `Semana del ${fechaMini(l)} al ${fechaMini(sumar(l, 6))}`; enPeriodo = l === lunes(f); }
    else { titulo = mesDe(ui.ref); enPeriodo = primeroMes(ui.ref) === primeroMes(f); }
    return `<div class="ag-barra">
      <div class="chips" role="group" aria-label="Vista">${VISTAS.map(([v, n]) => `<button class="chip" aria-pressed="${ui.vista === v}" data-a="vista" data-v="${v}">${n}</button>`).join('')}</div>
      <div class="ag-nav"><button class="sec redondo" data-a="nav" data-n="-1" aria-label="Anterior">‹</button>
        <h2 class="ag-titulo" aria-live="polite">${esc(titulo)}</h2>
        <button class="sec redondo" data-a="nav" data-n="1" aria-label="Siguiente">›</button></div>
      ${enPeriodo ? '' : '<button class="enlace-btn" data-a="a-hoy">Volver a hoy</button>'}</div>`;
  }

  // ---------- Semana ----------
  function vistaSemana(f) {
    const cols = semana(ui.ref).map((d, i) => {
      const citas = E.citasDe(d).map((c) => `<li class="it-cita"><span class="k">${c.hora || 'Todo el día'}</span> ${esc(c.titulo)}</li>`).join('');
      const metas = E.metasDe(d).map((m) => `<li class="it-meta">★ ${esc(m.nombre)}</li>`).join('');
      const nt = E.tareasDe(d).length + E.rapidasDe(d).length;
      return `<div class="sem-dia${d === f ? ' hoy' : ''}${d === ui.sel ? ' sel' : ''}">
        <button class="sem-cab" data-a="sel" data-d="${d}" aria-pressed="${d === ui.sel}" aria-label="${esc(fechaLarga(d))}"><span>${DIAS[i]}</span><b>${Number(d.slice(8))}</b></button>
        <div class="mf-fila">${iconos(d)}</div>
        <ul>${metas}${citas}${nt ? `<li class="s">${nt === 1 ? '1 tarea' : `${nt} tareas`}</li>` : ''}</ul></div>`;
    }).join('');
    return `<div class="sem">${cols}</div>`;
  }

  // ---------- Mes ----------
  function vistaMes(f) {
    const ini = lunes(primeroMes(ui.ref)), mes = ui.ref.slice(0, 7);
    const fin = sumar(lunes(sumar(sumarMes(ui.ref, 1), -1)), 6);
    const celdas = [];
    for (let d = ini; d <= fin; d = sumar(d, 1)) {
      const citas = E.citasDe(d), metas = E.metasDe(d);
      const txt = [...metas.map((m) => `★ ${esc(m.nombre)}`), ...citas.map((c) => `${c.hora ? c.hora + ' ' : ''}${esc(c.titulo)}`)];
      const desc = [fechaLarga(d), ...metas.map((m) => m.nombre), ...citas.map((c) => c.titulo), ...misFechas(d).filter(({ x }) => x.fecha === d).map(({ t }) => t.nombre)].join('. ');
      celdas.push(`<button class="mes-dia${d.slice(0, 7) === mes ? '' : ' fuera'}${d === f ? ' hoy' : ''}${d === ui.sel ? ' sel' : ''}" data-a="sel" data-d="${d}" aria-pressed="${d === ui.sel}" aria-label="${esc(desc)}">
        <b>${Number(d.slice(8))}</b><span class="mf-fila">${iconos(d)}</span>
        <span class="mes-txt">${txt.slice(0, 2).map((t) => `<span>${t}</span>`).join('')}${txt.length > 2 ? `<span class="s">+${txt.length - 2}</span>` : ''}</span>
        ${txt.length ? `<span class="punto" aria-hidden="true"></span>` : ''}</button>`);
    }
    return `<div class="mes"><div class="mes-cab" aria-hidden="true">${LETRAS.map((l) => `<span>${l}</span>`).join('')}</div><div class="mes-rejilla">${celdas.join('')}</div></div>`;
  }

  // ---------- Detalle de un día: lo que hay y qué se puede apuntar ----------
  function detalleDia(d, f) {
    const items = [];
    for (const m of E.metasDe(d)) items.push(`<li class="ag-it"><span class="k">Meta</span><b>★ ${esc(m.nombre)}${m.hora ? `, ${m.hora}` : ''}</b></li>`);
    for (const c of E.citasDe(d)) {
      items.push(`<li class="ag-it"><span class="k">${c.hora || 'Todo el día'}</span><b>${esc(c.titulo)}</b>
        ${c.lugar ? `<span class="s">${esc(c.lugar)}</span>` : ''}${c.nota ? `<span class="s">${esc(c.nota)}</span>` : ''}
        <button class="${ui.borrar === c.id ? 'go' : 'enlace-btn'} chico borrar-cita" data-a="cita-borrar" data-id="${c.id}" aria-label="${ui.borrar === c.id ? '¿Borrar?' : 'Borrar cita'}: ${esc(c.titulo)}">${ui.borrar === c.id ? '¿Borrar?' : 'Borrar'}</button></li>`);
    }
    for (const t of [...E.tareasDe(d), ...E.rapidasDe(d)]) items.push(`<li class="ag-it"><span class="k">${t.rapida ? 'Cosa rápida' : 'Tarea'}</span><b>${t.hecha ? '✓ ' : ''}${esc(t.texto)}</b></li>`);
    for (const { x, t } of misFechas(d)) {
      const extra = t.regla ? (x.fecha === d ? (x.fin ? ` · primer día, hasta el ${fechaMini(x.fin)}` : ' · primer día') : ' · en curso') : '';
      items.push(`<li class="ag-it"><span class="k">Mis fechas</span><b><span class="mf-ico" style="--tc:${t.color}" aria-hidden="true">${esc(t.icono)}</span> ${esc(t.nombre)}${extra}</b></li>`);
    }
    const visibles = E.tiposFecha().filter((t) => t.visible);
    const chips = visibles.map((t) => {
      const on = E.registrosDe(t.id).some((x) => x.fecha === d);
      return `<button class="chip mf-chip" aria-pressed="${on}" data-a="mf" data-t="${t.id}" style="--tc:${t.color}"><span aria-hidden="true">${esc(t.icono)}</span> ${esc(t.nombre)}${t.regla ? ': primer día' : ''}</button>`;
    });
    const regla = visibles.find((t) => t.regla);
    if (regla && !E.registrosDe(regla.id).some((x) => x.fecha === d)) {
      const ab = E.reglaAbierta(regla.id, d);
      if (ab) chips.push(`<button class="chip mf-chip" aria-pressed="${ab.fin === d}" data-a="mf-fin" data-id="${ab.id}" data-d="${d}" style="--tc:${regla.color}"><span aria-hidden="true">${esc(regla.icono)}</span> ${esc(regla.nombre)}: último día</button>`);
    }
    const principal = ui.vista === 'dia';
    return `<section class="cd ag-dia" id="ag-dia" aria-labelledby="t-dia">
      ${principal ? '' : `<h2 id="t-dia">${esc(fechaLarga(d))}${d === f ? ' <span class="s">· hoy</span>' : ''}</h2>`}
      ${principal ? '<h2 id="t-dia" class="sr">Este día</h2>' : ''}
      ${items.length ? `<ul class="ag-lista">${items.join('')}</ul>` : '<p class="vacio">Nada apuntado este día.</p>'}
      <h3 class="k sub">Apuntar en Mis fechas</h3>
      ${chips.length ? `<div class="chips sin-pad">${chips.join('')}</div>` : '<p class="s">Todos los tipos están ocultos.</p>'}
      <h3 class="k sub">Añadir cita</h3>
      <form class="cita-form" data-a="cita">
        <label class="sr" for="ct-t">Título</label><input class="campo" id="ct-t" name="titulo" maxlength="80" placeholder="Título" autocomplete="off" required>
        <div class="fila-in"><label class="sr" for="ct-d">Día</label><input class="campo" id="ct-d" type="date" name="fecha" value="${d}" required>
          <label class="sr" for="ct-h">Hora (vacía: todo el día)</label><input class="campo" id="ct-h" type="time" name="hora" title="Vacía: todo el día"></div>
        <details class="mas-det"><summary>Lugar y nota (opcional)</summary>
          <label class="sr" for="ct-l">Lugar</label><input class="campo" id="ct-l" name="lugar" maxlength="80" placeholder="Lugar" autocomplete="off">
          <label class="sr" for="ct-n">Nota</label><input class="campo" id="ct-n" name="nota" maxlength="200" placeholder="Nota" autocomplete="off"></details>
        <p class="s">Sin hora, la cita es de todo el día.</p>
        <div class="botones"><button class="go" type="submit">Guardar cita</button></div></form></section>`;
  }

  // ---------- Mis fechas: tipos, fichas y tipo nuevo ----------
  function seccionMisFechas(f) {
    const filas = E.tiposFecha().map((t) => {
      const fi = E.fichaFecha(t.id, f), abierta = ui.ficha === t.id;
      let ficha = '';
      if (abierta) {
        const hist = fi.historial.slice(0, 12).map((x) => `<li>${esc(fechaCorta(x.fecha))}${x.fin ? ` – ${esc(fechaMini(x.fin))}` : ''}</li>`).join('');
        const cada = fi.media ? `cada unos ${fi.media} días` : t.regla ? 'se calcula a partir de 3 ciclos' : 'se calcula a partir de 3 registros';
        ficha = `<div class="ficha"><dl>
          <dt>Última vez</dt><dd>${fi.ultima ? `${esc(fechaCorta(fi.ultima.fecha))} (${haceDias(fi.dias)})` : 'Aún no hay registros'}</dd>
          <dt>${t.regla ? 'Ciclo' : 'Suele ser'}</dt><dd>${cada}</dd>
          ${t.regla && fi.siguiente ? `<dt>Siguiente</dt><dd>fecha aproximada: ${esc(fechaCorta(fi.siguiente))}</dd>` : ''}</dl>
          ${hist ? `<p class="k">Historial</p><ul class="hist">${hist}</ul>` : ''}</div>`;
      }
      return `<li class="tipo-f"><div class="tf-fila"><span class="mf-ico grande" style="--tc:${t.color}" aria-hidden="true">${esc(t.icono)}</span>
          <span class="tf-nom"><b>${esc(t.nombre)}</b><span class="s">${fi.ultima ? `Última: ${esc(fechaMini(fi.ultima.fecha))}, ${haceDias(fi.dias)}` : 'Sin registros'}</span></span>
          <button class="sec chico" data-a="tf-ficha" data-t="${t.id}" aria-expanded="${abierta}">${abierta ? 'Cerrar' : 'Ficha'}</button>
          <button class="enlace-btn" data-a="tf-ver" data-t="${t.id}" aria-pressed="${!t.visible}">${t.visible ? 'Ocultar' : 'Mostrar'}</button></div>${ficha}</li>`;
    }).join('');
    return `<section class="cd" id="ag-mf" aria-labelledby="t-mf"><h2 id="t-mf">Mis fechas</h2>
      <p class="s nota">Para llevar la cuenta, no son tareas ni cuentan en ninguna métrica. Se apuntan tocando un día del calendario, también días pasados.</p>
      <ul class="tipos-f">${filas}</ul>
      <details class="mas-det"><summary>Nuevo tipo</summary>
        <form class="nueva" data-a="tf-nuevo"><label class="sr" for="tf-n">Nombre</label><input class="campo" id="tf-n" name="nombre" maxlength="30" placeholder="Nombre (p. ej. Peluquería)" autocomplete="off" required>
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
    const dia = ui.vista === 'dia';
    const vista = dia ? detalleDia(ui.ref, f) : `<section class="cd ag-vista">${ui.vista === 'semana' ? vistaSemana(f) : vistaMes(f)}</section>`;
    raiz.innerHTML = `${barra(f)}<div class="agenda">
      <div class="ag-princ">${vista}${seccionPendientes(f)}</div>
      <div class="ag-lado">${dia ? '' : detalleDia(ui.sel, f)}${seccionMisFechas(f)}</div></div>`;
  }

  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-a]');
    if (!b) return;
    const id = b.dataset.id, f = hoy();
    switch (b.dataset.a) {
      case 'vista': ui.vista = b.dataset.v; if (ui.vista === 'dia') ui.ref = ui.sel; pintar(); break;
      case 'nav': {
        const n = Number(b.dataset.n);
        ui.ref = ui.vista === 'dia' ? sumar(ui.ref, n) : ui.vista === 'semana' ? sumar(ui.ref, 7 * n) : sumarMes(ui.ref, n);
        ui.sel = ui.vista === 'mes' ? (primeroMes(ui.ref) === primeroMes(f) ? f : ui.ref) : ui.vista === 'semana' ? (lunes(ui.ref) === lunes(f) ? f : lunes(ui.ref)) : ui.ref;
        pintar(); break;
      }
      case 'a-hoy': ui.ref = ui.sel = f; pintar(); break;
      case 'sel':
        ui.sel = b.dataset.d;
        if (ui.vista === 'mes' && ui.sel.slice(0, 7) !== ui.ref.slice(0, 7)) ui.ref = ui.sel;
        pintar();
        raiz.querySelector(`[data-a="sel"][data-d="${ui.sel}"]`)?.focus();
        if (matchMedia('(max-width: 860px)').matches) raiz.querySelector('#ag-dia')?.scrollIntoView({ block: 'start' });
        break;
      case 'mf': E.alternarMiFecha(b.dataset.t, ui.vista === 'dia' ? ui.ref : ui.sel); break; // sin aviso: pueden ser datos de salud
      case 'mf-fin': { const d = b.dataset.d; E.fijarFin(id, b.getAttribute('aria-pressed') === 'true' ? null : d); break; }
      case 'cita-borrar':
        if (ui.borrar === id) { ui.borrar = null; E.borrarCita(id); } else { ui.borrar = id; pintar(); }
        break;
      case 'tf-ficha': ui.ficha = ui.ficha === b.dataset.t ? null : b.dataset.t; pintar(); break;
      case 'tf-ver': E.verTipoFecha(b.dataset.t, !E.tipoFecha(b.dataset.t).visible); break;
      case 'p-mover': mover(id, b.dataset.f || null); break;
      case 'p-otro': ui.otro = ui.otro === id ? null : id; pintar(); raiz.querySelector(`#pd-${id}`)?.focus(); break;
      case 'p-borrar':
        if (ui.borrar === id) { ui.borrar = null; E.quitarTarea(id); } else { ui.borrar = id; pintar(); }
        break;
    }
  });
  raiz.addEventListener('submit', (e) => {
    const form = e.target.closest('form[data-a]');
    if (!form) return;
    e.preventDefault();
    const el = form.elements;
    switch (form.dataset.a) {
      case 'p-dia': mover(form.dataset.id, el.dia.value || null); break;
      case 'cita':
        if (E.anadirCita({ titulo: el.titulo.value, fecha: el.fecha.value, hora: el.hora.value, lugar: el.lugar.value, nota: el.nota.value })) {
          avisar(`Cita guardada: ${fechaCorta(el.fecha.value)}${el.hora.value ? `, ${el.hora.value}` : ', todo el día'}.`);
        }
        break;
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
