import { Suspense } from 'react';
import JoinClient from './JoinClient';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'دخول اللعبة — أُفُق', robots: { index: false, follow: false } };

export default function JoinPage() {
  return (
    <Suspense fallback={<div className="pub-wrap"><main className="pub-card pub-empty"><h2>لحظة…</h2></main></div>}>
      <JoinClient />
    </Suspense>
  );
}
