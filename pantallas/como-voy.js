import * as E from '../estado.js';
import { hoy, semana, diaSemana, fechaLarga, fechaDiaMes, fechaMini, nombreDia, lunes, sumar } from '../util/fechas.js';

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const LETRAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const SEMANAS = 8;
const MAX_PARADAS = 30;

// Los lunes de las últimas `n` semanas, de la más antigua a la actual.
const semanasAtras = (f, n) => Array.from({ length: n }, (_, i) => sumar(lunes(f), -7 * (n - 1 - i)));
// Una semana entera anterior al primer registro no tiene datos (no es lo mismo que "no hecho").
const sinDatos = (w, primero) => !primero || sumar(w, 6) < primero;

// Verde: al ritmo o cumplido. Ámbar: aún llega, pero toca ponerse. Rojo: con los días que quedan ya no llega.
function estadoHabito(h, f) {
  const o = E.objetivoSemana(h.id, f), d = E.diasHechos(h.id, f), dow = diaSemana(f);
  const hechoHoy = !!E.registro(h.id, f)?.hecho;
  const falta = o - d;
  const quedan = 7 - dow - (hechoHoy ? 1 : 0); // días en los que aún puede sumar
  if (falta <= 0) return { clase: 'ok', icono: '✓', texto: 'Cumplido', d, o };
  if (falta > quedan) return { clase: 'mal', icono: '✕', texto: 'Esta semana ya no llega', d, o };
  if (d >= Math.ceil((o * dow) / 7)) return { clase: 'ok', icono: '✓', texto: 'Voy al ritmo', d, o };
  return { clase: 'medio', icono: '!', texto: 'Aún llego, toca ponerse', d, o };
}

// ---------- Tarjetas de la semana ----------
function tarjetas(f) {
  return E.habitosActivos().map((h) => {
    const st = estadoHabito(h, f);
    const tira = semana(f).map((dia, i) => {
      const r = E.registro(h.id, dia);
      let marca, txt;
      if (dia > f) { marca = ''; txt = 'todavía no'; }
      else if (r?.hecho) { marca = '✓'; txt = 'hecho'; }
      else if (r) { marca = '○'; txt = 'no hecho'; }
      else { marca = '–'; txt = 'sin datos'; }
      return `<li class="dia ${dia === f ? 'hoy' : ''} ${dia > f ? 'futuro' : ''}"><span class="sr">${esc(fechaLarga(dia))}: ${txt}</span><span aria-hidden="true">${LETRAS[i]}</span><b aria-hidden="true">${marca}</b></li>`;
    }).join('');
    return `<article class="cd tarjeta-habito"><p class="k">${esc(h.area)}</p><h2>${esc(h.nombre)}</h2>
      <p class="cuenta"><b>${st.d}</b> de ${st.o} ${st.o === 1 ? 'día' : 'días'}</p>
      <em class="barra"><i style="width:${Math.min(100, (st.d / st.o) * 100)}%"></i></em>
      <p class="estado ${st.clase}"><span aria-hidden="true">${st.icono}</span> ${st.texto}</p>
      <ul class="tira">${tira}</ul></article>`;
  }).join('');
}

