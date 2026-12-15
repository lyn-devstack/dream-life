// Estilo Femenino. Un estilo = un archivo: colores, letra, cabecera y saludo.
// Para añadir otro estilo, copia este archivo y regístralo en estilos/index.js.
export default {
  id: 'femenino',
  nombre: 'Femenino',
  saludo: 'Hoy floreces',
  colores: {
    fondo: 'radial-gradient(circle at 55% 35%, #FFC9A0 0, #FF8A94 34%, #FFA3B2 62%, #FBD0DA 100%)',
    fondoPlano: '#FBD0DA',
    tarjeta: '#FFF8F6',
    texto: '#57142F',
    secundario: '#8A4560',
    detalle: '#B3134F',
    boton: '#B8165A',
    textoBoton: '#FFFFFF',
    borde: '#FFD3DA',
    pista: '#FBE0E4',
  },
  letra: { titulos: "'Cormorant Garamond', Georgia, serif", saludoCursiva: false },
  cabecera: {
    fondo: 'linear-gradient(100deg, #FFE3DC, #FF97A0)',
    // Grupo de flores recortadas (créditos en CREDITOS.md). Posición del centro (x, y) en % de la zona derecha
    // de la cabecera, alto en % de la altura de la cabecera, giro en grados y orden (z). Pueden salirse por el borde.
    flores: [
      { src: 'assets/cabecera/lirio-blanco.webp', x: 90, y: 16, alto: 70, giro: 24, z: 2 },
      { src: 'assets/cabecera/lirio-rosa.webp', x: 64, y: 54, alto: 118, giro: -6, z: 3 },
      { src: 'assets/cabecera/hibisco-melocoton.webp', x: 22, y: 78, alto: 64, giro: -14, z: 4 },
      { src: 'assets/cabecera/hibisco-rosa.webp', x: 93, y: 90, alto: 54, giro: -20, z: 5 },
    ],
  },
};
