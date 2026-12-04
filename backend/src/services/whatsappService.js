// Klien WhatsApp Cloud API (Meta) — verifikasi webhook, parsing pesan, kirim balasan.
// Dokumentasi: https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks
import crypto from 'node:crypto';

const GRAPH_VERSION = process.env.WA_GRAPH_VERSION || 'v21.0';

export const waConfig = {
  verifyToken: process.env.WA_VERIFY_TOKEN || '',
  accessToken: process.env.WA_ACCESS_TOKEN || '',
  phoneNumberId: process.env.WA_PHONE_NUMBER_ID || '',
  appSecret: process.env.WA_APP_SECRET || '',
  ownerPhone: (process.env.WA_OWNER_PHONE || '').replace(/\D/g, ''),
  graphVersion: GRAPH_VERSION,
};

export function isConfigured() {
  return Boolean(waConfig.verifyToken && waConfig.accessToken && waConfig.phoneNumberId);
}

/** Verifikasi X-Hub-Signature-256 (HMAC SHA256 body mentah dengan app secret). */
export function verifySignature(rawBody, signatureHeader) {
  if (!waConfig.appSecret) return true; // belum diisi -> jangan blokir demo lokal
  if (!signatureHeader || !rawBody) return false;
  const expected = 'sha256=' + crypto.createHmac('sha256', waConfig.appSecret).update(rawBody).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signatureHeader));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Ambil pesan teks dari payload webhook Meta. */
export function extractMessages(payload) {
  const out = [];
  for (const entry of payload?.entry || []) {
    for (const change of entry?.changes || []) {
      const value = change?.value || {};
      const contacts = value.contacts || [];
      for (const msg of value.messages || []) {
        const text =
          msg.type === 'text'
            ? msg.text?.body
            : msg.type === 'button'
              ? msg.button?.text
              : msg.type === 'interactive'
                ? msg.interactive?.button_reply?.title || msg.interactive?.list_reply?.title
                : '';
        if (!text) continue;
        out.push({
          id: msg.id,
          from: String(msg.from || '').replace(/\D/g, ''),
          name: contacts[0]?.profile?.name || null,
          text: String(text).trim(),
          timestamp: Number(msg.timestamp || 0),
        });
      }
    }
  }
  return out;
}

/** Kirim pesan teks balasan. Melempar error bila Graph API menolak. */
export async function sendText(to, body) {
  if (process.env.WA_DRY_RUN === '1') {
    // Mode uji/demo: tidak memanggil Graph API sama sekali.
    return { dryRun: true, to, body: body.slice(0, 4096) };
  }
  if (!isConfigured()) throw new Error('WhatsApp Cloud API belum dikonfigurasi');
  const url = `https://graph.facebook.com/${waConfig.graphVersion}/${waConfig.phoneNumberId}/messages`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${waConfig.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to,
      type: 'text',
      text: { preview_url: false, body: body.slice(0, 4096) },
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`WhatsApp send gagal ${res.status}: ${JSON.stringify(data).slice(0, 200)}`);
  }
  return data;
}

/** Hanya pemilik yang boleh bertanya soal angka keuangan lewat WhatsApp. */
export function isAllowedSender(from) {
  if (!waConfig.ownerPhone) return true; // belum diatur -> izinkan (mode demo)
  return String(from).replace(/\D/g, '') === waConfig.ownerPhone;
}

const seen = new Set();
const MAX_SEEN = 500;

/** Meta mengirim ulang pesan yang sama bila tidak di-ACK cepat; cegah balasan ganda. */
export function isDuplicate(messageId) {
  if (!messageId) return false;
  if (seen.has(messageId)) return true;
  seen.add(messageId);
  if (seen.size > MAX_SEEN) {
    const first = seen.values().next().value;
    seen.delete(first);
  }
  return false;
}

export function _resetDedupe() {
  seen.clear();
}
