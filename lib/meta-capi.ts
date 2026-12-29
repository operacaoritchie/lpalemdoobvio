import { createHash } from 'node:crypto';

/**
 * Meta Conversions API (CAPI) para o formulário do Além do Óbvio.
 *
 * Envia Lead, Contact e LeadWhatsApp com os MESMOS event_id que o Pixel dispara no navegador
 * (`<ref>-lead`, `<ref>-contact`, `<ref>-leadwhatsapp`), para a Meta desduplicar.
 * O PageView também sai pelo servidor (sendMetaPageView), com o mesmo event_id do Pixel (`pv-<hex>`), só com aceite e sem dado pessoal
 * (IP, navegador, _fbp e _fbc).
 * Dados pessoais saem sempre com hash SHA-256 e normalizados. Nada aqui lança erro: falha do CAPI nunca derruba o formulário.
 *
 * Variáveis de ambiente:
 *  - META_CAPI_TOKEN: token de acesso do CAPI. Sem ele, a rota funciona e só registra um aviso.
 *  - META_CAPI_TEST_EVENT_CODE: opcional; manda os eventos para a aba "Testar eventos" do Gerenciador de Eventos.
 *  - META_GRAPH_VERSION: opcional; versão da Graph API (padrão v25.0).
 */

export const META_PIXEL_ID = '28204701035866392';
const GRAPH_VERSION = process.env.META_GRAPH_VERSION || 'v25.0';
const TIMEOUT_MS = 4000;

