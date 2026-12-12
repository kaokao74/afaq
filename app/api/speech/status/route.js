import { NextResponse } from 'next/server';
import { speechMode } from '@/lib/speech-server';

export const runtime = 'nodejs';

export async function GET() {
  return NextResponse.json({ mode: speechMode() });
}
