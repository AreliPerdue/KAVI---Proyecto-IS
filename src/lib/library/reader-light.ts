/**
 * Brillo y luz cálida al leer (spec 13g, RF-BX5 – RF-BX6; T322). Sin React.
 *
 * - **Brillo:** un velo oscuro sobre la página, solo mientras se lee (vuelve al salir). Igual en web y teléfono: el
 *   brillo de la pantalla del teléfono pide un módulo nativo y una app nueva; queda para cuando se compile.
 * - **Luz cálida:** un tono ámbar sobre la página, encima de cualquier tema (RF-BH5), apagada, siempre, del atardecer
 *   al amanecer o en un horario propio.
 *
 * El atardecer se calcula con la hora del sol (la ecuación de la NOAA) donde está el aparato, sin pedir su ubicación:
 * con la de la ciudad de su zona horaria, o la que dé su diferencia con UTC.
 */
export const BRILLOS = [100, 80, 60, 40] as const;
export type Brillo = (typeof BRILLOS)[number];
export type HorarioDeLuz = 'off' | 'always' | 'sunset' | 'custom';
export const HORARIOS_DE_LUZ: readonly HorarioDeLuz[] = ['off', 'always', 'sunset', 'custom'];
export type IntensidadDeLuz = 'soft' | 'medium' | 'strong';
export const INTENSIDADES_DE_LUZ: readonly IntensidadDeLuz[] = ['soft', 'medium', 'strong'];

/** `desde`/`hasta`: minutos del día (0–1439) del horario propio; puede cruzar la medianoche. */
export type PreferenciaDeLuz = { brillo: Brillo; horario: HorarioDeLuz; intensidad: IntensidadDeLuz; desde: number; hasta: number };
export const LUZ_POR_OMISION: PreferenciaDeLuz = { brillo: 100, horario: 'off', intensidad: 'medium', desde: 21 * 60, hasta: 7 * 60 };

const minuto = (v: unknown, omision: number) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 1440 ? v : omision);

export function luzValida(valor: unknown): PreferenciaDeLuz {
  const v = (valor ?? {}) as Partial<PreferenciaDeLuz>;
  return {
    brillo: BRILLOS.includes(v.brillo as Brillo) ? (v.brillo as Brillo) : LUZ_POR_OMISION.brillo,
    horario: HORARIOS_DE_LUZ.includes(v.horario as HorarioDeLuz) ? (v.horario as HorarioDeLuz) : LUZ_POR_OMISION.horario,
    intensidad: INTENSIDADES_DE_LUZ.includes(v.intensidad as IntensidadDeLuz) ? (v.intensidad as IntensidadDeLuz) : LUZ_POR_OMISION.intensidad,
    desde: minuto(v.desde, LUZ_POR_OMISION.desde),
    hasta: minuto(v.hasta, LUZ_POR_OMISION.hasta),
  };
}

/** Qué tan oscuro va el velo del brillo (0 = nada). */
export const veloDeBrillo = (brillo: Brillo) => (100 - brillo) / 100;

/** El ámbar de la luz cálida según su intensidad: se multiplica sobre la página, así le quita el azul. */
export const COLOR_DE_LUZ: Record<IntensidadDeLuz, string> = { soft: '#FFE2B8', medium: '#FFC98A', strong: '#FFAE5C' };

/** Lugares aproximados por zona horaria (latitud, longitud), para el atardecer sin pedir la ubicación. */
const ZONAS: Record<string, [number, number]> = {
  'America/Mexico_City': [19.43, -99.13],
  'America/Monterrey': [25.67, -100.31],
  'America/Merida': [20.97, -89.62],
  'America/Cancun': [21.16, -86.85],
  'America/Chihuahua': [28.63, -106.07],
  'America/Ciudad_Juarez': [31.69, -106.42],
  'America/Hermosillo': [29.07, -110.96],
  'America/Mazatlan': [23.25, -106.41],
  'America/Tijuana': [32.51, -117.04],
  'America/Matamoros': [25.87, -97.5],
  'America/Bahia_Banderas': [20.8, -105.25],
  'America/Bogota': [4.71, -74.07],
  'America/Lima': [-12.05, -77.04],
  'America/Santiago': [-33.45, -70.67],
  'America/Argentina/Buenos_Aires': [-34.6, -58.38],
  'America/Caracas': [10.48, -66.9],
  'America/Guatemala': [14.63, -90.51],
  'America/New_York': [40.71, -74.01],
  'America/Chicago': [41.88, -87.63],
  'America/Denver': [39.74, -104.99],
  'America/Phoenix': [33.45, -112.07],
  'America/Los_Angeles': [34.05, -118.24],
  'Europe/Madrid': [40.42, -3.7],
  'Europe/London': [51.51, -0.13],
};

/** Dónde está el aparato, más o menos: por su zona horaria o, si no está en la lista, por su diferencia con UTC. */
export function lugarAproximado(zona: string | undefined, diferenciaUtcMin: number): [number, number] {
  return (zona && ZONAS[zona]) || [20, (diferenciaUtcMin / 60) * 15];
}

const rad = (g: number) => (g * Math.PI) / 180;
const grados = (r: number) => (r * 180) / Math.PI;

/**
 * La salida y la puesta del sol de un día (ecuación de la NOAA), en minutos UTC desde la medianoche UTC de ese día;
 * `null` si no sale o no se pone (muy al norte o al sur).
 */
export function horasDelSol(fecha: Date, lat: number, lon: number): { sale: number; pone: number } | null {
  const inicioDelAno = Date.UTC(fecha.getUTCFullYear(), 0, 0);
  const dia = Math.floor((Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), fecha.getUTCDate()) - inicioDelAno) / 86_400_000);
  const g = ((2 * Math.PI) / 365) * (dia - 1);
  const ecuacion = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const declinacion =
    0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const coseno = Math.cos(rad(90.833)) / (Math.cos(rad(lat)) * Math.cos(declinacion)) - Math.tan(rad(lat)) * Math.tan(declinacion);
  if (coseno < -1 || coseno > 1) return null;
  const angulo = grados(Math.acos(coseno));
  return { sale: 720 - 4 * (lon + angulo) - ecuacion, pone: 720 - 4 * (lon - angulo) - ecuacion };
}

/** Si un minuto del día cae en un horario que puede cruzar la medianoche. */
const dentro = (m: number, desde: number, hasta: number) => (desde <= hasta ? m >= desde && m < hasta : m >= desde || m < hasta);

/** Si la luz cálida va ahora: siempre, en su horario propio o entre la puesta y la salida del sol. */
export function luzCalidaActiva(pref: PreferenciaDeLuz, ahora: Date, zona = Intl.DateTimeFormat().resolvedOptions().timeZone): boolean {
  if (pref.horario === 'off') return false;
  if (pref.horario === 'always') return true;
  const local = ahora.getHours() * 60 + ahora.getMinutes();
  if (pref.horario === 'custom') return dentro(local, pref.desde, pref.hasta);
  const diferencia = -ahora.getTimezoneOffset();
  const [lat, lon] = lugarAproximado(zona, diferencia);
  const sol = horasDelSol(ahora, lat, lon);
  if (!sol) return false;
  const aLocal = (utc: number) => (((Math.round(utc + diferencia) % 1440) + 1440) % 1440);
  return dentro(local, aLocal(sol.pone), aLocal(sol.sale));
}
