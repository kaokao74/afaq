'use client';
import { useEffect, useState } from 'react';
import { usageLine, usageState } from '@/lib/usage';

// حاسبة الاستخدام: قراءة بس، وبتظهر قبل ما المعلم يبدأ مش بعد ما يفشل
export default function UsageBar({ compact = false }) {
  const [usage, setUsage] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    function load() {
      fetch('/api/usage')
        .then((r) => r.json())
        .then((d) => { if (alive) setUsage(d.usage || null); })
        .catch(() => { if (alive) setFailed(true); });
    }
    load();
    const onChanged = () => load();
    window.addEventListener('afaq-usage-changed', onChanged);
    return () => { alive = false; window.removeEventListener('afaq-usage-changed', onChanged); };
  }, []);

  if (failed || !usage) return null;
  const gen = usage.generate;
  if (!gen || !gen.limit) return null;

  const state = usageState(gen.used, gen.limit);
  const color = state.level === 'out' ? '#B54708' : state.level === 'low' ? '#B54708' : 'inherit';

  return (
    <div className={compact ? 'help' : 'card'} style={compact ? { margin: 0, color } : { padding: 12, marginBottom: 12 }}>
      <div style={{ fontSize: compact ? undefined : 13, color }}>
        {usageLine('generate', gen.used, gen.limit)}
      </div>
      {!compact && usage.chat && usage.chat.limit > 0 && (
        <div className="help" style={{ margin: '4px 0 0' }}>{usageLine('chat', usage.chat.used, usage.chat.limit)}</div>
      )}
      {!compact && state.level === 'out' && (
        <div className="help" style={{ margin: '4px 0 0' }}>
          المخرجات الجاهزة في المخزن بتتخدم من غير حصة — جرّب حزمة درس متجهزة.
        </div>
      )}
    </div>
  );
}
