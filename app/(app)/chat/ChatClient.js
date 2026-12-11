'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { usePrefs } from '@/lib/usePrefs';
import { ar, relTime } from '@/lib/format';

// بنعرض **النص** الغامق من غير ما نستخدم مكتبة Markdown كاملة
function Rich({ text }) {
  const parts = String(text || '').split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) =>
    p.length > 4 && p.startsWith('**') && p.endsWith('**')
      ? <strong key={i}>{p.slice(2, -2)}</strong>
      : <span key={i}>{p}</span>
  );
}

export default function ChatClient({ curricula, conversations, conversation, initialMessages }) {
  const router = useRouter();
  const [prefs] = usePrefs();

  const [convId, setConvId] = useState(conversation?.id || null);
  const [messages, setMessages] = useState(
    (initialMessages || []).map((m) => ({ role: m.role, content: m.content, sources: m.sources || [] }))
  );
  const [list, setList] = useState(conversations || []);
  const [showList, setShowList] = useState(false);
  const [curriculumId, setCurriculumId] = useState(conversation?.curriculum_id || '');
  const [pageFrom, setPageFrom] = useState(conversation?.page_from ?? '');
  const [pageTo, setPageTo] = useState(conversation?.page_to ?? '');
  const [showScope, setShowScope] = useState(Boolean(conversation?.page_from || conversation?.page_to));
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const listRef = useRef(null);

  // لما المستخدم يفتح محادثة تانية من اللينك، نحدّث الحالة
  useEffect(() => {
    setConvId(conversation?.id || null);
    setMessages((initialMessages || []).map((m) => ({ role: m.role, content: m.content, sources: m.sources || [] })));
    setCurriculumId(conversation?.curriculum_id || '');
    setPageFrom(conversation?.page_from ?? '');
    setPageTo(conversation?.page_to ?? '');
    setShowScope(Boolean(conversation?.page_from || conversation?.page_to));
    setShowList(false);
  }, [conversation?.id]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, busy]);

  function newChat() {
    setConvId(null);
    setMessages([]);
    setPageFrom('');
    setPageTo('');
    setShowScope(false);
    setShowList(false);
    setError('');
    router.replace('/chat');
  }

  function openConversation(id) {
    if (id === convId) { setShowList(false); return; }
    router.push(`/chat?c=${id}`);
  }

  const scope = pageFrom || pageTo
    ? `صفحات ${pageFrom ? ar(pageFrom) : '١'}–${pageTo ? ar(pageTo) : 'الآخر'}`
    : null;

  async function send(e) {
    e?.preventDefault();
    const q = text.trim();
    if (!q || busy) return;
    setError('');
    setText('');
    setMessages((m) => [...m, { role: 'user', content: q, sources: [] }]);
    setBusy(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          conversationId: convId,
          subject: prefs.subject,
          grade: prefs.grade,
          curriculumId: curriculumId || null,
          pageFrom: pageFrom === '' ? null : Number(pageFrom),
          pageTo: pageTo === '' ? null : Number(pageTo),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'حصلت مشكلة');

      setMessages((m) => [...m, { role: 'assistant', content: data.answer, sources: data.sources || [], warning: data.warning }]);

      // أول رسالة في محادثة جديدة: بنضيفها للقايمة
      if (!convId && data.conversationId) {
        setConvId(data.conversationId);
        setList((l) => [{ id: data.conversationId, title: data.conversationTitle || q.slice(0, 60), updated_at: new Date().toISOString() }, ...l]);
      }
    } catch (err) {
      setError(err.message);
      setMessages((m) => [...m, { role: 'assistant', content: 'معلش، حصلت مشكلة في الاتصال. جرّب تاني.', sources: [] }]);
    } finally {
      setBusy(false);
    }
  }

  const lastQuestion = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
  const lastAnswer = [...messages].reverse().find((m) => m.role === 'assistant');
  const lastSources = lastAnswer?.sources || [];
  const curriculumLabel = curricula.find((c) => c.id === curriculumId);

  return (
    <>
      <div className="head">
        <Link href="/home" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">المساعد</span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button className="chip" onClick={newChat}>＋ جديد</button>
          <button className="chip" onClick={() => setShowList((v) => !v)}>المحادثات</button>
        </div>
      </div>

      <div className="body chat-layout" style={{ paddingBottom: 0 }}>
        <div className="chat-main" style={{ position: 'relative' }}>
        {showList && (
          <div className="card" style={{ position: 'absolute', inset: '0 20px auto 20px', zIndex: 30, padding: 10, maxHeight: '60vh', overflowY: 'auto' }}>
            <div className="h" style={{ fontSize: 11.5, color: '#B93263', padding: '4px 6px' }}>المحادثات السابقة</div>
            {!list.length && <div className="empty">لسه مفيش محادثات.</div>}
            {list.map((c) => (
              <button key={c.id} onClick={() => openConversation(c.id)}
                style={{ display: 'block', width: '100%', textAlign: 'right', padding: '10px 8px', borderBottom: '1px solid #F7E7EE' }}>
                <div style={{ fontSize: 12, fontWeight: c.id === convId ? 700 : 400 }}>{c.title}</div>
                <div className="muted" style={{ fontSize: 10 }}>{relTime(c.updated_at)}</div>
              </button>
            ))}
          </div>
        )}

        <div style={{ marginBottom: 8 }}>
          <select className="select" style={{ padding: '9px 12px', fontSize: 11.5 }}
            value={curriculumId} onChange={(e) => setCurriculumId(e.target.value)}>
            <option value="">تلقائي — {prefs.subject} / {prefs.grade}</option>
            {curricula.map((c) => (
              <option key={c.id} value={c.id}>{c.subject} — {c.grade} ({c.title})</option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 }}>
          <button className="chip" onClick={() => setShowScope((v) => !v)}>
            {scope ? `📄 ${scope}` : 'تحديد صفحات'}
          </button>
          {scope && (
            <button className="chip" onClick={() => { setPageFrom(''); setPageTo(''); }}>
              كل المنهج
            </button>
          )}
        </div>

        {showScope && (
          <div style={{ display: 'flex', gap: 8, marginBottom: 8, alignItems: 'center' }}>
            <input className="input" type="number" min="1" placeholder="من صفحة" value={pageFrom}
              onChange={(e) => setPageFrom(e.target.value)} style={{ padding: '9px 12px', fontSize: 12 }} />
            <input className="input" type="number" min="1" placeholder="إلى صفحة" value={pageTo}
              onChange={(e) => setPageTo(e.target.value)} style={{ padding: '9px 12px', fontSize: 12 }} />
          </div>
        )}

        <div className="chat-list" ref={listRef}>
          {!messages.length && (
            <div className="empty">
              اسأل أي حاجة في المنهج، والمساعد هيقولك الصفحة اللي جاب منها.
              <br />
              مثال: «إزاي أشرح الكسور المتكافئة للرابعة الابتدائي؟»
              <br />
              <span style={{ fontSize: 10.5 }}>كل محادثة بتتحفظ، وتقدر ترجع لها من «المحادثات».</span>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={m.role === 'user' ? 'bubble-user' : 'bubble-ai'}>
              <Rich text={m.content} />
              {m.role === 'assistant' && !!m.sources?.length && (
                <div style={{ marginTop: 10, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {m.sources.map((s, j) => (
                    <span key={j} className="tag">{s.subject} — صفحة {ar(s.page)}</span>
                  ))}
                </div>
              )}
              {m.role === 'assistant' && !!m.sources?.length && (
                <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                  <Link href={`/lesson?lesson=${encodeURIComponent(lastQuestion)}`} className="chip">اعملها خطة درس</Link>
                  <Link href={`/game?lesson=${encodeURIComponent(lastQuestion)}`} className="chip">لعبة عليها</Link>
                </div>
              )}
              {m.warning && <div className="help" style={{ marginTop: 8, color: '#B54708' }}>{m.warning}</div>}
            </div>
          ))}
          {busy && <div className="bubble-ai"><span className="spinner" /> <span className="dots">بيدوّر في المنهج</span></div>}
        </div>

        {error && <div className="err mb8">{error}</div>}

        <form onSubmit={send} className="chat-input-row">
          <input className="chat-input" value={text} onChange={(e) => setText(e.target.value)}
            placeholder="اسأل عن أي حاجة في المنهج…" disabled={busy} aria-label="سؤالك" />
          <button className="chat-send" type="submit" disabled={busy} aria-label="إرسال">↑</button>
        </form>
        </div>

        {/* لوحة السياق — ديسكتوب بس */}
        <aside className="chat-side" aria-label="سياق الإجابة">
          <div className="side-card">
            <div className="side-title">سياق الإجابة</div>
            <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>
              {curriculumLabel ? `${curriculumLabel.subject} — ${curriculumLabel.grade}` : `تلقائي: ${prefs.subject} / ${prefs.grade}`}
            </div>
            <div className="help">{curriculumLabel ? curriculumLabel.title : 'المساعد بيختار المنهج حسب المادة والصف.'}</div>
            <div className="divider" />
            <div className="between">
              <span className="help">الصفحات</span>
              <span className="tag">{scope || 'كل المنهج'}</span>
            </div>
            <button className="btn outline sm mt12" style={{ width: '100%' }} onClick={() => setShowScope((v) => !v)}>
              {showScope ? 'إخفاء تحديد الصفحات' : 'تحديد صفحات معيّنة'}
            </button>
          </div>

          <div className="side-card">
            <div className="side-title">مصادر آخر إجابة</div>
            {!lastSources.length && (
              <div className="help">لسه مفيش مصادر. أول ما تسأل، الصفحات اللي اتقرأ منها هتظهر هنا.</div>
            )}
            {lastSources.map((s, i) => (
              <div key={i} className="between" style={{ padding: '7px 0', borderBottom: i === lastSources.length - 1 ? 'none' : '1px solid var(--line-2)' }}>
                <span style={{ fontSize: 12 }}>{s.subject}</span>
                <span className="tag">صفحة {ar(s.page)}</span>
              </div>
            ))}
          </div>

          <div className="side-card">
            <div className="side-title">حوّل السؤال لـ</div>
            <div className="stack" style={{ gap: 8 }}>
              <Link href={`/lesson?lesson=${encodeURIComponent(lastQuestion)}`} className="btn outline sm" style={{ width: '100%' }}>خطة درس</Link>
              <Link href={`/game?lesson=${encodeURIComponent(lastQuestion)}`} className="btn outline sm" style={{ width: '100%' }}>لعبة على الدرس</Link>
              <Link href={`/exam?lesson=${encodeURIComponent(lastQuestion)}`} className="btn outline sm" style={{ width: '100%' }}>أسئلة واختبار</Link>
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
