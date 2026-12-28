// (49.0) Canvas yazılarının (konuşma balonları, harita etiketleri) yazı tipi. Aynı yazı tipi arayüzde --ui-font'tur (styles/fonts.css);
// boyut düzeltmesi (size-adjust) orada yapılır ve canvas'ta da geçerlidir.
export const CANVAS_FONT = {
  family: 'Jersey 15',
  fallback: 'ui-monospace, monospace',
  sample: 'Aa 0123 ığşİĞŞçöü', // latin ve latin-ext dosyalarını birlikte yükletir
  bubblePx: 12,
  labelPx: 12,
};
