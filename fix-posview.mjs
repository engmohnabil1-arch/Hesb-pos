// يعدّل عمود الدفع في src/components/PosView.tsx ليعمل سكرول بدل القص.
// التشغيل (من مجلد المشروع):  node fix-posview.mjs
import fs from 'node:fs';

const file = 'src/components/PosView.tsx';
let text = fs.readFileSync(file, 'utf8');

if (/^(<<<<<<<|=======|>>>>>>>)/m.test(text)) {
  console.error('الملف لسه فيه علامات تعارض. شغّل الأول:  git checkout --ours -- src/components/PosView.tsx');
  process.exit(1);
}

const anchor = 'id="pos-checkout-panel"';
const start = text.indexOf(anchor);
if (start === -1) {
  console.error('ما لقيتش عمود الدفع (pos-checkout-panel) في الملف.');
  process.exit(1);
}

const end = start + 700;
const block = text.slice(start, end);

if (block.includes('overflow-y-auto')) {
  console.log('التعديل موجود بالفعل. مفيش حاجة تتغير.');
  process.exit(0);
}
if (!block.includes('overflow-hidden')) {
  console.error('ما لقيتش overflow-hidden في عمود الدفع. ابعتلي السطرين اللي بعد pos-checkout-panel.');
  process.exit(1);
}

text = text.slice(0, start) + block.replace('overflow-hidden', 'overflow-y-auto overscroll-contain') + text.slice(end);
fs.writeFileSync(file, text);
console.log('تم تعديل عمود الدفع في PosView.tsx');
