import * as E from '../estado.js';
import { hoy, diasEntre, fechaDiaMes } from '../util/fechas.js';
import { avisar } from './anadir.js';

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mesAnio = new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', month: 'long', year: 'numeric' });
const COLUMNAS = [['ahora', 'Ahora'], ['despues', 'Después'], ['hecho', 'Hecho']];

function textoMeta(m, f) {
  if (m.precision === 'mes') {
    const [y, mo] = m.fecha.split('-').map(Number), [fy, fm] = f.split('-').map(Number);
    const n = (y - fy) * 12 + (mo - fm);
    return { cuando: mesAnio.format(new Date(Date.UTC(y, mo - 1, 1))), resto: n <= 0 ? 'este mes' : n === 1 ? 'falta 1 mes' : `faltan ${n} meses` };
  }
  const n = diasEntre(f, m.fecha);
  return { cuando: `${fechaDiaMes(m.fecha)}${m.hora ? `, ${m.hora}` : ''}`, resto: n < 0 ? 'ya pasó' : n === 0 ? 'es hoy' : n === 1 ? 'falta 1 día' : `faltan ${n} días` };
}

// Formulario de meta: para crear (m vacío) o editar.
function formMeta(m, f) {
  const id = m?.id || 'nueva', mes = m?.precision === 'mes';
  return `<form class="meta-form" data-a="${m ? 'meta-editar' : 'meta-nueva'}" data-id="${m?.id || ''}">
    <label class="sr" for="mn-${id}">Nombre de la meta</label><input class="campo" id="mn-${id}" name="nombre" maxlength="100" placeholder="Nombre de la meta" value="${esc(m?.nombre || '')}" autocomplete="off" required>
    <fieldset class="tipo"><legend class="sr">Precisión</legend>
      <label class="chip-r"><input type="radio" name="precision" value="dia" ${mes ? '' : 'checked'}><span>Con día</span></label>
      <label class="chip-r"><input type="radio" name="precision" value="mes" ${mes ? 'checked' : ''}><span>Solo mes y año</span></label></fieldset>
    <div class="fila-in">
      <label class="sr" for="md-${id}">Día</label><input class="campo" id="md-${id}" type="date" name="dia" value="${!mes && m ? m.fecha : ''}" min="${m ? '' : f}" ${mes ? 'hidden' : ''}>
      <label class="sr" for="mh-${id}">Hora (opcional)</label><input class="campo" id="mh-${id}" type="time" name="hora" value="${m?.hora || ''}" title="Hora (opcional)" ${mes ? 'hidden' : ''}>
      <label class="sr" for="mm-${id}">Mes</label><input class="campo" id="mm-${id}" type="month" name="mes" value="${mes ? m.fecha.slice(0, 7) : ''}" ${mes ? '' : 'hidden'}></div>
    <div class="botones"><button class="go chico" type="submit">${m ? 'Guardar' : 'Crear meta'}</button>${m ? '<button class="sec chico" type="button" data-a="meta-cancelar">Cancelar</button>' : ''}</div></form>`;
}

