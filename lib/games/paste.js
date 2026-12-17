// تحليل لصق المعلم في صفحة الألعاب: عناصر + رسالة لكل سطر ناقص
// الصيغة اللي المعلم بيلصق بيها: سطر لكل عنصر، والجزءين بينهم |
// الصيغة اللي المعلم بيلصق بيها: سطر لكل عنصر، والجزءين بينهم |
// بترجّع العناصر + رسالة لكل سطر ناقص، عشان المعلم يعرف يصلّح إيه
export function parsePaste(text, mechanic) {
  const lines = String(text || '').split('\n').map((l) => l.trim()).filter(Boolean);
  const items = [];
  const errors = [];

  const need = (n) => `محتاج ${n} أجزاء بينهم |`;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const parts = line.split('|').map((x) => x.trim());
    const filled = parts.filter(Boolean);

    if (mechanic === 'match' || mechanic === 'memory') {
      if (filled.length < 2) { errors.push({ line: i + 1, message: 'محتاج طرفين: المصطلح | تعريفه' }); continue; }
      items.push({ prompt: 'وصّل', pairs: [{ left: parts[0], right: parts[1] }] });
      continue;
    }
    if (mechanic === 'cards') {
      if (filled.length < 2) { errors.push({ line: i + 1, message: 'محتاج السؤال | الإجابة (والتلميح اختياري)' }); continue; }
      items.push({ prompt: parts[0], answer: parts[1], ...(parts[2] ? { hint: parts[2] } : {}) });
      continue;
    }
    if (mechanic === 'escape') {
      if (filled.length < 3) { errors.push({ line: i + 1, message: 'محتاج السؤال | الإجابة الصح | اختيار خاطئ على الأقل' }); continue; }
      const [q, right, ...rest] = parts.filter((x) => x !== '');
      const hint = rest.length > 2 ? rest[rest.length - 1] : '';
      const wrongs = rest.length > 2 ? rest.slice(0, -1) : rest;
      items.push({ prompt: q, options: [right, ...wrongs].slice(0, 4), answer: 0, hint });
      continue;
    }
    if (mechanic === 'order') {
      const list = String(parts[1] || '').split(/[,،]/).map((x) => x.trim()).filter(Boolean);
      if (!parts[0] || list.length < 2) { errors.push({ line: i + 1, message: 'محتاج السؤال | خطوة، خطوة، خطوة (خطوتين على الأقل)' }); continue; }
      items.push({ prompt: parts[0], steps: list });
      continue;
    }
    if (!parts[0]) { errors.push({ line: i + 1, message: 'السطر مفيهوش سؤال' }); continue; }
    if (mechanic === 'tf') {
      if (!parts[1]) { errors.push({ line: i + 1, message: 'محتاج الجملة | صح أو خطأ' }); continue; }
      const val = parts[1] === 'صح' || parts[1].toLowerCase() === 'true';
      if (!['صح', 'خطأ', 'true', 'false'].includes(parts[1]) && !['صح', 'خطأ', 'true', 'false'].includes(parts[1].toLowerCase())) {
        errors.push({ line: i + 1, message: 'الجزء التاني لازم يكون «صح» أو «خطأ»' });
        continue;
      }
      items.push({ prompt: parts[0], answer: val ? 'صح' : 'خطأ' });
      continue;
    }
    if (mechanic === 'build') {
      if (!parts[1]) { errors.push({ line: i + 1, message: 'محتاج السؤال | الإجابة المطلوب تكوينها' }); continue; }
      items.push({ prompt: parts[0], answer: parts[1] });
      continue;
    }
    // اختيار من متعدد: السؤال | الاختيارات (الأول هو الصح)
    const rest = parts.slice(1).filter(Boolean);
    if (rest.length < 2) { errors.push({ line: i + 1, message: 'محتاج السؤال | الإجابة الصح | اختيار خاطئ على الأقل' }); continue; }
    if (rest.length === 2) items.push({ prompt: parts[0], options: [rest[0], rest[1], 'مش متأكد', 'ولا واحد'], answer: rest[0] });
    else items.push({ prompt: parts[0], options: rest.slice(0, 4), answer: rest[0] });
  }
  return { items, errors };
}
