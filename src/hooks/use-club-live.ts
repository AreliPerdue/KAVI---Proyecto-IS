import { useCallback, useEffect, useRef, useState } from 'react';

import { mismoLugar, quienDirige, turnoMayor } from '@/lib/library/club-live';
import { avisarEnVivo, entrarEnVivo } from '@/services/club-live';
import type { MiEstadoEnVivo, SesionEnVivo } from '@/services/contracts';
import type { LibraryLocator, PosicionEnVivo, PresenteEnVivo } from '@/types/domain';

/**
 * Cada cuánto, como mucho, quien dirige manda su lugar a quien lo sigue, y lo deja en su presencia. Pasar hojas
 * muy rápido mandaba un mensaje por hoja y Realtime cortaba a quien dirigía; así llega siempre la última.
 */
const PAUSA_MOVER_MS = 250;
const PAUSA_POSICION_MS = 1500;

type Mio = Omit<MiEstadoEnVivo, 'nombre' | 'pos'>;

/**
 * La sesión en vivo del club mientras se lee su copia (spec 13f, RF-BC10 – RF-BC14; T309). Al abrir la copia se
 * entra al canal (se ve quién está); empezar o unirse es aparte. Quien dirige manda su lugar y lo que señala;
 * quien sigue llega ahí (`alMover`, `alSenalar`). Soltarse deja de moverse con quien dirige.
 *
 * Fuera de la sesión, quien deja ver por dónde va (`mostrarAvance`) también deja su lugar en su presencia: así
 * los demás marcan en vivo la página donde va, como en Canva (RF-BC9b; T380).
 */
