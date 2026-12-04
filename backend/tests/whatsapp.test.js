// Tes webhook WhatsApp Cloud API. Tidak butuh database maupun koneksi Meta (WA_DRY_RUN=1).
process.env.WA_VERIFY_TOKEN = 'test-verify-token';
process.env.WA_ACCESS_TOKEN = 'test-access-token';
process.env.WA_PHONE_NUMBER_ID = '1234567890';
process.env.WA_APP_SECRET = 'test-app-secret';
process.env.WA_OWNER_PHONE = '628111222333';
process.env.WA_DRY_RUN = '1';
process.env.DATABASE_URL ||= 'postgresql://x:***@127.0.0.1:1/none';
process.env.DIRECT_URL ||= process.env.DATABASE_URL;

import crypto from 'node:crypto';
import { describe, expect, it, beforeEach } from 'vitest';
import request from 'supertest';

const { createApp } = await import('../src/app.js');
const wa = await import('../src/services/whatsappService.js');

const app = createApp();
const sign = (body) => 'sha256=' + crypto.createHmac('sha256', 'test-app-secret').update(body).digest('hex');

const payload = (text, from = '628111222333', id = 'wamid.TEST1') => ({
  object: 'whatsapp_business_account',
  entry: [{
    id: 'WABA',
    changes: [{
      field: 'messages',
      value: {
        messaging_product: 'whatsapp',
        contacts: [{ profile: { name: 'Faiz' }, wa_id: from }],
        messages: [{ from, id, timestamp: '1770000000', type: 'text', text: { body: text } }],
      },
    }],
  }],
});

describe('verifikasi webhook', () => {
  it('token benar -> 200 dan mengembalikan challenge', async () => {
    const res = await request(app).get('/webhook/whatsapp?hub.mode=subscribe&hub.verify_token=test-verify-token&hub.challenge=12345');
    expect(res.status).toBe(200);
    expect(res.text).toBe('12345');
  });

  it('token salah -> 403', async () => {
    const res = await request(app).get('/webhook/whatsapp?hub.mode=subscribe&hub.verify_token=salah&hub.challenge=12345');
    expect(res.status).toBe(403);
  });

  it('mode bukan subscribe -> 403', async () => {
    const res = await request(app).get('/webhook/whatsapp?hub.mode=unsubscribe&hub.verify_token=test-verify-token&hub.challenge=x');
    expect(res.status).toBe(403);
  });
});

describe('signature payload', () => {
  it('signature tidak valid -> 401', async () => {
    const body = JSON.stringify(payload('halo'));
    const res = await request(app).post('/webhook/whatsapp').set('Content-Type', 'application/json')
      .set('x-hub-signature-256', 'sha256=deadbeef').send(body);
    expect(res.status).toBe(401);
  });

  it('signature valid -> 200 dan pesan diproses', async () => {
    const body = JSON.stringify(payload('Berapa penjualan hari ini?'));
    const res = await request(app).post('/webhook/whatsapp').set('Content-Type', 'application/json')
      .set('x-hub-signature-256', sign(body)).send(body);
    expect(res.status).toBe(200);
    expect(res.body.data.handled).toBe(1);
  });

  it('payload tanpa pesan -> handled 0', async () => {
    const body = JSON.stringify({ object: 'whatsapp_business_account', entry: [] });
    const res = await request(app).post('/webhook/whatsapp').set('Content-Type', 'application/json')
      .set('x-hub-signature-256', sign(body)).send(body);
    expect(res.status).toBe(200);
    expect(res.body.data.handled).toBe(0);
  });
});

describe('util WhatsApp', () => {
  beforeEach(() => wa._resetDedupe());

  it('extractMessages mengambil teks dan nomor pengirim', () => {
    const msgs = wa.extractMessages(payload('Halo kak'));
    expect(msgs).toHaveLength(1);
    expect(msgs[0]).toMatchObject({ from: '628111222333', text: 'Halo kak', id: 'wamid.TEST1' });
  });

  it('extractMessages mengabaikan pesan non-teks tanpa isi', () => {
    const p = payload('x');
    p.entry[0].changes[0].value.messages[0] = { from: '628111222333', id: 'wamid.X', type: 'image' };
    expect(wa.extractMessages(p)).toEqual([]);
  });

  it('pesan duplikat dikenali (Meta bisa mengirim ulang)', () => {
    expect(wa.isDuplicate('wamid.A')).toBe(false);
    expect(wa.isDuplicate('wamid.A')).toBe(true);
    expect(wa.isDuplicate('wamid.B')).toBe(false);
  });

  it('hanya nomor pemilik yang diizinkan', () => {
    expect(wa.isAllowedSender('628111222333')).toBe(true);
    expect(wa.isAllowedSender('+62 811-1222-333')).toBe(true);
    expect(wa.isAllowedSender('628999999999')).toBe(false);
  });

  it('verifySignature menolak body yang diubah', () => {
    const body = JSON.stringify(payload('halo'));
    expect(wa.verifySignature(body, sign(body))).toBe(true);
    expect(wa.verifySignature(body + ' ', sign(body))).toBe(false);
    expect(wa.verifySignature(body, '')).toBe(false);
  });

  it('sendText dalam mode dry-run tidak memanggil jaringan', async () => {
    const res = await wa.sendText('628111222333', 'halo');
    expect(res).toMatchObject({ dryRun: true });
  });
});
