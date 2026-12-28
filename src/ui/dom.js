// Arayüz bileşenleri için küçük DOM yardımcısı.
// el('div', { className: 'x', text: 'merhaba' }, [çocuklar])
export function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'text') node.textContent = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key in node) node[key] = value;
    else node.setAttribute(key, value);
  }
  for (const child of children) node.append(child);
  return node;
}

/** (49.0) Büyük pencere başlığı Pixelify Sans'tır; içinde sayı geçen başlık okunaklı gövde yazı tipine döner. */
export function setTitleText(node, text) {
  node.textContent = text;
  node.classList.toggle('has-digits', /\d/.test(text));
  return node;
}
