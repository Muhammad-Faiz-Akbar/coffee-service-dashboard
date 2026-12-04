// Webhook WhatsApp Cloud API.
// Dipasang TANPA autentikasi (Meta yang memanggil), keamanan lewat X-Hub-Signature-256.
//
// GET  /webhook/whatsapp -> verifikasi langganan (hub.challenge)
// POST /webhook/whatsapp -> terima pesan, jawab lewat asisten AI + data toko
import { Router } from 'express';
import { asyncHandler } from '../utils/errors.js';
import { callAi, AiUnavailableError } from '../services/aiClient.js';
import { buildChatContext } from '../services/chatContext.js';
import {
  extractMessages, isAllowedSender, isConfigured, isDuplicate, sendText, verifySignature, waConfig,
} from '../services/whatsappService.js';

const router = Router();

const GREETING =
  'Halo! Saya asisten Coffee Service. Tanyakan soal penjualan, menu, pengeluaran, atau minta saran bisnis.';
const NOT_OWNER =
  'Halo! Nomor ini khusus untuk pemilik Coffee Service. Untuk pesanan, silakan hubungi kasir atau datang langsung ke toko.';
const FALLBACK = 'Maaf, layanan AI sedang sibuk. Coba lagi beberapa saat lagi ya.';

/** GET: verifikasi webhook dari Meta. */
router.get('/whatsapp', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && waConfig.verifyToken && token === waConfig.verifyToken) {
    return res.status(200).send(String(challenge ?? ''));
  }
  return res.status(403).json({ status: 'fail', message: 'Verifikasi webhook gagal.' });
});

/** POST: pesan masuk. Selalu balas 200 cepat agar Meta tidak mengulang kiriman. */
router.post(
  '/whatsapp',
  asyncHandler(async (req, res) => {
    if (!verifySignature(req.rawBody, req.get('x-hub-signature-256'))) {
      return res.status(401).json({ status: 'fail', message: 'Signature tidak valid.' });
    }
    if (!isConfigured()) {
      // Konfigurasi belum lengkap: terima payload (untuk uji) tanpa mengirim balasan.
      return res.json({ status: 'success', data: { configured: false, handled: 0 } });
    }

    const messages = extractMessages(req.body);
    res.json({ status: 'success', data: { configured: true, handled: messages.length } });

    for (const msg of messages) {
      if (isDuplicate(msg.id)) continue;
      try {
        if (!isAllowedSender(msg.from)) {
          await sendText(msg.from, NOT_OWNER);
          continue;
        }
        let reply = GREETING;
        if (msg.text && !/^(halo|hai|hi|hello|pagi|siang|malam)\b/i.test(msg.text)) {
          const context = await buildChatContext();
          const result = await callAi('/chat', { message: msg.text, context });
          reply = result?.reply || FALLBACK;
        }
        await sendText(msg.from, reply);
      } catch (err) {
        if (!(err instanceof AiUnavailableError)) console.warn('[wa] gagal membalas:', err.message);
        try {
          await sendText(msg.from, FALLBACK);
        } catch (sendErr) {
          console.warn('[wa] gagal kirim pesan fallback:', sendErr.message);
        }
      }
    }
  }),
);

export default router;