export function useClubLive({
  clubId,
  yo,
  libro,
  mostrarAvance = false,
  alMover,
  alSenalar,
}: {
  clubId: string | null;
  yo: { id: string; nombre: string } | null;
  libro: string;
  mostrarAvance?: boolean;
  alMover: (pos: PosicionEnVivo) => void;
  alSenalar: (locator: LibraryLocator) => void;
}) {
  const [presentes, setPresentes] = useState<PresenteEnVivo[]>([]);
  const [enSesion, setEnSesion] = useState(false);
  const [siguiendo, setSiguiendo] = useState(true);
  const sesion = useRef<SesionEnVivo | null>(null);
  // Lo que digo de mí; cada cambio lo manda completo (`decir`).
  const mio = useRef<Mio>({ enSesion: false, dirige: false, desde: 0, turno: 0 });
  const ultima = useRef<PosicionEnVivo | null>(null);
  const pendiente = useRef<ReturnType<typeof setTimeout> | null>(null);
  const porMandar = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mandada = useRef(0);
  const yoNombre = yo?.nombre ?? '';
  const nombre = useRef(yoNombre);
  const mostrar = useRef(mostrarAvance);
  // Lo que cambia sin volver a entrar al canal: quién dirige ahora, si sigo, y a qué llamar.
  const vivo = useRef({ enSesion, siguiendo, liderId: null as string | null, presentes, alMover, alSenalar });
  const lider = quienDirige(presentes);
  const liderId = lider?.id ?? null;
  useEffect(() => {
    vivo.current = { enSesion, siguiendo, liderId, presentes, alMover, alSenalar };
    nombre.current = yoNombre;
  });

  const decir = useCallback((cambios: Partial<Mio>) => {
    mio.current = { ...mio.current, ...cambios };
    const m = mio.current;
    const lugar = m.dirige || mostrar.current ? ultima.current : null;
    sesion.current?.estado({ ...m, nombre: nombre.current, ...(lugar ? { pos: lugar } : {}) });
  }, []);

  // Apagar "Que vean por dónde voy" quita mi lugar de la presencia en el acto (y prenderlo lo pone).
  useEffect(() => {
    mostrar.current = mostrarAvance;
    decir({});
  }, [mostrarAvance, decir]);

  // El nombre no entra a las dependencias: cambiarlo (llega cuando cargan los miembros) no debe volver a entrar.
  const yoId = yo?.id ?? null;
  useEffect(() => {
    if (!clubId || !yoId) return;
    const s = entrarEnVivo(clubId, { id: yoId, nombre: nombre.current }, {
      onPresentes: setPresentes,
      onMover: (pos, por) => {
        const v = vivo.current;
        if (v.enSesion && v.siguiendo && por === v.liderId) v.alMover(pos);
      },
      onSenalar: (locator, por) => {
        const v = vivo.current;
        if (v.enSesion && por === v.liderId) v.alSenalar(locator);
      },
      onMando: (para, _por, turno) => {
        if (para === yoId && vivo.current.enSesion) decir({ dirige: true, cede: undefined, turno: Math.max(turno, turnoMayor(vivo.current.presentes)) });
      },
    });
    sesion.current = s;
    return () => {
      for (const t of [pendiente, porMandar]) {
        if (t.current) clearTimeout(t.current);
        t.current = null;
      }
      s.salir();
      sesion.current = null;
    };
  }, [clubId, yoId, decir]);

  const hay = presentes.some((p) => p.enSesion);
  const yoDirijo = enSesion && lider?.id === yoId;
  const declarado = presentes.find((p) => p.id === yoId)?.dirige === true;

  // Si quien dirigía se fue o me pasó el mando y ahora me toca (RF-BC12, RF-BC14), lo digo para que todos lo vean
  // igual. Con el turno más alto, le gano a quien lo tenía aunque su "ya no dirijo" no haya llegado.
  useEffect(() => {
    if (yoDirijo && !declarado) decir({ dirige: true, cede: undefined, turno: turnoMayor(vivo.current.presentes) });
  }, [yoDirijo, declarado, decir]);

  const empezar = useCallback(() => {
    setEnSesion(true);
    setSiguiendo(true);
    decir({ enSesion: true, dirige: true, desde: Date.now(), turno: turnoMayor(vivo.current.presentes) + 1, cede: undefined });
    if (clubId) avisarEnVivo(clubId, { quien: nombre.current, libro });
  }, [clubId, libro, decir]);

  const liderPos = lider?.pos;
  const unirme = useCallback(() => {
    setEnSesion(true);
    setSiguiendo(true);
    decir({ enSesion: true, dirige: false, desde: Date.now(), cede: undefined });
    if (liderPos) alMover(liderPos);
  }, [liderPos, alMover, decir]);

  const seguir = useCallback(() => {
    setSiguiendo(true);
    if (liderPos) alMover(liderPos);
  }, [liderPos, alMover]);

  const salir = useCallback(() => {
    setEnSesion(false);
    decir({ enSesion: false, dirige: false, cede: undefined });
  }, [decir]);

  const pasarMando = useCallback(
    (para: string) => {
      const turno = Math.max(turnoMayor(vivo.current.presentes), mio.current.turno) + 1;
      decir({ dirige: false, cede: para, turno });
      sesion.current?.pasarMando(para, turno);
      setSiguiendo(true);
    },
    [decir],
  );

  /**
   * Quien dirige avisa dónde va cada vez que se mueve (como mucho cada `PAUSA_MOVER_MS`, y siempre la última).
   * Además lo deja en su presencia, sin prisa: así quien se une o vuelve a seguir llega ahí sin esperar al
   * siguiente cambio de página, sin cambiar la presencia en cada hoja. Quien no dirige pero deja ver su avance
   * también lo deja en su presencia (RF-BC9b).
   */
  const moverme = useCallback(
    (pos: PosicionEnVivo | null) => {
      if (!pos || mismoLugar(pos, ultima.current)) return;
      ultima.current = pos;
      if (yoDirijo) {
        const mandar = () => {
          porMandar.current = null;
          mandada.current = Date.now();
          if (ultima.current) sesion.current?.mover(ultima.current);
        };
        const falta = mandada.current + PAUSA_MOVER_MS - Date.now();
        if (falta <= 0) mandar();
        else porMandar.current ??= setTimeout(mandar, falta);
      } else if (!mostrar.current) return;
      if (pendiente.current) return;
      pendiente.current = setTimeout(() => {
        pendiente.current = null;
        if (mio.current.dirige || mostrar.current) decir({});
      }, PAUSA_POSICION_MS);
    },
    [yoDirijo, decir],
  );

  const senalar = useCallback(
    (locator: LibraryLocator) => {
      if (yoDirijo) sesion.current?.senalar(locator);
    },
    [yoDirijo],
  );

  return {
    presentes,
    hay,
    enSesion,
    siguiendo,
    lider,
    yoDirijo,
    empezar,
    unirme,
    salir,
    pasarMando,
    soltarme: () => setSiguiendo(false),
    seguir,
    moverme,
    senalar,
  };
}