// ---------- Mi camino: una parada por semana hasta la meta ----------
function camino(D, f) {
  const c = D.camino, meta = c && D.metas.find((m) => m.id === c.meta);
  if (!meta || meta.precision !== 'dia') {
    return `<section class="cd camino" aria-labelledby="t-camino"><h2 id="t-camino">Mi camino</h2><p class="vacio">Elige en Metas la meta de tu camino (una meta con día).</p></section>`;
  }
  const h = D.importante.habito;
  const semanas = [];
  for (let w = lunes(c.desde); w < lunes(meta.fecha) && semanas.length < MAX_PARADAS; w = sumar(w, 7)) semanas.push(w);
  let cumplidas = 0;
  const paradas = semanas.map((w, i) => {
    const o = E.objetivoSemana(h, w), d = E.diasHechos(h, w);
    let cl, txt;
    if (w > f) { cl = 'futura'; txt = 'todavía no ha llegado'; }
    else if (d >= o) { cl = 'cumplida'; txt = `cumplida: ${d} de ${o} días`; cumplidas++; }
    else if (sumar(w, 6) >= f) { cl = 'actual'; txt = `en curso: ${d} de ${o} días`; }
    else { cl = 'gris'; txt = `${d} de ${o} días`; }
    return `<li class="parada ${cl}"><span class="sr">Semana del ${esc(fechaDiaMes(w))}, ${txt}</span>
      <span class="medallon" aria-hidden="true">${cl === 'cumplida' ? '✓' : i + 1}</span>
      <span class="p-fecha" aria-hidden="true">${esc(fechaMini(w))}</span><span class="p-dato" aria-hidden="true">${w > f ? '' : `${d}/${o}`}</span></li>`;
  }).join('');
  const pasada = meta.hecha || meta.fecha < f;
  const pasadas = semanas.filter((w) => w <= f).length;
  return `<section class="cd camino" aria-labelledby="t-camino"><div class="cab-fila"><h2 id="t-camino">Mi camino: ${esc(meta.nombre)}</h2>
      <p class="s">${plural(cumplidas, 'semana cumplida', 'semanas cumplidas')} de ${pasadas} · ${plural(semanas.length, 'parada', 'paradas')}</p></div>
    <ol class="paradas">${paradas}<li class="parada final"><span class="sr">${esc(meta.nombre)}, ${esc(fechaLarga(meta.fecha))}</span>
      <span class="medallon" aria-hidden="true">★</span><span class="p-fecha" aria-hidden="true">${esc(fechaMini(meta.fecha))}</span><span class="p-dato" aria-hidden="true">${esc(meta.nombre)}</span></li></ol>
    <p class="s nota-pie">✓ semana con el objetivo de ${esc(E.habito(h)?.nombre || '')} cumplido. En gris, semanas que no llegaron: el camino sigue igual.</p>
    ${pasada ? '<p class="s nota-pie">Esta meta ya pasó. Elige la siguiente en Metas con "Poner en mi camino".</p>' : ''}</section>`;
}

// ---------- Minutos de estudio por semana ----------
function minutos(D, f) {
  const h = D.importante.habito, primero = E.primerRegistro(), actual = lunes(f);
  const filas = semanasAtras(f, SEMANAS).map((w) => ({
    w, actual: w === actual, vacia: sinDatos(w, primero),
    min: E.minutosSemana(h, w, f), obj: E.objetivoSemana(h, w) * D.importante.bloque,
  }));
  const tope = Math.max(1, ...filas.map((x) => Math.max(x.vacia ? 0 : x.min, x.obj))) * 1.15;
  const pct = (v) => `${((v / tope) * 100).toFixed(1)}%`;
  const etiqueta = (x) => (x.actual ? 'Esta semana' : `Semana del ${fechaMini(x.w)}`);
  const cols = filas.map((x) => {
    const info = x.vacia ? `${etiqueta(x)}: sin datos` : `${etiqueta(x)}: ${x.min} minutos. Objetivo ${x.obj}${x.actual ? '. Cuenta hasta hoy' : ''}`;
    return `<div class="col${x.vacia ? ' vacia' : ''}${x.actual ? ' actual' : ''}" tabindex="0" aria-label="${esc(info)}">
      <div class="zona">${x.vacia ? '<span class="sin">–</span>' : `<i class="bar" style="height:${pct(x.min)}"></i>`}
        ${x.vacia ? '' : `<b class="obj" style="bottom:${pct(x.obj)}"></b>`}${x.actual && !x.vacia ? `<span class="val" style="bottom:${pct(x.min)}">${x.min}</span>` : ''}
        <span class="tip" aria-hidden="true">${esc(info)}</span></div>
      <span class="eje" aria-hidden="true">${x.actual ? 'Esta' : esc(fechaMini(x.w))}</span></div>`;
  }).join('');
  const conDatos = filas.filter((x) => !x.vacia).length;
  const tabla = filas.map((x) => `<tr><th scope="row">${esc(etiqueta(x))}</th><td>${x.vacia ? 'sin datos' : x.min}</td><td>${x.obj}</td></tr>`).join('');
  return `<section class="cd" aria-labelledby="t-min"><h2 id="t-min">Minutos de estudio por semana</h2>
    ${conDatos <= 1 ? '<p class="s nota">Aún no hay semanas anteriores. Las barras irán apareciendo cada lunes.</p>' : ''}
    <div class="grafica" role="group" aria-label="Minutos de estudio de las últimas ${SEMANAS} semanas">${cols}</div>
    <p class="s leyenda"><span class="ley-obj" aria-hidden="true"></span><span>Objetivo: días de ${esc(E.habito(h)?.nombre || '')} × ${D.importante.bloque} min. Sin minutos apuntados cuenta ${D.importante.bloque}; en versión mínima, ${D.importante.minimo}. La semana actual, hasta hoy.</span></p>
    <details class="ver-tabla"><summary>Ver como tabla</summary><table><thead><tr><th scope="col">Semana</th><th scope="col">Minutos</th><th scope="col">Objetivo</th></tr></thead><tbody>${tabla}</tbody></table></details></section>`;
}

