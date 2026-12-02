// Optional cloud sync (Supabase REST, no SDK). Everything works without it.
import { outboxAll, outboxDelete, kvGet, kvSet } from './db';
import { settings } from './settings';

async function deviceId() {
  let id = await kvGet<string>('deviceId');
  if (!id) { id = crypto.randomUUID?.() || String(Date.now()) + Math.random().toString(16).slice(2); await kvSet('deviceId', id); }
  return id;
}

export async function syncOutbox(): Promise<{ sent: number; pending: number; skipped?: boolean; error?: string }> {
  const { supabaseUrl, supabaseKey } = settings.get();
  const items = await outboxAll();
  if (!supabaseUrl || !supabaseKey) return { sent: 0, pending: items.length, skipped: true };
  if (!navigator.onLine) return { sent: 0, pending: items.length };
  const dev = await deviceId();
  let sent = 0;
  for (const it of items) {
    try {
      const r = await fetch(`${supabaseUrl.replace(/\/$/, '')}/rest/v1/observations`, {
        method: 'POST',
        headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({ device_id: dev, kind: it.kind, ref_id: it.refId, body: it.body, lat: it.lat ?? null, lon: it.lon ?? null, created_at: it.createdAt }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      await outboxDelete(it.seq!);
      sent++;
    } catch (e) {
      return { sent, pending: items.length - sent, error: (e as Error).message };
    }
  }
  return { sent, pending: 0 };
}