const sha256 = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');
const stripAccents = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// Normalização da Meta: minúsculas, sem espaços/pontuação conforme o campo. Mantém o mesmo critério de public/v2/index.html (dadosPixel).
export const normalize = {
  email: (v: string) => v.toLowerCase().replace(/\s+/g, ''),
  phone: (v: string) => v.replace(/\D/g, ''),
  name: (v: string) => v.toLowerCase().replace(/[.,'’\-\d]/g, '').replace(/\s+/g, ' ').trim(),
  place: (v: string) => stripAccents(v.toLowerCase()).replace(/[^a-z]/g, ''),
};

function safeDecode(value: string) {
  try { return decodeURIComponent(value); } catch { return value; }
}

function cookie(headers: Headers, name: string) {
  const raw = headers.get('cookie') || '';
  for (const part of raw.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return safeDecode(rest.join('='));
  }
  return '';
}

const FBP_PATTERN = /^fb\.\d\.\d{10,}\.\d+$/;
const FBC_PATTERN = /^fb\.\d\.\d{10,}\.[A-Za-z0-9._-]+$/;

export type MetaLeadInput = {
  reference: string;
  leadId: string;
  pageUrl: string;
  cta: string;
  email: string;
  phone: string; // só dígitos, com o código do país
  name: string;
  city: string;
  clicks: { fbclid: string; fbclidSeenAt: number };
  trackingCookies?: { fbp?: unknown; fbc?: unknown }; // _fbp/_fbc lidos pela página, se o cabeçalho Cookie não trouxer
  headers: Headers;
  now?: number; // ms; para testes
};

export function buildMetaRequest(input: MetaLeadInput) {
  const now = input.now ?? Date.now();
  const { headers } = input;

  // Cidade e estado: o formulário tem prioridade; sem cidade, usa a localização aproximada pelo IP (cabeçalhos da Vercel).
  const city = normalize.place(input.city) || normalize.place(safeDecode(headers.get('x-vercel-ip-city') || ''));
  const state = normalize.place(headers.get('x-vercel-ip-country-region') || '');
  const names = normalize.name(input.name).split(' ').filter(Boolean);
  const firstName = names.shift() || '';
  const lastName = names.join(' ');

  const fbp = [cookie(headers, '_fbp'), input.trackingCookies?.fbp].find((v) => typeof v === 'string' && FBP_PATTERN.test(v)) as string | undefined;
  let fbc = [cookie(headers, '_fbc'), input.trackingCookies?.fbc].find((v) => typeof v === 'string' && FBC_PATTERN.test(v)) as string | undefined;
  if (!fbc && input.clicks.fbclid) fbc = `fb.1.${input.clicks.fbclidSeenAt || now}.${input.clicks.fbclid}`;

  const ip = (headers.get('x-forwarded-for') || '').split(',')[0].trim() || headers.get('x-real-ip') || undefined;
  const hashed = (value: string) => (value ? [sha256(value)] : undefined);

  const userData = Object.fromEntries(
    Object.entries({
      em: hashed(normalize.email(input.email)),
      ph: hashed(normalize.phone(input.phone)),
      fn: hashed(firstName),
      ln: hashed(lastName),
      ct: hashed(city),
      st: hashed(state),
      country: hashed('br'),
      external_id: hashed(input.leadId.toLowerCase()),
      client_ip_address: ip,
      client_user_agent: headers.get('user-agent') || undefined,
      fbp,
      fbc,
    }).filter(([, v]) => v !== undefined),
  );

  const common = {
    event_time: Math.floor(now / 1000),
    event_source_url: input.pageUrl || undefined,
    action_source: 'website',
    user_data: userData,
  };
  const customData = { content_name: 'Além do Óbvio', cta: input.cta };
  const events = [
    { ...common, event_name: 'Lead', event_id: `${input.reference}-lead`, custom_data: customData },
    { ...common, event_name: 'Contact', event_id: `${input.reference}-contact`, custom_data: customData },
    { ...common, event_name: 'LeadWhatsApp', event_id: `${input.reference}-leadwhatsapp`, custom_data: { ...customData, reference: input.reference } },
  ];
  return { data: events };
}

/** Envia os eventos. Nunca lança erro e nunca espera mais que TIMEOUT_MS. */
export async function sendMetaLeadEvents(input: MetaLeadInput) {
  const token = process.env.META_CAPI_TOKEN;
  if (!token) {
    console.warn('meta_capi_skipped: META_CAPI_TOKEN nao configurado');
    return;
  }
  try {
    const testCode = process.env.META_CAPI_TEST_EVENT_CODE;
    const body = { ...buildMetaRequest(input), access_token: token, ...(testCode ? { test_event_code: testCode } : {}) };
    const response = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${META_PIXEL_ID}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      console.error('meta_capi_failed', response.status, detail?.error?.code ?? '', detail?.error?.fbtrace_id ?? '');
    }
  } catch (error) {
    console.error('meta_capi_error', error instanceof Error ? error.name : 'unknown');
  }
}

export const PAGEVIEW_ID_PATTERN = /^pv-[0-9a-f]{12}$/;

export type MetaPageViewInput = {
  eventId: string;
  pageUrl: string;
  headers: Headers;
  now?: number; // ms; para testes
};

/** PageView sem dado pessoal: só IP, navegador e os identificadores _fbp/_fbc que já vêm no cabeçalho Cookie. */
export function buildPageViewRequest(input: MetaPageViewInput) {
  const now = input.now ?? Date.now();
  const { headers } = input;
  const fbp = cookie(headers, '_fbp');
  const fbc = cookie(headers, '_fbc');
  const ip = (headers.get('x-forwarded-for') || '').split(',')[0].trim() || headers.get('x-real-ip') || undefined;
  const userData = Object.fromEntries(
    Object.entries({
      client_ip_address: ip,
      client_user_agent: headers.get('user-agent') || undefined,
      fbp: FBP_PATTERN.test(fbp) ? fbp : undefined,
      fbc: FBC_PATTERN.test(fbc) ? fbc : undefined,
    }).filter(([, v]) => v !== undefined),
  );
  return {
    data: [{
      event_name: 'PageView',
      event_id: input.eventId,
      event_time: Math.floor(now / 1000),
      event_source_url: input.pageUrl || undefined,
      action_source: 'website',
      user_data: userData,
      custom_data: { content_name: 'Além do Óbvio' },
    }],
  };
}

/** Envia o PageView. Nunca lança erro e nunca espera mais que TIMEOUT_MS. */
export async function sendMetaPageView(input: MetaPageViewInput) {
  const token = process.env.META_CAPI_TOKEN;
  if (!token) return;
  try {
    const testCode = process.env.META_CAPI_TEST_EVENT_CODE;
    const body = { ...buildPageViewRequest(input), access_token: token, ...(testCode ? { test_event_code: testCode } : {}) };
    const response = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${META_PIXEL_ID}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      console.error('meta_capi_pageview_failed', response.status, detail?.error?.code ?? '', detail?.error?.fbtrace_id ?? '');
    }
  } catch (error) {
    console.error('meta_capi_pageview_error', error instanceof Error ? error.name : 'unknown');
  }
}
