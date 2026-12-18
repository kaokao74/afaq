// ===========================================================
// طبقة التوليد: Gemini (مجاني) أو Groq (مجاني) أو وضع تجريبي
// مفيش أي SDK — fetch مباشر، والمفاتيح من env بس
// ===========================================================
import { demoOutput, demoChat } from './demo.js';
import { CALL_TIMEOUT_MS, createBudget } from './budget.js';

// ===========================================================
// تطبيع رد الشات قبل ما يروح للواجهة
// الموديل أحيانًا بيرجّع JSON أو نصوص فيها \n حرفية، والمستخدم
// لازم يشوف كلام عادي مش أقواس
// ===========================================================
export function normalizeChatText(raw) {
  let t = String(raw || '').trim();
  if (!t) return '';

  const KEYS = ['reply', 'answer', 'content', 'text', 'message', 'response', 'output', 'result'];

  function pick(obj) {
    for (const k of KEYS) {
      if (typeof obj?.[k] === 'string') return obj[k];
    }
    return null;
  }

  let s = t.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();

  const looksJson = s.startsWith('{') || new RegExp(`["'](?:${KEYS.join('|')})["']\\s*:`).test(s);
  if (looksJson) {
    let extracted = null;
    try {
      extracted = pick(JSON.parse(s));
    } catch {
      // JSON مكسور (مقفول ناقص أو فيه كلام حواليه): بناخد أول قيمة نصية معروفة
      const re = new RegExp(`["'](?:${KEYS.join('|')})["']\\s*:\\s*(["'])([\\s\\S]*?)\\1\\s*[,}]`);
      const m = s.match(re);
      if (m) extracted = m[2];
      if (!extracted) {
        const re2 = new RegExp(`["']?(?:${KEYS.join('|')})["']?\\s*:\\s*([\\s\\S]+)$`);
        const m2 = s.match(re2);
        if (m2) extracted = m2[1];
      }
    }
    if (typeof extracted === 'string' && extracted.trim()) s = extracted;
  }

  // أي بقايا مفتاح في الأول أو قوس في الآخر
  const leading = new RegExp(`^[\\s{]*["']?(?:${KEYS.join('|')})["']?\\s*:\\s*["']?`, 'i');
  if (leading.test(s)) s = s.replace(leading, '');
  s = s.replace(/["']?\s*,?\s*\}?\s*$/, '');

  // فك أي إسكيب فضل حرفي
  s = s
    .replace(/\\n/g, '\n')
    .replace(/\\t/g, '\t')
    .replace(/\\"/g, '"')
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));

  return s.trim();
}

export function activeProvider() {
  const p = (process.env.LLM_PROVIDER || '').trim().toLowerCase();
  if (p === 'gemini' && process.env.GEMINI_API_KEY) return 'gemini';
  if (p === 'groq' && process.env.GROQ_API_KEY) return 'groq';
  if (p === 'demo') return 'demo';
  // مفيش اختيار صريح: نمشي بالمفتاح المتاح
  if (process.env.GEMINI_API_KEY) return 'gemini';
  if (process.env.GROQ_API_KEY) return 'groq';
  return 'demo';
}

// سلسلة المزوّدين: Gemini الأول، وبعده Groq، وبعدهم وضع تجريبي.
// الصور (تصحيح الأوراق) بتتحاج Gemini بس، فمفيش تحويل ليها.
export function providerChain({ images = [] } = {}) {
  if ((process.env.LLM_PROVIDER || '').trim().toLowerCase() === 'demo') return ['demo'];
  if (images.length) return process.env.GEMINI_API_KEY ? ['gemini'] : [];
  const chain = [];
  // لو المستخدم حدّد مزوّد صريح، بنبدأ بيه
  const pref = (process.env.LLM_PROVIDER || '').trim().toLowerCase();
  if (pref === 'groq' && process.env.GROQ_API_KEY) chain.push('groq');
  if (process.env.GEMINI_API_KEY) chain.push('gemini');
  if (process.env.GROQ_API_KEY && !chain.includes('groq')) chain.push('groq');
  return chain;
}

export function providerLabel() {
  const p = activeProvider();
  return p === 'demo' ? 'وضع تجريبي (بدون مفتاح)' : p === 'gemini' ? 'Gemini (مجاني)' : 'Groq (مجاني)';
}

// ===========================================================
// قراءة JSON من رد الموديل
// الموديلات بترجّع أحيانًا ```json، أو كلام قبل/بعد، أو JSON مقصوص
// ===========================================================

// بياخد أول كائن متوازن {...} من النص (بيحترم النصوص اللي جوه)
function extractBalanced(text) {
  const start = text.indexOf('{');
  if (start === -1) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') { inStr = true; continue; }
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return text.slice(start); // مفتوح لآخره: بنصلحه بعدين
}

// إصلاحات شائعة: فاصلة زايدة، نص مش مقفول، أقواس ناقصة
function repairJson(chunk) {
  let t = chunk.trim();
  t = t.replace(/,\s*([}\]])/g, '$1');           // فاصلة قبل قوس
  t = t.replace(/([}\]])\s*,?\s*$/, '$1');      // أي زيادة بعد آخر قوس

  let inStr = false;
  let esc = false;
  const stack = [];
  for (const ch of t) {
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === '{' || ch === '[') stack.push(ch);
    else if (ch === '}' || ch === ']') stack.pop();
  }
  if (inStr) t += '"';
  while (stack.length) t += stack.pop() === '{' ? '}' : ']';
  return t;
}