export function montarMetas(raiz) {
  const ui = { borrar: null, aviso: null, editar: null, nueva: false };

  function pintar() {
    const D = E.datos(), f = hoy();
    const enCamino = D.camino?.meta;
    const metas = D.metas.filter((m) => !m.hecha).sort((a, b) => a.fecha.localeCompare(b.fecha)).map((m) => {
      if (ui.editar === m.id) return `<li class="meta editando">${formMeta(m, f)}</li>`;
      const t = textoMeta(m, f);
      const camino = m.precision !== 'dia' ? '' : m.id === enCamino
        ? '<span class="etiq">En Mi camino</span>'
        : `<button class="enlace-btn" data-a="meta-camino" data-id="${m.id}">Poner en Mi camino</button>`;
      return `<li class="meta"><div class="meta-fila"><span><b>${esc(m.nombre)}</b><span class="s">${esc(t.cuando)}</span></span><span class="resto">${t.resto}</span></div>
        <div class="botones"><button class="sec chico" data-a="meta-hecha" data-id="${m.id}">Conseguida ✓</button>
          <button class="sec chico" data-a="meta-edit" data-id="${m.id}">Editar</button>
          <button class="${ui.borrar === m.id ? 'go' : 'enlace-btn'} chico" data-a="meta-borrar" data-id="${m.id}">${ui.borrar === m.id ? '¿Borrar?' : 'Borrar'}</button>${camino}</div></li>`;
    }).join('');
    const hechas = D.metas.filter((m) => m.hecha).sort((a, b) => (b.hechaEl || '').localeCompare(a.hechaEl || '')).map((m) =>
      `<li class="meta hecha"><div class="meta-fila"><span><b>✓ ${esc(m.nombre)}</b><span class="s">${m.hechaEl ? `Conseguida el ${esc(fechaDiaMes(m.hechaEl))}` : 'Conseguida'}</span></span>
        <button class="enlace-btn" data-a="meta-reabrir" data-id="${m.id}">Volver a activa</button></div></li>`).join('');

    const hayAhora = E.proyectosDe('ahora').length > 0;
    const cols = COLUMNAS.map(([id, nombre]) => {
      const ps = E.proyectosDe(id).map((p) => `<li class="proyecto"><p>${esc(p.nombre)}</p><div class="botones">${
        COLUMNAS.filter(([c]) => c !== id).map(([c, n]) => `<button class="sec chico" data-a="mover" data-id="${p.id}" data-c="${c}">${c === 'hecho' ? 'Hecho' : `A ${n}`}</button>`).join('')
      }</div></li>`).join('');
      return `<div class="col-proy"><h3 class="k">${nombre}${id === 'ahora' ? ' <span class="s">(solo uno)</span>' : ''}</h3><ul>${ps || '<li class="vacio">Vacío</li>'}</ul></div>`;
    }).join('');

    const lleno = !E.hayHuecoTarea(f);
    const ideas = D.ideas.map((i) => `<li class="idea"><p>${esc(i.texto)}</p><div class="botones">
        <button class="sec chico" data-a="idea-tarea" data-id="${i.id}">${lleno ? 'A Pendientes' : 'A tarea de hoy'}</button>
        <button class="sec chico" data-a="idea-proyecto" data-id="${i.id}">A proyecto</button>
        <button class="${ui.borrar === i.id ? 'go' : 'sec'} chico" data-a="idea-borrar" data-id="${i.id}">${ui.borrar === i.id ? '¿Borrar?' : 'Borrar'}</button></div></li>`).join('');

    raiz.innerHTML = `
      <section class="cd" aria-labelledby="t-metas"><div class="tar-cab"><h2 id="t-metas">Metas</h2>
          <button class="sec chico" data-a="meta-nueva-abrir" aria-expanded="${ui.nueva}">${ui.nueva ? 'Cerrar' : '+ Nueva meta'}</button></div>
        ${ui.nueva ? `<div class="meta-nueva">${formMeta(null, f)}</div>` : ''}
        ${metas ? `<ul class="metas">${metas}</ul>` : '<p class="vacio">Aún no hay metas.</p>'}
        ${hechas ? `<details class="mas-det"><summary>Conseguidas (${D.metas.filter((m) => m.hecha).length})</summary><ul class="metas">${hechas}</ul></details>` : ''}</section>
      <section class="cd" aria-labelledby="t-proy"><h2 id="t-proy">Proyectos</h2>
        ${ui.aviso ? `<p class="s nota" role="status">${esc(ui.aviso)}</p>` : ''}
        <div class="proy-cols">${cols}</div>
        <form class="nueva" data-a="proyecto-nuevo"><label class="sr" for="pn">Nuevo proyecto</label><input id="pn" name="texto" maxlength="80" placeholder="Nuevo proyecto (va a Después)" autocomplete="off"><button class="sec" type="submit">Añadir</button></form>
      </section>
      <section class="cd" aria-labelledby="t-ideas"><h2 id="t-ideas">Ideas</h2>
        <p class="s nota">Sin fecha y sin contador. Cuando una idea te llame, conviértela en tarea o en proyecto.</p>
        ${ideas ? `<ul class="ideas">${ideas}</ul>` : '<p class="vacio">No hay ideas. Añádelas con el + de Hoy.</p>'}
        ${lleno && ideas ? '<p class="s nota">Hoy ya tienes 3 cosas: si la conviertes en tarea, irá a Pendientes, en Agenda.</p>' : ''}
      </section>`;
  }

  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const id = b.dataset.id;
    switch (b.dataset.a) {
      case 'mover':
        if (!E.moverProyecto(id, b.dataset.c)) { ui.aviso = 'En Ahora solo cabe uno. Mueve primero el actual.'; pintar(); }
        break;
      case 'meta-nueva-abrir': ui.nueva = !ui.nueva; ui.editar = null; pintar(); raiz.querySelector('#mn-nueva')?.focus(); break;
      case 'meta-edit': ui.editar = id; ui.nueva = false; pintar(); raiz.querySelector(`#mn-${id}`)?.focus(); break;
      case 'meta-cancelar': ui.editar = null; pintar(); break;
      case 'meta-hecha': E.completarMeta(id, true, hoy()); avisar('Meta conseguida. Está en "Conseguidas".'); break;
      case 'meta-reabrir': E.completarMeta(id, false); break;
      case 'meta-camino': E.ponerEnCamino(id, hoy()); avisar('Mi camino, en Cómo voy, sigue ahora esta meta.'); break;
      case 'meta-borrar':
        if (ui.borrar === id) { ui.borrar = null; E.borrarMeta(id); } else { ui.borrar = id; pintar(); }
        break;
      case 'idea-tarea': avisar(E.ideaATarea(id, hoy()) ? 'Tarea añadida a hoy.' : 'Tarea guardada en Pendientes, en Agenda.'); break;
      case 'idea-proyecto': E.ideaAProyecto(id); break;
      case 'idea-borrar':
        if (ui.borrar === id) { ui.borrar = null; E.borrarIdea(id); } else { ui.borrar = id; pintar(); }
        break;
    }
  });
  raiz.addEventListener('submit', (e) => {
    const form = e.target.closest('form[data-a]');
    if (!form) return;
    e.preventDefault();
    const el = form.elements, a = form.dataset.a;
    if (a === 'proyecto-nuevo') { E.anadirProyecto(el.texto.value); return; }
    const mes = el.precision.value === 'mes';
    const datos = { nombre: el.nombre.value, precision: el.precision.value, fecha: mes ? el.mes.value : el.dia.value, hora: el.hora.value };
    if (!datos.fecha) { avisar(mes ? 'Falta el mes.' : 'Falta el día.'); return; }
    if (a === 'meta-nueva') { ui.nueva = false; if (E.crearMeta(datos)) avisar('Meta creada.'); }
    else if (a === 'meta-editar') { ui.editar = null; if (E.editarMeta(form.dataset.id, datos)) avisar('Meta guardada.'); }
  });
  // Día o solo mes: se cambia el campo de fecha.
  raiz.addEventListener('change', (e) => {
    const r = e.target.closest('input[name="precision"]');
    if (!r) return;
    const form = r.form, mes = r.value === 'mes';
    form.elements.dia.hidden = mes; form.elements.hora.hidden = mes; form.elements.mes.hidden = !mes;
  });

  const quitar = E.alCambiar(() => { ui.borrar = null; ui.aviso = null; pintar(); });
  const visible = () => { if (!document.hidden) pintar(); };
  document.addEventListener('visibilitychange', visible);
  pintar();
  return { destruir() { quitar(); document.removeEventListener('visibilitychange', visible); } };
}
