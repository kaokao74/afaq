// ===========================================================
// رسائل أولياء الأمور: تلات رسائل جاهزة بالعامية المصرية
//   تعزيز / تنبيه لطيف / طلب متابعة
// كل رسالة فيها حاجة محددة من بيانات الطالب (واجب، درجة، حضور، سلوك).
// مفيش رسالة من غير تفصيلة: لو مفيش بيانات، الدالة بترفض ومبتألفش كلام عام.
// الرسائل بتتعرض للمعلم ينسخها — مفيش أي إرسال من هنا.
// ===========================================================

export const NOTE_KINDS = ['praise', 'gentle', 'followup'];

export const NOTE_LABELS = {
  praise: 'تعزيز',
  gentle: 'تنبيه لطيف',
  followup: 'طلب متابعة',
};

export const HOMEWORK = { done: 'سلم الواجب كامل', partial: 'سلم الواجب ناقص', missing: 'مافيش واجب متسلم' };
export const ATTEND = { present: 'حاضر', late: 'متأخر', absent: 'غايب' };

function fmt(n) {
  return String(Number(n) || 0).replace(/\d/g, (x) => '٠١٢٣٤٥٦٧٨٩'[+x]);
}

// التفصيلة اللي هتدخل في الرسالة — بترجع نص أو null
export function detailOf(data) {
  const d = data || {};
  const bits = [];
  if (d.homework === 'missing') bits.push('الواجب لسه ما اتسلمش');
  else if (d.homework === 'partial') bits.push('الواجب متسلم ناقص');
  else if (d.homework === 'done') bits.push('الواجب متسلم كامل');
  const out = Number(d.outOf) > 0 ? Number(d.outOf) : 0;
  const score = Number(d.score);
  if (out > 0 && Number.isFinite(score)) bits.push('جايب ' + fmt(score) + ' من ' + fmt(out) + ' في ' + (d.quiz || 'الاختبار'));
  if (d.attendance === 'absent') bits.push('غايب عن الحصة');
  else if (d.attendance === 'late') bits.push('جه متأخر على الحصة');
  if (d.behavior) bits.push(String(d.behavior).trim());
  return bits.length ? bits.join('، ') : null;
}

function who(data) {
  const name = String(data && data.student ? data.student : '').trim();
  return name || 'ابنك';
}

function about(data) {
  const lesson = String(data && data.lesson ? data.lesson : '').trim();
  const subject = String(data && data.subject ? data.subject : '').trim();
  if (lesson && subject) return 'في ' + subject + ' — درس «' + lesson + '»';
  if (lesson) return 'في درس «' + lesson + '»';
  if (subject) return 'في مادة ' + subject;
  return 'في الحصة';
}

// الرسائل التلاتة. لو مفيش تفصيلة، بترجع ok:false ومفيش رسائل
export function parentNotes(data) {
  const detail = detailOf(data);
  if (!detail) {
    return {
      ok: false,
      reason: 'محتاج تفصيلة واحدة على الأقل: واجب، أو درجة، أو حضور، أو ملاحظة سلوك.',
      notes: [],
    };
  }
  const name = who(data);
  const aboutText = about(data);
  const teacher = String(data && data.teacher ? data.teacher : '').trim();
  const sign = teacher ? ' — ' + teacher : '';

  const notes = [
    {
      kind: 'praise',
      label: NOTE_LABELS.praise,
      text: name + ' ' + aboutText + ' ' + detail + '. حبيت أقولك إن ده مجهود يستاهل، وده بيفرق في الفصل. لو كمل بنفس الروتين ده في البيت هيبان أكتر.' + sign,
    },
    {
      kind: 'gentle',
      label: NOTE_LABELS.gentle,
      text: name + ' ' + aboutText + ' ' + detail + '. مش مشكلة كبيرة، وكلنا بنعدي بفترات زي دي. لو تقدر تتابع معاه ربع ساعة كل يوم، أنا هتابع من ناحيتي وأقولك أول ما يتحسن.' + sign,
    },
    {
      kind: 'followup',
      label: NOTE_LABELS.followup,
      text: 'حابب أطمن على ' + name + ' ' + aboutText + ': ' + detail + '. ممكن تقولي إيه اللي بيحصل في البيت وقت المراجعة؟ لو محتاج أشرح أي جزء تاني، أنا موجود بعد الحصة.' + sign,
    },
  ];
  return { ok: true, detail, notes };
}

export function copyText(note) {
  return String(note && note.text ? note.text : '').trim();
}
