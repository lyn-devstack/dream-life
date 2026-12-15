// Fechas siempre en hora de Europe/Madrid. Formato interno: 'AAAA-MM-DD'.
const fmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit',
});
const utc = (iso) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };

export const hoy = () => fmt.format(new Date());
export const sumar = (iso, n) => new Date(utc(iso) + n * 864e5).toISOString().slice(0, 10);
export const diasEntre = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
export const diaSemana = (iso) => (new Date(utc(iso)).getUTCDay() + 6) % 7; // 0 = lunes
export const lunes = (iso) => sumar(iso, -diaSemana(iso));
export const semana = (iso) => { const l = lunes(iso); return Array.from({ length: 7 }, (_, i) => sumar(l, i)); };

const largo = new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });
const corto = new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'short' });
const diaMes = new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', day: 'numeric', month: 'long' });
export const fechaLarga = (iso) => largo.format(new Date(utc(iso)));
export const fechaCorta = (iso) => corto.format(new Date(utc(iso)));
export const fechaDiaMes = (iso) => diaMes.format(new Date(utc(iso)));
const dm = new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', day: 'numeric', month: 'short' });
const dn = new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', weekday: 'long' });
export const fechaMini = (iso) => dm.format(new Date(utc(iso))).replace('.', ''); // "14 dic"
export const nombreDia = (iso) => dn.format(new Date(utc(iso)));                  // "martes"
