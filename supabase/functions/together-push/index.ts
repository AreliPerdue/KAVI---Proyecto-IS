/**
 * Edge Function `together-push` (spec 14, RF-TG26; T422): manda un aviso de Together como notificación del teléfono
 * por el servicio de push de Expo.
 *
 * La llama la base (`together_push_notify`, con `pg_net`) cuando nace un aviso, con `{ id }` y sin sesión. Por eso no
 * confía en nada de la petición más que el id: lee el aviso con la llave de servicio (que Supabase pone en la función
 * y nunca sale de aquí), y solo lo manda si es reciente, no ha salido antes y no es hora de silencio de quien lo
 * recibe. Marcarlo (`pushed_at`) antes de mandarlo hace que una segunda llamada con el mismo id no haga nada.
 *
 * Se despliega con `supabase functions deploy together-push --no-verify-jwt --use-api`.
 */
import { createClient } from 'npm:@supabase/supabase-js@2';

import { enSilencio, textoDelPush, type Idioma } from '../_shared/together-push-rules.ts';

const EXPO_PUSH = 'https://exp.host/--/api/v2/push/send';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Un aviso más viejo ya no suena: llegaría fuera de contexto. */
const VIGENCIA_MS = 10 * 60 * 1000;

type Aviso = {
  id: string;
  recipient_id: string;
  actor_id: string | null;
  kind: string;
  challenge_id: string | null;
  payload: Record<string, unknown> | null;
  created_at: string;
};

function responder(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return responder(405, { error: 'method' });
  const entrada = (await req.json().catch(() => null)) as { id?: unknown } | null;
  const id = entrada?.id;
  if (typeof id !== 'string' || !UUID.test(id)) return responder(400, { error: 'id' });

  const sb = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const desde = new Date(Date.now() - VIGENCIA_MS).toISOString();
  const { data: aviso } = await sb
    .from('notifications')
    .select('id, recipient_id, actor_id, kind, challenge_id, payload, created_at')
    .eq('id', id)
    .is('pushed_at', null)
    .gte('created_at', desde)
    .maybeSingle<Aviso>();
  if (!aviso) return responder(200, { sent: 0, reason: 'none' });

  const { data: ajustes } = await sb
    .from('together_settings')
    .select('quiet_start, quiet_end, time_zone')
    .eq('user_id', aviso.recipient_id)
    .maybeSingle<{ quiet_start: string; quiet_end: string; time_zone: string }>();
  // Sin ajustes guardados valen los de omisión (RF-TG28).
  if (enSilencio(new Date(), ajustes?.quiet_start ?? '22:00', ajustes?.quiet_end ?? '08:00', ajustes?.time_zone ?? 'America/Mexico_City')) {
    return responder(200, { sent: 0, reason: 'quiet' });
  }

  // Se marca antes de mandar: si llega otra llamada con el mismo id, ya no lo encuentra.
  const { data: marcado } = await sb
    .from('notifications')
    .update({ pushed_at: new Date().toISOString() })
    .eq('id', aviso.id)
    .is('pushed_at', null)
    .select('id')
    .maybeSingle();
  if (!marcado) return responder(200, { sent: 0, reason: 'taken' });

  const [{ data: telefonos }, { data: actor }, { data: reto }] = await Promise.all([
    sb.from('push_tokens').select('token, locale').eq('user_id', aviso.recipient_id),
    aviso.actor_id
      ? sb.from('profiles').select('display_name, username').eq('id', aviso.actor_id).maybeSingle<{ display_name: string | null; username: string }>()
      : Promise.resolve({ data: null }),
    aviso.challenge_id
      ? sb.from('challenges').select('name').eq('id', aviso.challenge_id).maybeSingle<{ name: string }>()
      : Promise.resolve({ data: null }),
  ]);
  const lista = (telefonos ?? []) as { token: string; locale: string }[];
  if (lista.length === 0) return responder(200, { sent: 0, reason: 'no-devices' });

  const quien = actor ? actor.display_name || actor.username : null;
  const mensajes = lista.flatMap((t) => {
    const idioma: Idioma = t.locale === 'en' ? 'en' : 'es';
    const texto = textoDelPush({ kind: aviso.kind, payload: aviso.payload ?? {} }, idioma, quien, reto?.name ?? null);
    if (!texto) return [];
    return [
      {
        to: t.token,
        title: texto.title,
        body: texto.body,
        sound: 'default',
        priority: 'high',
        channelId: 'together',
        data: { kind: 'together', notificationId: aviso.id, challengeId: aviso.challenge_id },
      },
    ];
  });
  if (mensajes.length === 0) return responder(200, { sent: 0, reason: 'kind' });

  const res = await fetch(EXPO_PUSH, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(mensajes),
  });
  const resultado = (await res.json().catch(() => null)) as { data?: { status: string; details?: { error?: string } }[] } | null;

  // Un teléfono que ya no existe (desinstaló la app) se olvida para no seguir intentando.
  const viejos = (resultado?.data ?? [])
    .map((r, i) => (r.status === 'error' && r.details?.error === 'DeviceNotRegistered' ? mensajes[i].to : null))
    .filter((t): t is string => t !== null);
  if (viejos.length > 0) await sb.from('push_tokens').delete().in('token', viejos);

  return responder(200, { sent: mensajes.length - viejos.length });
});