// ---------- Comparación con la semana anterior, hasta el mismo día ----------
function comparacion(D, f) {
  const l = lunes(f), lAnt = sumar(l, -7), fAnt = sumar(f, -7);
  const primero = E.primerRegistro();
  const hasta = diaSemana(f) === 6 ? 'Semana completa' : `De lunes a ${nombreDia(f)}`;
  if (!primero || primero > fAnt) {
    return `<section class="cd" aria-labelledby="t-comp"><h2 id="t-comp">Esta semana y la anterior</h2><p class="s nota">${hasta}, en las dos semanas.</p>
      <p class="vacio">Aún no hay semanas anteriores con las que comparar.</p></section>`;
  }
  const dif = (a, b, u) => (a === b ? 'igual' : a > b ? `${a - b} ${u} más` : `${b - a} ${u} menos`);
  const h = D.importante.habito;
  const filas = E.habitosActivos().map((x) => {
    const a = E.hechosHasta(x.id, l, f), b = E.hechosHasta(x.id, lAnt, fAnt);
    return `<tr><th scope="row">${esc(x.nombre)}</th><td>${plural(a, 'día', 'días')}</td><td>${plural(b, 'día', 'días')}</td><td class="s">${dif(a, b, a - b === 1 || b - a === 1 ? 'día' : 'días')}</td></tr>`;
  }).join('');
  const ma = E.minutosSemana(h, l, f), mb = E.minutosSemana(h, lAnt, fAnt);
  return `<section class="cd" aria-labelledby="t-comp"><h2 id="t-comp">Esta semana y la anterior</h2><p class="s nota">${hasta}, en las dos semanas.</p>
    <table class="comp"><thead><tr><th scope="col"><span class="sr">Hábito</span></th><th scope="col">Esta</th><th scope="col">Anterior</th><th scope="col"><span class="sr">Diferencia</span></th></tr></thead>
    <tbody>${filas}<tr class="comp-min"><th scope="row">Minutos de estudio</th><td>${ma}</td><td>${mb}</td><td class="s">${dif(ma, mb, 'min')}</td></tr></tbody></table></section>`;
}

