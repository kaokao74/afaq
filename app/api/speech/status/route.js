import { NextResponse } from 'next/server';
import { speechMode } from '@/lib/speech-server';
import { ttsState } from '@/lib/tts-state';

export const runtime = 'nodejs';

// بيعرض حالة الصوت: متاح ولا الحصة اليومية خلصت، وإمتى يرجع
export async function GET() {
  const state = ttsState();
  return NextResponse.json({
    mode: speechMode(),
    quota: state.exhausted ? 'exhausted' : 'ok',
    message: state.exhausted ? state.message : null,
    since: state.at,
    retryAt: state.retryAt,
  });
}

// تصفير الحالة يدويًا بعد ما الحصة ترجع
export async function DELETE() {
  const { clearQuota } = await import('@/lib/tts-state');
  clearQuota();
  return NextResponse.json({ ok: true });
}
