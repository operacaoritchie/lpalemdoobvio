import { after } from 'next/server';
import { PAGEVIEW_ID_PATTERN, sendMetaPageView } from '@/lib/meta-capi';

export const runtime = 'nodejs';

const noContent = () => new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });

/**
 * PageView da Meta pelo servidor. A página só chama esta rota depois do "Aceitar" do banner e usa o mesmo event_id do Pixel.
 * Não recebe nem grava dado pessoal. Pedidos inválidos, de outro site ou sem aceite viram 204 sem enviar nada.
 */
export async function POST(request: Request) {
  const origin = request.headers.get('origin') || '';
  const host = request.headers.get('host') || '';
  let originHost = '';
  try { originHost = new URL(origin).host; } catch { /* origem ausente ou inválida */ }
  if (!originHost || originHost !== host) return noContent();

  let data: Record<string, unknown> = {};
  try { data = await request.json(); } catch { return noContent(); }
  if (data.tracking_consent !== true) return noContent();
  const eventId = typeof data.event_id === 'string' ? data.event_id : '';
  if (!PAGEVIEW_ID_PATTERN.test(eventId)) return noContent();

  // Só aceita endereço do próprio site.
  let pageUrl = '';
  try {
    const url = new URL(typeof data.page === 'string' ? data.page.slice(0, 500) : '');
    if (url.host === host) pageUrl = url.toString();
  } catch { /* sem endereço */ }

  after(() => sendMetaPageView({ eventId, pageUrl, headers: request.headers }));
  return noContent();
}
