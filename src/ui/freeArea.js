// (57.1) "Git" ile gösterilen sakin kartların altında kalmasın: tuvalde hiçbir arayüz parçasının örtmediği bir yer seçer.
// Ekranın ortası açıksa orası kalır (masaüstünde kamera eskisi gibi ortalar). Dönen değer tuval oranıdır: { x, y } 0..1.
const COVERS = ['.ui-topbar', '.hud-under', '.ui-top > *', '.emotion-legend', '.story-cards > *', '.guide-card', '.ui-cards > .panel', '.ui-bottom > *']
  .map((s) => `#ui-layer ${s}`).join(', ');
const ROOM = 44; // sakinin çevresinde açık kalması istenen pay (ekran pikseli)
const STEPS = 12;
const CENTER = { x: 0.5, y: 0.5 };

export function freeSpot(canvas) {
  const box = canvas?.getBoundingClientRect?.();
  if (!box?.width || !box.height) return CENTER;
  const rects = [...document.querySelectorAll(COVERS)].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
  const room = (x, y) => Math.min(x - box.left, box.right - x, y - box.top, box.bottom - y,
    ...rects.map((r) => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom))));
  if (room(box.left + box.width / 2, box.top + box.height / 2) >= ROOM) return CENTER;
  let best = CENTER;
  let score = -Infinity;
  for (let i = 1; i < STEPS; i++) for (let j = 1; j < STEPS; j++) {
    const fx = i / STEPS;
    const fy = j / STEPS;
    // önce pay (ROOM'a kadar), eşitlikte merkeze yakınlık
    const s = Math.min(ROOM, room(box.left + fx * box.width, box.top + fy * box.height)) - Math.hypot(fx - 0.5, fy - 0.5) * 20;
    if (s > score) { score = s; best = { x: fx, y: fy }; }
  }
  return best;
}