export function parseJSON(text) {
  if (!text) throw new Error('الخدمة مارجّعتش رد دلوقتي. جرّب تاني.');
  const cleaned = String(text).replace(/```(?:json|JSON)?/g, '').trim();
  const chunk = extractBalanced(cleaned);
  if (!chunk) throw new Error('مفيش كائن JSON في الرد');

  const candidates = [chunk, repairJson(chunk), repairJson(chunk).replace(/,\s*([}\]])/g, '$1')];
  for (const c of candidates) {
    try {
      const v = JSON.parse(c);
      if (v && typeof v === 'object') return v;
    } catch {}
  }
  throw new Error('الرد مش JSON صالح');
}

export const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';

// موديلات Gemini المجانية بترتيب المحاولة: الأساسي، وبعده بديل أخف.
// كلهم Free tier — فلو الأول ضرب 429 أو 503 بنجرّب اللي بعده بدل ما نرجّع خطأ.
export function geminiModels() {
  const list = [
    process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL,
    process.env.GEMINI_MODEL_FALLBACK || 'gemini-3.8-flash',
    process.env.GEMINI_MODEL_FALLBACK2 || 'gemini-3.5-flash-lite',
  ].map((m) => String(m || '').trim()).filter(Boolean);
  return Array.from(new Set(list));
}

// انتظار قصير بين المحاولات (تراكمي مع عشوائية بسيطة عشان ما نتزاحمش)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const backoffMs = (attempt) => (attempt === 1 ? 700 : 1800) + Math.floor(Math.random() * 250);

// طابور بسيط جوه النسخة الواحدة من السيرفر: سقف للنداءات المتزامنة
// (ده مش طابور دائم بين النسخ — الدائم محتاج جدول في الداتابيز)
const MAX_CONCURRENT = Math.max(1, Number(process.env.LLM_MAX_CONCURRENT) || 3);
let activeCalls = 0;
const waiters = [];
export function queueDepth() {
  return { active: activeCalls, waiting: waiters.length, max: MAX_CONCURRENT };
}
async function withSlot(fn) {
  if (activeCalls >= MAX_CONCURRENT) await new Promise((resolve) => waiters.push(resolve));
  activeCalls += 1;
  try {
    return await fn();
  } finally {
    activeCalls -= 1;
    const next = waiters.shift();
    if (next) next();
  }
}

// بيحوّل أخطاء Gemini لرسالة عربي مفهومة
export function friendlyGeminiError(status, body) {
  const b = String(body || '');
  if (/API_KEY_INVALID|API key not valid/i.test(b)) return 'مفتاح Gemini مش صالح. راجع GEMINI_API_KEY في .env.local.';
  if (/API key expired/i.test(b)) return 'مفتاح Gemini منتهي. اعمل مفتاح جديد من aistudio.google.com.';
  if (status === 404 || /NOT_FOUND/i.test(b)) {
    return 'خدمة التوليد مش متاحة للحساب ده دلوقتي. راجع إعدادات الخدمة.';
  }
  if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(b)) return 'خلصت حصتك المجانية النهاردة، جرّب بكرة.';
  if (status === 403) return 'الحساب مش مسموح له بخدمة التوليد دي. راجع إعدادات المشروع.';
  if (status >= 500) return 'خدمة Gemini عندها مشكلة دلوقتي. جرّب بعد شوية.';
  return `Gemini رجّع خطأ ${status}: ${b.slice(0, 160)}`;
}

const MAX_TOKENS = Math.max(2048, Number(process.env.LLM_MAX_OUTPUT_TOKENS) || 8192);

async function callGemini({ system, user, json, images = [], maxTokens = MAX_TOKENS, timeoutMs = CALL_TIMEOUT_MS, model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL }) {
  const key = process.env.GEMINI_API_KEY;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`;

  // Gemini 4 بيبدأ بـ high افتراضيًا، والتفكير بيتحسب من نفس حد التوكنز
  // فخطة درس عربي طويلة بتتقص. للـJSON بننزّل التفكير لـlow.
  const level = (process.env.GEMINI_THINKING_LEVEL || (json ? 'low' : 'medium')).trim().toLowerCase();

  const body = (withThinking) => JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: [{
      role: 'user',
      parts: [
        { text: user },
        ...(Array.isArray(images) ? images : []).map((im) => ({
          inline_data: { mime_type: im.mimeType || 'image/png', data: im.data },
        })),
      ],
    }],
    generationConfig: {
      temperature: 0.6,
      maxOutputTokens: maxTokens,
      ...(json ? { responseMimeType: 'application/json' } : {}),
      ...(withThinking && level !== 'off' ? { thinkingConfig: { thinkingLevel: level } } : {}),
    },
  });

  const send = (withThinking) => fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body(withThinking),
    signal: AbortSignal.timeout(timeoutMs),
  });

  let res = await send(true);
  if (!res.ok) {
    const errText = await res.text();
    // لو الموديل/الإصدار مش فاهم thinkingConfig، بنبعت من غيره بدل ما نفشل
    if (res.status === 400 && /thinking/i.test(errText) && level !== 'off') {
      console.warn('[afaq] thinkingConfig مرفوض من الموديل، هنبعت من غيره:', errText.slice(0, 200));
      res = await send(false);
      if (!res.ok) {
        const err = new Error(friendlyGeminiError(res.status, await res.text()));
        err.status = res.status;
        throw err;
      }
    } else {
      const err = new Error(friendlyGeminiError(res.status, errText));
      err.status = res.status;
      throw err;
    }
  }

  const data = await res.json();
  const cand = data?.candidates?.[0];
  const parts = cand?.content?.parts || [];
  const text = parts.map((p) => p.text || '').join('');

  if (cand?.finishReason === 'MAX_TOKENS') {
    throw new Error('المخرج اتقص لأنه طال. جرّب تاني، أو اطلب حاجة أقل.');
  }
  if (!text) {
    const why = cand?.finishReason || data?.promptFeedback?.blockReason || 'رد فاضي';
    throw new Error(`Gemini مرجّعش نص (${why}).`);
  }
  return text;
}

