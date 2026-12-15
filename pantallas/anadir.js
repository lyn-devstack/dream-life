// Botón "+" de todas las pantallas: añade una tarea, una cosa rápida o una idea.
// Una tarea siempre se guarda: si el día elegido ya está completo, queda en Pendientes (Agenda).
import * as E from '../estado.js';
import { hoy, sumar, fechaCorta } from '../util/fechas.js';

let quitarAviso = null;
// Aviso breve y discreto, abajo. Nunca lleva datos de salud.
export function avisar(texto) {
  const el = document.getElementById('aviso');
  if (!el) return;
  el.textContent = texto;
  el.hidden = false;
  clearTimeout(quitarAviso);
  quitarAviso = setTimeout(() => { el.hidden = true; el.textContent = ''; }, 4500);
}

export function montarAnadir(boton) {
  const dlg = document.createElement('dialog');
  dlg.className = 'dialogo';
  dlg.setAttribute('aria-labelledby', 'an-t');
  document.body.append(dlg);

  function pintar() {
    const f = hoy();
    dlg.innerHTML = `<h2 id="an-t">Añadir</h2>
      <form class="mas-form" method="dialog" data-a="anadir">
        <fieldset class="tipo"><legend class="sr">Qué quieres añadir</legend>
          <label class="chip-r"><input type="radio" name="tipo" value="tarea" checked><span>Tarea</span></label>
          <label class="chip-r"><input type="radio" name="tipo" value="rapida"><span>Cosa rápida</span></label>
          <label class="chip-r"><input type="radio" name="tipo" value="idea"><span>Idea</span></label></fieldset>
        <label class="sr" for="an-texto">Texto</label>
        <input id="an-texto" class="campo" name="texto" maxlength="120" placeholder="¿Qué quieres apuntar?" autocomplete="off" required>
        <fieldset class="tipo cuando"><legend class="k">¿Para cuándo?</legend>
          <label class="chip-r"><input type="radio" name="cuando" value="hoy" checked><span>Hoy</span></label>
          <label class="chip-r"><input type="radio" name="cuando" value="manana"><span>Mañana</span></label>
          <label class="chip-r"><input type="radio" name="cuando" value="otro"><span>Otro día</span></label>
          <label class="chip-r"><input type="radio" name="cuando" value="sin"><span>Sin fecha</span></label>
          <label class="sr" for="an-dia">Día</label><input id="an-dia" class="campo dia-in" type="date" name="dia" min="${f}" value="${sumar(f, 2)}" hidden></fieldset>
        <p class="s nota" id="an-nota">Hoy caben 3 cosas (con la importante) y 5 cosas rápidas. Si el día está completo, se guarda en Pendientes.</p>
        <div class="botones"><button class="go" type="submit">Guardar</button><button class="sec" type="button" data-a="an-cerrar">Cancelar</button></div>
      </form>`;
  }

  function abrir() {
    pintar();
    dlg.showModal();
    dlg.querySelector('#an-texto').focus();
  }
  boton.addEventListener('click', abrir);

  dlg.addEventListener('click', (e) => {
    if (e.target.closest('[data-a="an-cerrar"]')) dlg.close();
  });
  dlg.addEventListener('change', () => {
    const form = dlg.querySelector('form');
    const idea = form.elements.tipo.value === 'idea';
    dlg.querySelector('.cuando').hidden = idea;
    dlg.querySelector('#an-nota').hidden = idea;
    dlg.querySelector('#an-dia').hidden = form.elements.cuando.value !== 'otro';
  });
  dlg.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.target;
    const texto = form.elements.texto.value;
    if (!texto.trim()) return;
    const tipo = form.elements.tipo.value;
    if (tipo === 'idea') {
      E.anadirIdea(texto);
      dlg.close();
      avisar('Idea guardada en Metas, en Ideas.');
      return;
    }
    const f = hoy(), c = form.elements.cuando.value;
    const pedida = c === 'hoy' ? f : c === 'manana' ? sumar(f, 1) : c === 'otro' ? (form.elements.dia.value || null) : null;
    const rapida = tipo === 'rapida';
    const quedo = E.guardarTarea(texto, { fecha: pedida, rapida });
    dlg.close();
    const que = rapida ? 'Cosa rápida' : 'Tarea';
    if (quedo === f) avisar(`${que} guardada para hoy.`);
    else if (quedo) avisar(`${que} guardada para el ${fechaCorta(quedo)}.`);
    else if (pedida) avisar(`Ese día ya está completo. ${que} guardada en Pendientes, en Agenda.`);
    else avisar(`${que} guardada en Pendientes, en Agenda.`);
  });
  return { abrir };
}
