// Vercel Function: GET /api/disasters
// Aggregates BMKG + USGS + GDACS + NASA EONET server-side (no CORS issues for browsers/PWA),
// normalises them with the same code the app uses, and caches at the edge for 2 minutes.
import { fetchAllFeeds } from '../src/lib/feeds/normalize';

export async function GET(): Promise<Response> {
  const result = await fetchAllFeeds((url) => fetch(url, { headers: { 'User-Agent': 'Sintas/1.0 (+disaster aggregator)' } }), 12000);
  return new Response(JSON.stringify(result), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=600',
    },
  });
}
