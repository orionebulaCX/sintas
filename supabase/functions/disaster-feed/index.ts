// Supabase Edge Function: fetch + normalise all disaster feeds, upsert into public.disaster_events,
// and return the same JSON shape as /api/disasters (so the app can use either as its aggregator).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { fetchAllFeeds } from '../_shared/normalize.ts';

Deno.serve(async () => {
  const result = await fetchAllFeeds((url) => fetch(url), 12000);
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (url && key && result.events.length) {
    const db = createClient(url, key);
    const rows = result.events.map((e) => ({
      id: e.id, source: e.source, type: e.type, title: e.title, time: e.time, lat: e.lat ?? null, lon: e.lon ?? null,
      magnitude: e.magnitude ?? null, severity: e.severity, tsunami: !!e.tsunami, area: e.area ?? null, url: e.url ?? null,
      detail: e.detail ?? null, updated_at: new Date().toISOString(),
    }));
    const { error } = await db.from('disaster_events').upsert(rows, { onConflict: 'id' });
    if (error) result.errors.push('db: ' + error.message);
  }
  return new Response(JSON.stringify(result), {
    headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=120' },
  });
});
