// ===========================================================
// تحويل صفوف Excel/CSV أو مخرج عمل محفوظ إلى صيغة اللصق بتاعة الألعاب
// ===========================================================
export function clean(v) {
  return String(v ?? '').replace(/\s+/g, ' ').trim();
}

export function rowsToLines(rows, mechanic) {
  if (!rows.length) return { lines: '', count: 0 };

  // لو أول صف عناوين، بنشيله ونستخدمه في معرفة عمود الإجابة
  let header = [];
  const first = rows[0].map((c) => clean(c).toLowerCase());
  const looksHeader = first.some((c) => /سؤال|question|الإجابة|answer|اختيار|option/.test(c));
  if (looksHeader) header = first;

  const body = looksHeader ? rows.slice(1) : rows;
  const answerCol = header.findIndex((h) => /الإجابة|answer/.test(h));

  const out = [];
  for (const r of body) {
    const cells = (r || []).map(clean).filter(Boolean);
    if (cells.length < 2) continue;
    const prompt = cells[0];
    const rest = cells.slice(1);

    if (mechanic === 'match' || mechanic === 'memory') {
      out.push(`${prompt} | ${rest[0]}`);
      continue;
    }
    if (mechanic === 'order') {
      out.push(`${prompt} | ${rest.join(', ')}`);
      continue;
    }
    if (mechanic === 'tf') {
      const v = rest[0];
      out.push(`${prompt} | ${/صح|true|نعم|1/.test(v.toLowerCase()) ? 'صح' : 'خطأ'}`);
      continue;
    }

    // اختيار من متعدد: لو فيه عمود إجابة بنستخدمه، وإلا أول اختيار هو الصح
    let answer = rest[0];
    let others = rest.slice(1);
    if (answerCol > 0) {
      const rawAnswer = clean(r[answerCol]);
      if (rawAnswer && rest.includes(rawAnswer)) {
        answer = rawAnswer;
        others = rest.filter((x) => x !== rawAnswer);
      }
    }
    out.push([prompt, answer, ...others.slice(0, 3)].join(' | '));
  }
  return { lines: out.join('\n'), count: out.length };
}

export function linesFromGeneration(kind, output, mechanic) {
  const lines = [];
  if (kind === 'exam') {
    for (const q of output?.questions || []) {
      const text = clean(q.text);
      if (!text) continue;
      if (mechanic === 'tf') {
        if (q.type === 'tf') lines.push(`${text} | ${clean(q.answer)}`);
        continue;
      }
      const opts = (q.options || []).map(clean).filter(Boolean);
      const ans = clean(q.answer);
      if (opts.length && ans) lines.push([text, ans, ...opts.filter((o) => o !== ans).slice(0, 3)].join(' | '));
    }
  } else if (kind === 'game') {
    for (const q of output?.questions || []) {
      const text = clean(q.q || q.prompt || q.text);
      const opts = (q.options || []).map(clean).filter(Boolean);
      if (!text || !opts.length) continue;
      const idx = Number.isInteger(q.answer) ? q.answer : opts.findIndex((o) => o === clean(q.answer));
      const ans = opts[idx] || opts[0];
      lines.push([text, ans, ...opts.filter((o) => o !== ans).slice(0, 3)].join(' | '));
    }
    for (const p of output?.pairs || []) {
      if (p?.left && p?.right) lines.push(`${clean(p.left)} | ${clean(p.right)}`);
    }
  }
  return { lines: lines.join('\n'), count: lines.length };
}

