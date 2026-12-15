// Datos iniciales genéricos, sin nada personal. Se usan cuando no existe datos/ejemplo.js
// (que es privado y no está en GitHub) para la primera vez que alguien entra.
export const PROYECTOS = () => [];

export function crearEjemplo() {
  return {
    version: 5,
    ajustes: { estilo: 'femenino', vasosDia: 8, nombre: '' },
    // plan: lo que abre "Empezar a estudiar". practica: un enlace pequeño al lado, con su nombre.
    enlaces: { plan: '', practica: '', practicaNombre: '' },
    importante: { habito: 'estudiar', titulo: 'Estudiar', bloque: 25, minimo: 10 },
    habitos: [
      { id: 'estudiar', area: 'Estudios', nombre: 'Estudiar', objetivo: 5, tipo: 'estudio', activo: true },
    ],
    objetivosSemana: {},
    tiposEjercicio: ['Otro'],
    metas: [],
    camino: null,
    proyectos: [],
    ideas: [],
    citas: [],
    registros: {},
    tareas: [],
    dias: {},
  };
}
