// (38.0) Sakin Kartı — Özet dışı sekmelerde (Ruh Hali, Bağlar, Hayat) gösterilen tek satırlık kompakt başlık.
// Test kuralı: sekme gövdelerinin dışında durur ve .character-portrait / .character-name / .mood-badge sınıflarını kullanmaz.
import { getCharacterSprite, characterHeight, CHARACTER_WIDTH, CHARACTER_HEIGHT } from '../../art/sprites/index.js';
import { CARD_UI } from '../../data/cardUi.js';
import { el } from '../dom.js';

export class CardMiniHead {
  constructor() {
    const scale = CARD_UI.miniPortraitScale;
    this.portrait = el('canvas', {
      className: 'card-mini-portrait',
      width: CHARACTER_WIDTH * scale,
      height: CHARACTER_HEIGHT * scale,
    });
    this.portraitCtx = this.portrait.getContext('2d');
    this.name = el('span', { className: 'card-mini-title' });
    this.mood = el('span', { className: 'card-mini-mood is-neutral', text: 'Dengeli' });
    this.element = el('div', { className: 'card-mini-head' }, [
      el('div', { className: 'card-mini-portrait-frame' }, [this.portrait]),
      this.name,
      this.mood,
    ]);
    this.scale = scale;
    this.reset();
  }

  reset() {
    this.lastName = null;
    this.lastMood = null;
    this.lastFrame = null;
  }

  render(character) {
    if (this.lastName !== character.name) {
      this.lastName = character.name;
      this.name.textContent = character.name;
    }
    const moodKey = `${character.id}:${character.mood.version}`;
    if (moodKey !== this.lastMood) {
      this.lastMood = moodKey;
      this.mood.textContent = character.mood.feel;
      this.mood.className = `card-mini-mood is-${character.mood.tone}`;
    }
    const seconds = performance.now() / 1000;
    const frame = seconds % 1.6 > 1.1 ? 'idle1' : 'idle0';
    const look = character.look;
    const frameKey = `${character.id}:${frame}:${look.child}:${look.coat}:${look.bag}`;
    if (frameKey !== this.lastFrame) {
      this.lastFrame = frameKey;
      const ctx = this.portraitCtx;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, this.portrait.width, this.portrait.height);
      const height = characterHeight(look) * this.scale;
      ctx.drawImage(getCharacterSprite(character.appearance, 'down', frame, look), 0, this.portrait.height - height, this.portrait.width, height);
    }
  }
}
