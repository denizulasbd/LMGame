// (50.0) Son kullanılan girdi türü: dokunmatik mi, fare mi? İkisi de olan cihazda en son kullanılan geçerlidir.
// Dokunuştan sonra tarayıcının ürettiği sahte fare olayları "pointer" olayı üretmez; bu yüzden tür yalnızca gerçek pointer
// olaylarından okunur ve dokunmatik kipteyken gelen fare olayları yok sayılabilir (Input.js, HoverTip.js, MapTooltip.js).
// CSS için <html> öğesine is-touch sınıfı yazılır.
import { TOUCH, PHONE } from '../data/touch.js';

const listeners = new Set();
let classTimer = 0;

const guess = () => typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches;

export const pointerMode = { touch: guess() };

/** Pointer olayı parmak ya da kalem mi? */
export const isTouchPointer = (e) => e.pointerType === 'touch' || e.pointerType === 'pen';

const writeClass = () => document.documentElement.classList.toggle('is-touch', pointerMode.touch);

export function onPointerMode(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function setMode(touch) {
  if (pointerMode.touch === touch) return;
  pointerMode.touch = touch;
  clearTimeout(classTimer);
  // Dokunurken düğmeler parmağın altında yer değiştirmesin: görünüm tıklama işlendikten sonra değişir
  if (touch) classTimer = setTimeout(writeClass, TOUCH.modeClassDelayMs);
  else writeClass();
  for (const fn of listeners) fn(touch);
}

writeClass();
window.addEventListener('pointerdown', (e) => setMode(isTouchPointer(e)), true);
window.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) setMode(false);
}, true);

/** (51) Telefon boyunda dokunmatik ekran mı? 'portrait' (dar), 'landscape' (basık) ya da ''. */
export function phoneShape() {
  if (!pointerMode.touch) return '';
  if (window.innerWidth <= PHONE.maxWidth) return 'portrait';
  return window.innerHeight <= PHONE.maxHeight ? 'landscape' : '';
}

/** "tıkla" -> "dokun", kısayol harfleri çıkar: aynı metin dokunmatikte dokunmayı anlatır; farede olduğu gibi kalır. */
export function touchWords(text) {
  if (!pointerMode.touch || !text) return text;
  return text
    .replace(/tıkla(?=$|[^a-zçğıöşü])/g, 'dokun')
    .replace(/Tıkla(?=$|[^a-zçğıöşü])/g, 'Dokun') // (51) cümle başındaki "Tıkla:"
    .replace(/tıklayınca/g, 'dokununca')
    .replace(/tıklayıp/g, 'dokunup')
    .replace(/tıklayarak/g, 'dokunarak')
    .replace(/ \((?:[A-Z]|Esc|Boşluk|[1-3])\)/g, '');
}
