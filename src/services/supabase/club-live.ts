import type { RealtimeChannel } from '@supabase/supabase-js';

import { getSupabase } from '@/lib/supabase';
import type { ClubLiveApi, MiEstadoEnVivo } from '@/services/contracts';
import type { LibraryLocator, PosicionEnVivo, PresenteEnVivo } from '@/types/domain';

type Meta = Partial<MiEstadoEnVivo>;

/**
 * Canales que se están cerrando, por tema. `supabase.channel(tema)` devuelve el canal que ya exista con ese tema,
 * aunque se esté cerrando: volver a entrar antes de que termine de cerrarse dejaba un canal muerto (nadie veía lo
 * que hacía esa persona hasta recargar). Por eso entrar espera a que se cierre el anterior.
 */
const cerrando = new Map<string, Promise<unknown>>();

/** El canal de ese tema que ya esté abierto (o abriéndose), si lo hay. */
const canalAbierto = (tema: string) =>
  getSupabase()
    .getChannels()
    .find((c) => c.topic === `realtime:${tema}` && (c.state === 'joined' || c.state === 'joining'));

/**
 * Sesión en vivo de un club con Supabase Realtime (13f, RF-BC10 – RF-BC14; T309): canales privados (la base
 * deja entrar solo a miembros aceptados), presence para quién está y broadcast para lo que hace quien dirige.
 */
export const supabaseClubLive: ClubLiveApi = {
  entrar(clubId, yo, eventos) {
    const supabase = getSupabase();
    const tema = `club-vivo:${clubId}`;
    let mio: Meta = { nombre: yo.nombre, desde: Date.now(), enSesion: false, dirige: false, turno: 0 };
    let canal: RealtimeChannel | null = null;
    let listo = false;
    let cerrado = false;

    // Un canal privado necesita la sesión de quien entra.
    void Promise.resolve(cerrando.get(tema))
      .then(() => supabase.realtime.setAuth())
      .then(() => {
        if (cerrado) return;
        const c = supabase.channel(tema, { config: { private: true, presence: { key: yo.id }, broadcast: { self: false } } });
        canal = c;
        c.on('presence', { event: 'sync' }, () => {
          const estado = c.presenceState<Meta>();
          const presentes: PresenteEnVivo[] = Object.entries(estado).flatMap(([id, metas]) => {
            const m = metas[metas.length - 1];
            return m
              ? [
                  {
                    id,
                    nombre: m.nombre ?? '',
                    desde: m.desde ?? 0,
                    enSesion: m.enSesion === true,
                    dirige: m.dirige === true,
                    turno: m.turno ?? 0,
                    ...(m.cede ? { cede: m.cede } : {}),
                    ...(m.pos ? { pos: m.pos } : {}),
                  },
                ]
              : [];
          });
          eventos.onPresentes(presentes);
        });
        c.on('broadcast', { event: 'mover' }, ({ payload }) => eventos.onMover(payload.pos as PosicionEnVivo, String(payload.por)));
        c.on('broadcast', { event: 'senalar' }, ({ payload }) => eventos.onSenalar(payload.locator as LibraryLocator, String(payload.por)));
        c.on('broadcast', { event: 'mando' }, ({ payload }) => eventos.onMando(String(payload.para), String(payload.por), Number(payload.turno) || 0));
        // Al volver a entrar tras un corte, Realtime vuelve a avisar SUBSCRIBED: se repite quién soy.
        c.subscribe((status) => {
          listo = status === 'SUBSCRIBED';
          if (listo) void c.track(mio);
        });
      });

    const mandar = (event: string, payload: Record<string, unknown>) => {
      if (listo) void canal?.send({ type: 'broadcast', event, payload: { ...payload, por: yo.id } });
    };
    return {
      estado(e) {
        mio = e;
        if (listo) void canal?.track(mio);
      },
      mover: (pos) => mandar('mover', { pos }),
      senalar: (locator) => mandar('senalar', { locator }),
      pasarMando: (para, turno) => mandar('mando', { para, turno }),
      salir() {
        cerrado = true;
        listo = false;
        const c = canal;
        if (!c) return;
        void c.untrack();
        const p = supabase.removeChannel(c).finally(() => {
          if (cerrando.get(tema) === p) cerrando.delete(tema);
        });
        cerrando.set(tema, p);
      },
    };
  },

  avisar(clubId, aviso) {
    const supabase = getSupabase();
    const tema = `club-avisos:${clubId}`;
    // Quien avisa también escucha los avisos de su club: si ya tiene el canal, se manda por ahí. Pedir otro con el
    // mismo tema devolvía ese mismo canal, ya suscrito, y el aviso no salía.
    const abierto = canalAbierto(tema);
    if (abierto) {
      void abierto.send({ type: 'broadcast', event: 'empieza', payload: aviso });
      return;
    }
    const canal = supabase.channel(tema, { config: { private: true } });
    void supabase.realtime.setAuth().then(() =>
      canal.subscribe((status) => {
        if (status !== 'SUBSCRIBED') return;
        void canal.send({ type: 'broadcast', event: 'empieza', payload: aviso }).finally(() => void supabase.removeChannel(canal));
      }),
    );
  },

  escucharAvisos(clubIds, onAviso) {
    const supabase = getSupabase();
    const canales = clubIds.map((id) => {
      const canal = supabase.channel(`club-avisos:${id}`, { config: { private: true } });
      canal.on('broadcast', { event: 'empieza' }, ({ payload }) => onAviso(id, { quien: String(payload.quien ?? ''), libro: String(payload.libro ?? '') }));
      return canal;
    });
    void supabase.realtime.setAuth().then(() => canales.forEach((c) => c.subscribe()));
    return () => canales.forEach((c) => void supabase.removeChannel(c));
  },
};