// ---------- Calendario de las últimas 8 semanas por hábito ----------
function calendarios(D, f) {
  const primero = E.primerRegistro(), ws = semanasAtras(f, SEMANAS);
  const bloques = E.habitosActivos().map((h) => {
    const filas = ws.map((w) => {
      const celdas = semana(w).map((d) => {
        const r = E.registro(h.id, d);
        let cl, m, t;
        if (d > f) { cl = 'c-fut'; m = ''; t = 'todavía no'; }
        else if (r?.hecho) { cl = 'c-si'; m = '✓'; t = 'hecho'; }
        else if (r) { cl = 'c-no'; m = '○'; t = 'no hecho'; }
        else { cl = 'c-sin'; m = '–'; t = 'sin datos'; }
        return `<td class="${cl}" title="${esc(fechaLarga(d))}: ${t}"><span aria-hidden="true">${m}</span><span class="sr">${t}</span></td>`;
      }).join('');
      const o = E.objetivoSemana(h.id, w), n = E.diasHechos(h.id, w);
      const tot = sinDatos(w, primero) ? '' : `${n}/${o}${n >= o ? ' ✓' : ''}`;
      return `<tr><th scope="row">${esc(fechaMini(w))}</th>${celdas}<td class="cal-tot">${tot}</td></tr>`;
    }).join('');
    let tipos = '';
    if (h.tipo === 'ejercicio') {
      const cuenta = {};
      for (const w of ws) for (const d of semana(w)) for (const t of E.registro(h.id, d)?.tipos || []) cuenta[t] = (cuenta[t] || 0) + 1;
      const txt = D.tiposEjercicio.filter((t) => cuenta[t]).map((t) => `${esc(t)}: ${plural(cuenta[t], 'día', 'días')}`).join(' · ');
      tipos = `<p class="s nota-pie">${txt || 'Aún no hay tipos apuntados.'}</p>`;
    }
    return `<div class="cal-hab"><h3>${esc(h.nombre)}</h3><table class="cal"><caption class="sr">${esc(h.nombre)}, últimas ${SEMANAS} semanas</caption>
      <thead><tr><th scope="col"><span class="sr">Semana del</span></th>${LETRAS.map((x) => `<th scope="col">${x}</th>`).join('')}<th scope="col"><span class="sr">Hechos y objetivo</span></th></tr></thead>
      <tbody>${filas}</tbody></table>${tipos}</div>`;
  }).join('');
  return `<section class="cd" aria-labelledby="t-cal"><h2 id="t-cal">Las últimas ${SEMANAS} semanas</h2>
    <p class="s nota">✓ hecho · ○ no hecho · – sin datos. Al final de cada fila, días hechos y objetivo de la semana.</p>
    <div class="cals">${bloques}</div></section>`;
}

export function montarComoVoy(raiz) {
  function pintar() {
    const D = E.datos(), f = hoy();
    const principal = D.habitos.find((h) => h.id === D.importante.habito);
    let frase = '';
    if (principal) {
      const o = E.objetivoSemana(principal.id, f), d = E.diasHechos(principal.id, f);
      frase = d >= o
        ? `Esta semana has estudiado ${d} de ${o} días. Objetivo cumplido.`
        : `Esta semana has estudiado ${d} de ${o} días. Te ${o - d === 1 ? 'falta' : 'faltan'} ${o - d}.`;
    }
    raiz.innerHTML = `<div class="voy">
      <section class="cd resumen"><p class="k">Cómo voy</p><p class="h grande">${esc(frase)}</p>
        <p class="s">✓ hecho · ○ no hecho · – sin datos. Cada lunes empieza de cero.</p></section>
      <div class="habitos-voy">${tarjetas(f)}</div>
      ${camino(D, f)}
      <div class="voy-par">${minutos(D, f)}${comparacion(D, f)}</div>
      ${calendarios(D, f)}</div>`;
  }
  const quitar = E.alCambiar(pintar);
  const visible = () => { if (!document.hidden) pintar(); };
  document.addEventListener('visibilitychange', visible);
  pintar();
  return { destruir() { quitar(); document.removeEventListener('visibilitychange', visible); } };
}
