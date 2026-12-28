import { randomBytes } from 'node:crypto';
import { after } from 'next/server';
import { sendMetaLeadEvents } from '@/lib/meta-capi';

export const runtime = 'nodejs';

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

function reference() {
  return `AO-${randomBytes(3).toString('hex').toUpperCase().slice(0, 4)}`;
}

// Identificadores de clique enviados pela página (só existem depois do aceite de cookies). Valores fora do formato são descartados.
const CLICK_ID_PATTERN = /^[A-Za-z0-9._-]{1,255}$/;
function clickIds(raw: unknown) {
  const source = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const pick = (key: string) => (typeof source[key] === 'string' && CLICK_ID_PATTERN.test(source[key] as string) ? (source[key] as string) : '');
  const seenAt = Number(source.fbclid_ts);
  return {
    gclid: pick('gclid'),
    gbraid: pick('gbraid'),
    wbraid: pick('wbraid'),
    fbclid: pick('fbclid'),
    // Quando o fbclid foi visto pela primeira vez (ms). Usado depois para montar o _fbc.
    fbclidSeenAt: Number.isFinite(seenAt) && seenAt > 0 && seenAt <= Date.now() ? seenAt : 0,
  };
}

export async function POST(request: Request) {
  let input: unknown;
  try { input = await request.json(); } catch { return json({ error: 'Envie os dados do formulário em JSON.' }, 400); }
  if (!input || typeof input !== 'object') return json({ error: 'Dados inválidos.' }, 400);
  const data = input as Record<string, unknown>;
  const webhookUrl = process.env.FORM_WEBHOOK_URL;
  if (data.type === 'cta_click') {
    const ref = typeof data.reference === 'string' && data.reference ? data.reference : reference();
    const tracking = data.tracking && typeof data.tracking === 'object' ? data.tracking : {};
    const payload = { tipo_evento: 'clique_whatsapp', codigo_de_referencia: ref, cta: data.cta || 'cta', pagina: data.page || '', data_e_hora: new Date().toISOString(), rastreio: tracking, rastreio_texto: data.tracking_text || '', origem: 'alem_do_obvio' };
    if (!webhookUrl) return json({ ok: true, reference: ref, webhook: 'not_configured' });
    try {
      const response = await fetch(webhookUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(process.env.FORM_WEBHOOK_TOKEN ? { Authorization: `Bearer ${process.env.FORM_WEBHOOK_TOKEN}` } : {}), 'X-Event-Key': 'alem_do_obvio_whatsapp_click', 'X-Reference': ref }, body: JSON.stringify(payload), signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error(`webhook_${response.status}`);
      return json({ ok: true, reference: ref });
    } catch {
      console.error('alem_do_obvio_cta_webhook_failed');
      return json({ ok: false }, 503);
    }
  }
  if (!webhookUrl) return json({ error: 'O webhook ainda não foi configurado.' }, 503);
  const text = (key: string, max = 200) => (typeof data[key] === 'string' ? String(data[key]).trim().slice(0, max) : '');
  const required = ['name', 'whatsapp', 'email', 'city', 'profession', 'experience', 'fullFace', 'difficulty', 'attended'];
  if (required.some(field => !text(field)) || data.consent !== true) return json({ error: 'Preencha todos os campos obrigatórios e aceite o contato pelo WhatsApp.' }, 422);
  const phone = text('whatsapp', 30).replace(/\D/g, '');
  if (phone.length < 10 || phone.length > 15) return json({ error: 'Informe um WhatsApp válido, com DDD.' }, 422);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text('email'))) return json({ error: 'Informe um e-mail válido.' }, 422);

  const ref = typeof data.reference === 'string' && /^AO-[0-9A-F]{4}$/.test(data.reference) ? data.reference : reference();
  const tracking = data.tracking && typeof data.tracking === 'object' ? data.tracking : {};
  // Consentimento de cookies/rastreamento (aviso da página), diferente do aceite de contato por WhatsApp (data.consent).
  const trackingConsent = data.tracking_consent === true;
  const clicks = clickIds(trackingConsent ? data.click_ids : undefined);
  const leadId = typeof data.lead_id === 'string' && /^[a-f0-9]{32}$/i.test(data.lead_id) ? data.lead_id.toLowerCase() : randomBytes(16).toString('hex');
  const payload = {
    id_do_lead: leadId,
    nome_completo: text('name'),
    whatsapp: phone,
    email: text('email'),
    cidade: text('city'),
    profissao: text('profession'),
    tempo_de_atuacao: text('experience'),
    faz_harmonizacao_facial: text('fullFace'),
    maior_dificuldade: text('difficulty'),
    faturamento_anual: text('revenue'),
    ja_fez_curso_com_dr_ritchie: text('attended'),
    instagram: text('instagram'),
    registro_profissional: text('registry'),
    consentimento_whatsapp: true,
    cta: text('cta', 60),
    pagina: text('page', 500),
    codigo_de_referencia: ref,
    data_e_hora: new Date().toISOString(),
    rastreio: tracking,
    gclid: clicks.gclid,
    gbraid: clicks.gbraid,
    wbraid: clicks.wbraid,
    fbclid: clicks.fbclid,
    consentimento_rastreamento: trackingConsent,
    origem: 'alem_do_obvio',
  };
  try {
    const response = await fetch(webhookUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(process.env.FORM_WEBHOOK_TOKEN ? { Authorization: `Bearer ${process.env.FORM_WEBHOOK_TOKEN}` } : {}), 'X-Event-Key': 'alem_do_obvio_lead', 'X-Reference': ref }, body: JSON.stringify(payload), signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`webhook_${response.status}`);
  } catch {
    console.error('alem_do_obvio_webhook_failed');
    return json({ error: 'Não conseguimos enviar seus dados agora. Tente novamente em instantes.' }, 503);
  }

  // Lead salvo: manda Lead, Contact e LeadWhatsApp para a Conversions API da Meta, só com o aceite de cookies.
  // Roda depois da resposta (after) e com timeout curto; qualquer falha é registrada e ignorada.
  if (trackingConsent) {
    try {
      const trackingCookies = tracking as { _fbp?: unknown; _fbc?: unknown };
      after(() => sendMetaLeadEvents({
        reference: ref,
        leadId,
        pageUrl: text('page', 500),
        cta: text('cta', 60),
        email: text('email'),
        phone,
        name: text('name'),
        city: text('city'),
        clicks: { fbclid: clicks.fbclid, fbclidSeenAt: clicks.fbclidSeenAt },
        trackingCookies: { fbp: trackingCookies._fbp, fbc: trackingCookies._fbc },
        headers: request.headers,
      }));
    } catch {
      console.error('meta_capi_schedule_failed');
    }
  }
  return json({ ok: true, reference: ref });
}
