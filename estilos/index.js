import femenino from './femenino.js';

export const ESTILOS = { femenino };
export const ESTILO_POR_DEFECTO = 'femenino';

// Aplica los colores y la letra de un estilo a toda la página.
export function aplicarEstilo(estilo) {
  const r = document.documentElement.style;
  const c = estilo.colores;
  r.setProperty('--bg', c.fondo);
  r.setProperty('--bg-plano', c.fondoPlano);
  r.setProperty('--c', c.tarjeta);
  r.setProperty('--t', c.texto);
  r.setProperty('--s', c.secundario);
  r.setProperty('--g', c.detalle);
  r.setProperty('--a', c.boton);
  r.setProperty('--on', c.textoBoton);
  r.setProperty('--l', c.borde);
  r.setProperty('--tr', c.pista);
  r.setProperty('--titulos', estilo.letra.titulos);
  r.setProperty('--cab-fondo', estilo.cabecera.fondo);
  document.documentElement.dataset.estilo = estilo.id;
}
