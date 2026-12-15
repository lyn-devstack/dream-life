import * as E from '../estado.js';
import { hoy, sumar, diasEntre, fechaLarga, fechaCorta } from '../util/fechas.js';

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };

export function montarHoy(raiz, { estilo }) {
  let estiloActual = estilo;
  // UI efímera: el temporizador y el aviso de bloque terminado.
  const ui = {
    timer: null, fin: null, tick: null, dlg: null, borrar: null,
    rutina: { abierta: false, noche: 'hoy' }, gestion: false,
  };

  raiz.innerHTML = `
    <div class="hoy">
      <div class="hoy-centro">
        <section class="hero" id="h-hero"></section>
        <section class="cd importante" id="h-imp" aria-label="Lo importante de hoy"></section>
        <div class="hoy-fila">
          <section class="cd" id="h-hab"></section>
          <section class="cd" id="h-fal"></section>
        </div>
      </div>
      <div class="hoy-der">
        <section class="cd" id="h-age"></section>
        <section class="cd" id="h-tar"></section>
      </div>
    </div>
    <dialog class="dialogo" id="h-dlg"></dialog>`;
  const $ = (id) => raiz.querySelector('#' + id);

  const D = () => E.datos();
  const fecha = () => hoy();
  // El hábito de la tarea importante, con el nombre que tenga en los datos (nunca escrito en el código).
  const nombreImp = () => E.habito(D().importante.habito)?.nombre || D().importante.titulo;

  // ---------- Cabecera ----------
  function pintarHero() {
    const d = D(), f = fecha();
    const meta = d.metas.filter((m) => !m.hecha && m.precision === 'dia' && m.fecha >= f).sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
    let cuenta = '';
    if (meta) {
      const n = diasEntre(f, meta.fecha);
      cuenta = `${esc(meta.nombre)}: ${n === 0 ? 'es hoy' : n === 1 ? 'es mañana' : `faltan ${n} días`}`;
    }
    const nom = E.nombre();
    const fr = E.fraseActual(f);
    const flores = (estiloActual.cabecera.flores || []).map((fl) => `<img src="${esc(fl.src)}" alt="" style="--x:${fl.x}%;--y:${fl.y}%;--h:${fl.alto}%;--g:${fl.giro}deg;z-index:${fl.z}">`).join('');
    // El menú discreto va al final de la frase, para no tocar el saludo.
    const menu = `<details class="menu-disc"><summary aria-label="Más opciones: frases y nombre"><span aria-hidden="true">⋯</span></summary>
        <div class="menu-lista"><button data-a="frases">Editar frases</button><button data-a="nombre-abrir">Mi nombre</button><button data-a="salir" data-solo-nube>Cerrar sesión</button></div></details>`;
    $('h-hero').innerHTML = `<div class="hero-txt"><h1>${esc(estiloActual.saludo)}${nom ? `, ${esc(nom)}` : ''}</h1>
      <div class="hero-frase">${fr ? `<span>${esc(fr.texto)}</span> ` : ''}${menu}</div>${cuenta ? `<p class="hero-cuenta">${cuenta}</p>` : ''}</div>
      <div class="hero-flores" aria-hidden="true"><div class="hero-zona">${flores}</div></div>`;
  }

  // ---------- Lo importante ----------
  function pintarImportante() {
    const d = D(), f = fecha(), imp = d.importante;
    const min = E.esMinimo(f);
    const r = E.registro(imp.habito, f);
    const bloque = min ? imp.minimo : imp.bloque;
    let cuerpo;
    if (ui.timer) {
      cuerpo = `<div class="imp-fila"><div><p class="k">Estudiando</p><p class="reloj" id="reloj" role="timer">${mmss(ui.timer.fin - Date.now())}</p></div>
        <button class="sec" data-a="parar">Parar</button></div>`;
    } else if (ui.fin) {
      cuerpo = `<div class="imp-fila"><div><p class="k">Bloque terminado</p><p class="h grande">${esc(nombreImp())} queda marcado: ${ui.fin.minutos} minutos guardados.</p></div>
        <div class="botones"><button class="go" data-a="empezar" data-min="${imp.bloque}">Otro bloque de ${imp.bloque} min</button><button class="sec" data-a="cerrar-fin">Por hoy basta</button></div></div>`;
    } else {
      const hecho = r?.hecho;
      cuerpo = `<div class="imp-fila"><div><p class="k">${min ? 'Hoy, versión mínima' : 'Lo importante de hoy'}</p>
        <p class="h grande">${min ? `${esc(imp.titulo)}, ${bloque} minutos` : esc(imp.titulo)}</p>
        ${hecho ? `<p class="s">✓ Hecho${r.minutos ? ` · ${r.minutos} minutos` : ''}</p>` : ''}</div>
        <div class="botones">${d.enlaces.plan
          ? `<a class="go" href="${esc(d.enlaces.plan)}" target="_blank" rel="noopener" data-a="empezar" data-min="${bloque}">Empezar a estudiar</a>`
          : `<button class="go" data-a="empezar" data-min="${bloque}">Empezar</button>`}
        ${d.enlaces.practica ? `<a class="enlace" href="${esc(d.enlaces.practica)}" target="_blank" rel="noopener">${esc(d.enlaces.practicaNombre || 'Practicar')}</a>` : ''}</div></div>`;
    }
    const minimo = `<div class="imp-pie">${
      min
        ? `<p class="s">${E.diaMinimoCumplido(f) ? '✓ Día cumplido en versión mínima.' : `Versión mínima: ${imp.minimo} minutos de ${esc(nombreImp())} y un hábito.`}</p><button class="enlace-btn" data-a="completo">Volver al día completo</button>`
        : `<button class="sec chico" data-a="minimo">Hoy no puedo con todo</button>`
    }</div>`;
    $('h-imp').innerHTML = cuerpo + minimo;
    iniciarTick();
  }

  function iniciarTick() {
    clearInterval(ui.tick);
    if (!ui.timer) return;
    ui.tick = setInterval(() => {
      if (!ui.timer) return;
      const resto = ui.timer.fin - Date.now();
      if (resto <= 0) return terminarBloque();
      const el = raiz.querySelector('#reloj');
      if (el) el.textContent = mmss(resto);
    }, 500);
  }
  function terminarBloque() {
    const { minutos } = ui.timer;
    clearInterval(ui.tick);
    ui.timer = null;
    ui.fin = { minutos };
    E.sumarMinutos(D().importante.habito, fecha(), minutos); // dispara el repintado
  }

  // ---------- Hábitos ----------
  // Círculo a la izquierda que se rellena con ✓ al marcar: deja claro que se puede tocar.
  const botonHabito = (h, hecho, semanaTxt, barra) => `<button class="hab-main" aria-pressed="${hecho}" data-a="alternar" data-h="${h.id}">
      <span class="hab-check" aria-hidden="true">${hecho ? '✓' : ''}</span>
      <span class="hab-cuerpo"><span class="hab-top"><b>${esc(h.nombre)}</b><span class="s">${semanaTxt}</span></span>${barra}</span></button>`;
  const nocheFecha = () => (ui.rutina.noche === 'ayer' ? sumar(fecha(), -1) : fecha());

  function tarjetaRutina(h, f, hecho, semanaTxt, barra) {
    let panel = '';
    if (ui.rutina.abierta) {
      const noche = nocheFecha(), rn = E.registro(h.id, noche) || {};
      const lista = (items, accion, marcados) => `<ul>${items.map((x) => `<li class="paso"><button class="marca" aria-pressed="${marcados.includes(x)}" aria-label="${esc(x)}" data-a="${accion}" data-h="${h.id}" data-p="${esc(x)}">${marcados.includes(x) ? '✓' : ''}</button><span>${esc(x)}</span></li>`).join('')}</ul>`;
      panel = `<div class="rutina-panel">
        <div class="chips" role="group" aria-label="Qué noche"><button class="chip" aria-pressed="${ui.rutina.noche === 'hoy'}" data-a="rutina-noche" data-n="hoy">Esta noche</button><button class="chip" aria-pressed="${ui.rutina.noche === 'ayer'}" data-a="rutina-noche" data-n="ayer">Anoche</button></div>
        <p class="k">Pasos</p>${lista(h.pasos, 'rutina-paso', rn.pasos || [])}
        <p class="k">Extras <span class="s">(no cuentan)</span></p>${lista(h.extras, 'rutina-extra', rn.extras || [])}
        <button class="${rn.hecho ? 'go' : 'sec'} chico" aria-pressed="${!!rn.hecho}" data-a="rutina-hecha" data-h="${h.id}">${rn.hecho ? '✓ Rutina marcada' : 'Marcar rutina'} · ${ui.rutina.noche === 'ayer' ? 'anoche' : 'esta noche'}</button></div>`;
    }
    return `<div class="hab ${hecho ? 'hecho' : ''}">${botonHabito(h, hecho, semanaTxt, barra)}
      <div class="chips"><button class="enlace-btn" aria-expanded="${ui.rutina.abierta}" data-a="rutina-abrir">${ui.rutina.abierta ? 'Cerrar pasos' : 'Ver pasos'}</button></div>${panel}</div>`;
  }

  function panelGestion(d) {
    const filas = d.habitos.map((h) => {
      const activo = h.activo !== false, esencial = h.id === d.importante.habito;
      return `<div class="fr-fila"><span class="g-nombre">${esc(h.nombre)}<span class="s"> · ${h.objetivo} por semana · ${activo ? 'Activo' : 'Pausado'}${esencial ? ' · es tu tarea importante' : ''}</span></span>
        <button class="sec chico" data-a="${activo ? 'pausar' : 'reactivar'}" data-h="${h.id}" ${esencial ? 'disabled' : ''}>${activo ? 'Pausar' : 'Reactivar'}</button></div>`;
    }).join('');
    return `<div class="gestion"><h3 class="k">Gestionar hábitos</h3><p class="s nota">Los pausados no salen en Hoy ni en las métricas. Su historial se conserva.</p>${filas}
      <form class="nueva" data-a="habito-nuevo"><label class="sr" for="hn">Nombre del hábito nuevo</label><input id="hn" name="texto" maxlength="60" placeholder="Hábito nuevo" autocomplete="off">
        <label class="sr" for="ho">Días por semana</label><input id="ho" name="obj" class="num" type="number" min="1" max="7" value="5" inputmode="numeric"><button class="sec" type="submit">Crear</button></form></div>`;
  }

  function pintarHabitos() {
    const d = D(), f = fecha(), min = E.esMinimo(f);
    const tarjetas = E.habitosActivos().map((h) => {
      const r = E.registro(h.id, f), hecho = !!r?.hecho;
      const obj = E.objetivoSemana(h.id, f), hechos = E.diasHechos(h.id, f);
      const pct = Math.min(100, (hechos / obj) * 100);
      const semanaTxt = `${hechos} de ${obj} esta semana`;
      const barra = `<em class="barra"><i style="width:${pct}%"></i></em>`;
      if (h.tipo === 'rutina') return tarjetaRutina(h, f, hecho, semanaTxt, barra);
      if (h.tipo === 'agua') {
        const v = r?.vasos || 0, tope = d.ajustes.vasosDia;
        const vasos = Array.from({ length: tope }, (_, i) => `<span class="vaso${i < v ? ' lleno' : ''}"></span>`).join('');
        return `<div class="hab ${hecho ? 'hecho' : ''}"><div class="hab-top"><b>${esc(h.nombre)}</b><span class="s">${hecho ? '✓ ' : ''}${semanaTxt}</span></div>
          <div class="vasos" aria-hidden="true">${vasos}</div>
          <div class="hab-fila"><span class="s">${v} de ${tope} vasos hoy</span><span class="botones"><button class="sec chico" data-a="vaso-" data-h="${h.id}" ${v ? '' : 'disabled'}>Deshacer</button><button class="go chico" data-a="vaso+" data-h="${h.id}">+ vaso</button></span></div>${barra}</div>`;
      }
      let extra = '';
      if (hecho && h.tipo === 'estudio') {
        extra = `<div class="chips" role="group" aria-label="Minutos (opcional)">${[10, 25, 50].map((m) => `<button class="chip" aria-pressed="${r.minutos === m}" data-a="min" data-h="${h.id}" data-m="${m}">${m} min</button>`).join('')}</div>`;
      } else if (hecho && h.tipo === 'ejercicio') {
        extra = `<div class="chips" role="group" aria-label="Tipo (opcional)">${d.tiposEjercicio.map((t) => `<button class="chip" aria-pressed="${!!r.tipos?.includes(t)}" data-a="tipo" data-h="${h.id}" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>`;
      }
      return `<div class="hab ${hecho ? 'hecho' : ''}">${botonHabito(h, hecho, semanaTxt, barra)}${extra}</div>`;
    }).join('');
    $('h-hab').innerHTML = `<h2>Mis hábitos</h2>${min ? `<p class="s nota">Hoy basta con ${esc(nombreImp())} y un hábito.</p>` : ''}
      ${tarjetas ? `<div class="habitos">${tarjetas}</div>` : '<p class="vacio">No hay hábitos activos.</p>'}
      <div class="frase-pie"><button class="enlace-btn" aria-expanded="${ui.gestion}" data-a="gestion">${ui.gestion ? 'Cerrar' : 'Gestionar hábitos'}</button></div>${ui.gestion ? panelGestion(d) : ''}`;
  }

  // ---------- Otras tareas y cosas rápidas (se añaden con el + del menú) ----------
  function pintarTareas() {
    const f = fecha();
    const fila = (t) => `<li class="tarea ${t.hecha ? 'hecha' : ''}"><button class="marca" aria-pressed="${t.hecha}" aria-label="${t.hecha ? 'Desmarcar' : 'Marcar'}: ${esc(t.texto)}" data-a="tarea" data-id="${t.id}">${t.hecha ? '✓' : ''}</button><span>${esc(t.texto)}</span>${t.hecha ? '' : `<button class="quitar" aria-label="Devolver a Pendientes: ${esc(t.texto)}" title="Devolver a Pendientes" data-a="a-pendientes" data-id="${t.id}">↩</button>`}</li>`;
    const ts = E.tareasDe(f), rs = E.rapidasDe(f);
    $('h-tar').innerHTML = `<h2>Otras tareas de hoy</h2>
      ${ts.length ? `<ul class="tareas">${ts.map(fila).join('')}</ul>` : '<p class="s">Opcional. Con la importante, hasta 3 al día.</p>'}
      <h3 class="k sub">Cosas rápidas <span class="s">(${rs.length} de ${E.MAX_RAPIDAS})</span></h3>
      ${rs.length ? `<ul class="tareas">${rs.map(fila).join('')}</ul>` : '<p class="s">Cosas de un momento. Se añaden con el +.</p>'}
      <p class="tar-pie"><a class="enlace" href="#agenda">Ver Pendientes</a></p>`;
  }

  // ---------- Agenda de hoy ----------
  function pintarAgenda() {
    const d = D(), f = fecha();
    const orden = (a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || ''));
    const deHoy = d.citas.filter((c) => c.fecha === f).sort(orden);
    const proximas = [
      ...d.citas.filter((c) => c.fecha > f).map((c) => ({ fecha: c.fecha, hora: c.hora, titulo: c.titulo })),
      ...d.metas.filter((m) => !m.hecha && m.precision === 'dia' && m.fecha > f).map((m) => ({ fecha: m.fecha, hora: m.hora, titulo: m.nombre })),
    ].sort(orden).slice(0, 3);
    const fila = (c, hoyMismo) => `<div class="ag"><p class="k">${hoyMismo ? '' : `${esc(fechaCorta(c.fecha))}${c.hora ? ', ' : ''}`}${c.hora || (hoyMismo ? 'Todo el día' : '')}</p><p>${esc(c.titulo)}</p></div>`;
    $('h-age').innerHTML = `<h2>Mi agenda de hoy</h2><p class="s">${esc(fechaLarga(f))}</p>
      ${deHoy.length ? deHoy.map((c) => fila(c, true)).join('') : '<p class="vacio">Hoy no tienes citas.</p>'}
      ${proximas.length ? `<p class="k sub">Próximamente</p>${proximas.map((c) => fila(c, false)).join('')}` : ''}`;
  }

  // ---------- Lo que me falta esta semana ----------
  function pintarFalta() {
    const d = D(), f = fecha();
    const faltan = E.habitosActivos().map((h) => ({ h, n: E.objetivoSemana(h.id, f) - E.diasHechos(h.id, f) })).filter((x) => x.n > 0);
    $('h-fal').innerHTML = `<h2>Lo que me falta esta semana</h2><p class="s">Empieza de cero cada lunes.</p>
      ${faltan.length ? `<ul class="falta">${faltan.map((x) => `<li><span>${esc(x.h.nombre)}</span><b>${plural(x.n, 'día', 'días')}</b></li>`).join('')}</ul>` : '<p class="vacio">Nada pendiente esta semana.</p>'}`;
  }

  // ---------- Diálogo: editar frases y cambiar el nombre ----------
  const dlg = () => $('h-dlg');
  const NOMBRES = { empezar: 'Para empezar el día', pereza: 'Para los días de pereza', terminar: 'Al terminar el bloque' };
  function pintarDialogo() {
    const d = D();
    if (ui.dlg === 'frases') {
      const grupos = E.GRUPOS.map((g) => `<div class="fr-grupo"><h3 class="k">${NOMBRES[g]}</h3>
        ${d.frases[g].map((f) => `<div class="fr-fila"><label class="sr" for="in-${f.id}">Frase</label>
          <input id="in-${f.id}" value="${esc(f.texto)}" maxlength="200" data-a="frase-editar" data-id="${f.id}" autocomplete="off">
          <button class="${ui.borrar === f.id ? 'go' : 'sec'} chico" data-a="frase-borrar" data-id="${f.id}">${ui.borrar === f.id ? '¿Borrar?' : 'Borrar'}</button></div>`).join('')}
        <form class="nueva" data-a="frase-nueva" data-g="${g}"><label class="sr" for="nf-${g}">Nueva frase: ${NOMBRES[g]}</label><input id="nf-${g}" name="texto" maxlength="200" placeholder="Añadir una frase" autocomplete="off"><button class="sec" type="submit">Añadir</button></form></div>`).join('');
      dlg().innerHTML = `<h2>Mis frases</h2><p class="s nota">Se cambian al salir del campo o con Intro. Dentro de cada grupo no se repite ninguna hasta que han salido todas.</p>${grupos}
        <div class="frase-pie"><button class="go" data-a="dlg-cerrar">Listo</button></div>`;
    } else if (ui.dlg === 'nombre') {
      dlg().innerHTML = `<h2>Mi nombre</h2><p class="s nota">Aparece en el saludo.</p>
        <form class="nueva" data-a="nombre"><label class="sr" for="nom">Mi nombre</label><input id="nom" name="texto" maxlength="40" value="${esc(E.nombre())}" autocomplete="given-name">
          <button class="go" type="submit">Guardar</button><button class="sec" type="button" data-a="dlg-cerrar">Cancelar</button></form>`;
    }
  }
  function abrirDialogo(que) {
    ui.dlg = que; ui.borrar = null; pintarDialogo();
    if (!dlg().open) dlg().showModal();
  }
  dlg().addEventListener('close', () => { ui.dlg = null; ui.borrar = null; });

  function pintarTodo() { E.repasarDia(fecha()); pintarHero(); pintarImportante(); pintarHabitos(); pintarTareas(); pintarAgenda(); pintarFalta(); if (ui.dlg) pintarDialogo(); }

  // ---------- Acciones (un toque) ----------
  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]');
    if (!b || b.tagName === 'FORM') return;
    const a = b.dataset.a, f = fecha(), h = b.dataset.h;
    switch (a) {
      case 'alternar': E.alternar(h, f); break;
      case 'vaso+': E.vaso(h, f, 1); break;
      case 'vaso-': E.vaso(h, f, -1); break;
      case 'min': E.fijarMinutos(h, f, Number(b.dataset.m)); break;
      case 'tipo': E.tipoEjercicio(h, f, b.dataset.t); break;
      case 'tarea': E.alternarTarea(b.dataset.id); break;
      case 'a-pendientes': E.moverTarea(b.dataset.id, null); break;
      case 'minimo': E.fijarMinimo(f, true); break;
      case 'completo': E.fijarMinimo(f, false); break;
      case 'empezar': // el enlace se abre solo; aquí arranca el temporizador
        ui.fin = null;
        ui.timer = { fin: Date.now() + Number(b.dataset.min) * 60000, minutos: Number(b.dataset.min) };
        pintarImportante();
        break;
      case 'parar': ui.timer = null; clearInterval(ui.tick); pintarImportante(); break;
      case 'frases': b.closest('details')?.removeAttribute('open'); abrirDialogo('frases'); break;
      case 'nombre-abrir': b.closest('details')?.removeAttribute('open'); abrirDialogo('nombre'); break;
      case 'dlg-cerrar': dlg().close(); break;
      case 'salir': b.closest('details')?.removeAttribute('open'); document.dispatchEvent(new CustomEvent('dream-life:salir')); break;
      case 'frase-borrar':
        if (ui.borrar === b.dataset.id) { ui.borrar = null; E.borrarFrase(b.dataset.id); } // segundo toque: borra
        else { ui.borrar = b.dataset.id; pintarDialogo(); }
        break;
      case 'gestion': ui.gestion = !ui.gestion; pintarHabitos(); break;
      case 'pausar': E.pausarHabito(h, true); break;
      case 'reactivar': E.pausarHabito(h, false); break;
      case 'rutina-abrir': ui.rutina.abierta = !ui.rutina.abierta; pintarHabitos(); break;
      case 'rutina-noche': ui.rutina.noche = b.dataset.n; pintarHabitos(); break;
      case 'rutina-paso': E.pasoRutina(h, nocheFecha(), b.dataset.p); break;
      case 'rutina-extra': E.extraRutina(h, nocheFecha(), b.dataset.p); break;
      case 'rutina-hecha': E.alternar(h, nocheFecha()); break;
      case 'cerrar-fin': ui.fin = null; pintarImportante(); break;
    }
  });
  raiz.addEventListener('submit', (e) => {
    const form = e.target.closest('form[data-a]');
    if (!form) return;
    e.preventDefault();
    const texto = (form.elements.texto || form.querySelector('input')).value;
    const a = form.dataset.a;
    if (a === 'frase-nueva') E.anadirFrase(form.dataset.g, texto);
    else if (a === 'nombre') { E.fijarNombre(texto); dlg().close(); }
    else if (a === 'habito-nuevo') E.crearHabito(texto, form.elements.obj.value);
  });
  raiz.addEventListener('change', (e) => {
    const i = e.target.closest('input[data-a="frase-editar"]');
    if (!i) return;
    if (!E.editarFrase(i.dataset.id, i.value)) pintarDialogo(); // vacío: se deja como estaba
  });

  // Al cambiar los datos, se pintan solo las zonas afectadas por un toque.
  const quitar = E.alCambiar(() => { ui.borrar = null; pintarTodo(); });
  // Al volver a la pestaña (p. ej. después de medianoche), se recalcula el día.
  const visible = () => { if (!document.hidden) pintarTodo(); };
  document.addEventListener('visibilitychange', visible);

  pintarTodo();
  return {
    cambiarEstilo(nuevo) { estiloActual = nuevo; pintarHero(); },
    destruir() { quitar(); clearInterval(ui.tick); document.removeEventListener('visibilitychange', visible); },
  };
}
