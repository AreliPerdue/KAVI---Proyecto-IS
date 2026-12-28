/**
 * Edge Function `together-hourly` (spec 14, RF-TG29; T423): la revisión de cada hora de Together. La llama `pg_cron`
 * (con `pg_net`) sin sesión. Junta los retos activos, sus registros, los ajustes y lo ya avisado; las reglas viven en
 * `_shared/together-hourly-rules.ts` (probadas con Jest). Es idempotente: correrla dos veces no repite avisos, porque
 * cada aviso se anota en `together_notices_sent` antes de crearse.
 *
 * Se despliega con `supabase functions deploy together-hourly --no-verify-jwt --use-api`.
 */
import { createClient } from 'npm:@supabase/supabase-js@2';

import { avisosDeLaHora, llave, type AjustesDeLaHora, type RetoDeLaHora } from '../_shared/together-hourly-rules.ts';
import type { RegistroMin } from '../_shared/together-streak.ts';

const PAGINA = 1000;

function responder(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

Deno.serve(async (req) => {
  if (req.method !== 'POST') return responder(405, { error: 'method' });
  const sb = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: filas, error } = await sb
    .from('challenges')
    .select(
      'id, created_by, status, cadence, mode, unit, shared_target, starts_on, ends_on, ended_at, participants:challenge_participants(user_id, status, target, joined_at), pauses:challenge_pauses(from_at, to_at)',
    )
    .eq('status', 'active');
  if (error) return responder(500, { error: error.message });
  const retos = (filas ?? []).map((r) => ({
    ...r,
    shared_target: num(r.shared_target),
    participants: (r.participants ?? []).map((p: { target: unknown }) => ({ ...p, target: num(p.target) })),
    pauses: r.pauses ?? [],
  })) as unknown as RetoDeLaHora[];
  if (retos.length === 0) return responder(200, { retos: 0 });
  const ids = retos.map((r) => r.id);
  const personas = [...new Set(retos.flatMap((r) => r.participants.map((p) => p.user_id)))];

  const registros: RegistroMin[] = [];
  for (let desde = 0; ; desde += PAGINA) {
    const { data, error: e } = await sb
      .from('challenge_checkins')
      .select('challenge_id, user_id, day, minutes, reps')
      .in('challenge_id', ids)
      .order('id')
      .range(desde, desde + PAGINA - 1);
    // Con registros incompletos la racha saldría mal contada: mejor no avisar y esperar a la siguiente hora.
    if (e) return responder(500, { error: e.message });
    registros.push(...((data ?? []) as RegistroMin[]));
    if (!data || data.length < PAGINA) break;
  }
  const [{ data: ajustesFilas, error: e1 }, { data: enviadosFilas, error: e2 }] = await Promise.all([
    sb.from('together_settings').select('user_id, time_zone, quiet_start, quiet_end').in('user_id', personas),
    sb.from('together_notices_sent').select('challenge_id, user_id, key').in('challenge_id', ids),
  ]);
  if (e1 || e2) return responder(500, { error: (e1 ?? e2)?.message });
  const ajustes = new Map<string, AjustesDeLaHora>(
    ((ajustesFilas ?? []) as (AjustesDeLaHora & { user_id: string })[]).map((a) => [a.user_id, a]),
  );
  const enviados = new Set(
    ((enviadosFilas ?? []) as { challenge_id: string; user_id: string; key: string }[]).map((e) => llave(e.challenge_id, e.user_id, e.key)),
  );

  const { terminar, avisos } = avisosDeLaHora({ ahora: new Date(), retos, registros, ajustes, enviados });

  // Terminar avisa a los dos por el trigger de la base (sin "Ana terminó": lo terminó el calendario).
  for (const id of terminar) {
    await sb.from('challenges').update({ status: 'ended', ended_at: new Date().toISOString() }).eq('id', id).eq('status', 'active');
  }

  let creados = 0;
  for (const a of avisos) {
    // Se anota primero: si otra corrida llegó antes, no se repite.
    const { data: nuevo } = await sb
      .from('together_notices_sent')
      .upsert([{ challenge_id: a.challenge, user_id: a.recipient, key: a.key }], { onConflict: 'challenge_id,user_id,key', ignoreDuplicates: true })
      .select('key');
    if (!nuevo || nuevo.length === 0) continue;
    if (a.cubre.length > 0) {
      await sb
        .from('together_notices_sent')
        .upsert(a.cubre.map((key) => ({ challenge_id: a.challenge, user_id: a.recipient, key })), { onConflict: 'challenge_id,user_id,key', ignoreDuplicates: true });
    }
    const { error: e } = await sb.rpc('together_notify', {
      p_recipient: a.recipient,
      p_actor: a.actor,
      p_kind: a.kind,
      p_challenge: a.challenge,
      p_checkin: null,
      p_payload: a.payload,
    });
    if (!e) creados += 1;
  }
  return responder(200, { retos: retos.length, terminados: terminar.length, avisos: creados });
});