async function callGroq({ system, user, json, maxTokens = MAX_TOKENS, timeoutMs = CALL_TIMEOUT_MS, model = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile' }) {
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.6,
      max_tokens: maxTokens,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      ...(json ? { response_format: { type: 'json_object' } } : {}),
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    const err = new Error(`Groq: ${res.status} ${(await res.text()).slice(0, 200)}`);
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  return data?.choices?.[0]?.message?.content || '';
}

// مخرج JSON منظّم لأي أداة
const DEFAULT_SYSTEM = 'أنت مساعد تعليمي لمدرسي المرحلة الابتدائية في مصر. اتبع التعليمات بدقة، واكتب بالعربي، ورد بالشكل المطلوب بس.';

// بعض المسارات بتبعت البرومبت كنص؛ بنلفه هنا عشان يتبعت صح
export function asPrompt(prompt) {
  if (typeof prompt === 'string') return { system: DEFAULT_SYSTEM, user: prompt };
  return prompt || { system: DEFAULT_SYSTEM, user: '' };
}

// أنواع ليها نموذج جاهز في الوضع التجريبي (محتوى كامل، مش فاضي)
const DEMO_KINDS = new Set(['lesson', 'exam', 'game', 'worksheet', 'simplify', 'slides', 'script', 'doc', 'prep', 'story', 'bank', 'levels', 'deck']);

export const DEMO_NOTICE = 'وضع تجريبي: مفيش مفتاح موديل متظبط، فالمخرج ده نموذج جاهز للعرض بس — مش توليد لمحتوى درسك. حط GEMINI_API_KEY في إعدادات الموقع وبعدها كل مخرج بيتولّد من منهجك.';
export const DEMO_CHAT_NOTICE = 'وضع تجريبي: مفيش مفتاح موديل متظبط، فالرد ده نموذج جاهز مش توليد. حط GEMINI_API_KEY في إعدادات الموقع.';

export const NO_KEY_NOTICE = 'مفيش مفتاح موديل متظبط (GEMINI_API_KEY)، والنوع ده مالوش نموذج جاهز. محتاج المفتاح عشان يشتغل.';

function demoResult(kind, params) {
  const has = DEMO_KINDS.has(kind);
  return {
    data: demoOutput(kind, params),
    model: 'demo',
    provider: 'demo',
    demo: has,
    failover: null,
    warning: has ? DEMO_NOTICE : NO_KEY_NOTICE,
  };
}

export async function runJSON({ kind, prompt, params, images = [] }) {
  prompt = asPrompt(prompt);
  const chain = providerChain({ images });
  if (!chain.length) return demoResult(kind, params);

  const tried = [];
  let lastError = null;
  let raw = '';
  const budget = createBudget();
  let timedOut = false;

  outer:
  for (const provider of chain) {
    if (provider === 'demo') break;
    // لكل مزوّد: موديلات بترتيب، ولكل موديل محاولتين. الفشل المؤقت
    // (5xx أو شبكة) بياخد انتظار قصير ومحاولة تانية، والفشل النهائي
    // (429 / مفتاح غلط) بينقل على الموديل اللي بعده على طول.
    const models = provider === 'gemini'
      ? geminiModels()
      : [process.env.GROQ_MODEL || 'llama-3.3-70b-versatile'];
    for (const model of models) {
      for (let attempt = 1; attempt <= 2; attempt += 1) {
        const left = budget.left();
        if (left < 3000) {
          timedOut = true;
          const err = new Error('التوليد عدّى الوقت المسموح');
          err.code = 'chain_timeout';
          lastError = err;
          break outer;
        }
        const timeoutMs = Math.min(CALL_TIMEOUT_MS, left);
        try {
          const p = attempt === 1
            ? prompt
            : { ...prompt, system: prompt.system + '\n\nمهم جدًا: رجّع كائن JSON واحد صالح بس، من غير أي كلام قبله أو بعده، ومن غير ```، وقفل كل الأقواس والنصوص.' };
          raw = await withSlot(() => (provider === 'gemini'
            ? callGemini({ ...p, json: true, images, timeoutMs, model })
            : callGroq({ ...p, json: true, timeoutMs, model })));
          const data = parseJSON(raw);
          return {
            data,
            model,
            provider,
            failover: tried.length ? tried : null,
            warning: null,
          };
        } catch (e) {
          lastError = e;
          console.error(`[afaq] فشل التوليد (${kind}) ${model} محاولة ${attempt}/2: ${e.message}`);
          if (raw) console.error(`[afaq] أول ٣٠٠ حرف من رد الموديل: ${String(raw).slice(0, 300)}`);
          const st = Number(e.status) || 0;
          // 429 أو مفتاح غلط: مفيش فايدة من نفس الموديل — نقلب على اللي بعده
          if (st === 429 || st === 401 || st === 403
            || /429|RESOURCE_EXHAUSTED|quota|API_KEY_INVALID|API key not valid|حصة/i.test(String(e.message || ''))) break;
          // فشل مؤقت: نستنى شوية ونجرّب نفس الموديل تاني
          if (attempt < 2) await sleep(backoffMs(attempt));
        }
      }
    }
    tried.push(provider);
  }

  // وضع تجريبي صريح (LLM_PROVIDER=demo): مفيش موديل أصلًا، مش فشل موديل
  if ((process.env.LLM_PROVIDER || '').trim().toLowerCase() === 'demo') return demoResult(kind, params);

  return {
    data: demoOutput(kind, params),
    model: 'demo-fallback',
    provider: 'demo',
    demo: false,
    failover: tried,
    timedOut: timedOut || lastError?.code === 'chain_timeout',
    elapsedMs: budget.elapsed(),
    warning: timedOut
      ? 'التوليد عدّى الوقت المسموح فقفلناه. جرّب تاني.'
      : 'الخدمة مارجّعتش رد صالح دلوقتي. ده مخرج تجريبي مؤقت — جرّب تاني، ولو اتكرر ابعت الرسالة اللي في نافذة الأوامر.',
  };
}

// رد شات نصي عادي
export async function runChat({ prompt, params }) {
  prompt = asPrompt(prompt);
  const chain = providerChain({});
  // وضع تجريبي صريح (LLM_PROVIDER=demo) أو مفيش أي مفتاح: رد جاهز معلَّم
  if (!chain.length || chain[0] === 'demo') {
    return { text: demoChat(params), model: 'demo', provider: 'demo', demo: true, warning: DEMO_CHAT_NOTICE };
  }

  const tried = [];
  let lastError = null;
  const budget = createBudget();
  let timedOut = false;

  for (const provider of chain) {
    if (provider === 'demo') break;
    const left = budget.left();
    if (left < 3000) { timedOut = true; break; }
    try {
      const raw = provider === 'gemini'
        ? await callGemini({ ...prompt, json: false, timeoutMs: Math.min(CALL_TIMEOUT_MS, left) })
        : await callGroq({ ...prompt, json: false, timeoutMs: Math.min(CALL_TIMEOUT_MS, left) });
      return {
        text: normalizeChatText(raw), model: provider, provider,
        failover: tried.length ? tried : null, warning: null,
      };
    } catch (e) {
      lastError = e;
      console.error(`[afaq] فشل الشات عبر ${provider}: ${e.message}`);
      tried.push(provider);
    }
  }

  return {
    text: demoChat(params),
    model: 'demo-fallback',
    provider: 'demo',
    demo: false,
    failover: tried,
    timedOut,
    warning: timedOut ? 'التوليد عدّى الوقت المسموح فقفلناه. جرّب تاني.' : 'الخدمة مارجّعتش رد دلوقتي. ده رد تجريبي مؤقت — جرّب تاني.',
  };
}
