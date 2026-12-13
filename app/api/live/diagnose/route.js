import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/supabase/server';
import { mintToken, ALLOWED_LIVE_MODELS } from '@/lib/live-token';

export const runtime = 'nodejs';
export const maxDuration = 60;

const WS_BASE = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent';

// تشخيص من السيرفر: بنعمل توكن جديد وبنحاول نفتح WebSocket بنفسه،
// وبنرجّع كود الإغلاق وسببه بالحرف من جوجل.
function probe(model, token) {
  return new Promise((resolve) => {
    const started = Date.now();
    const out = { model, opened: false, setupComplete: false, closeCode: null, closeReason: '', ms: 0 };
    let ws;
    try {
      ws = new WebSocket(`${WS_BASE}?access_token=${encodeURIComponent(token)}`);
    } catch (e) {
      resolve({ ...out, error: e.message });
      return;
    }

    const done = (extra = {}) => {
      out.ms = Date.now() - started;
      try { ws.close(); } catch {}
      resolve({ ...out, ...extra });
    };

    ws.onopen = () => {
      out.opened = true;
      ws.send(JSON.stringify({
        setup: {
          model: `models/${model}`,
          generationConfig: { responseModalities: ['TEXT'] },
          inputAudioTranscription: { languageCodes: ['ar-EG'] },
        },
      }));
    };
    ws.onmessage = (ev) => {
      if (String(ev.data).includes('setupComplete')) {
        out.setupComplete = true;
        done();
      }
    };
    ws.onclose = (ev) => done({ closeCode: ev.code, closeReason: ev.reason || '' });
    ws.onerror = (e) => { out.error = e?.message || 'ws error'; };
    setTimeout(() => done({ timeout: true }), 15000);
  });
}

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  const key = process.env.GEMINI_API_KEY;
  if (!key) return NextResponse.json({ error: 'مفيش مفتاح Gemini' }, { status: 501 });

  const results = [];
  for (const model of ALLOWED_LIVE_MODELS) {
    const t = await mintToken(key, model);
    if (t.error) { results.push({ model, tokenError: t.error }); continue; }
    results.push(await probe(model, t.token));
  }

  return NextResponse.json({ results });
}
