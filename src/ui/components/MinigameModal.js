// (58.0) Sen de Katıl: şenlik oyununun tek penceresi. Sahne 'minigame.session' açınca görünür; kasaba o sürede durur (TownScene).
// Oyun sabit adımlarla, geçen gerçek süreye göre yürür: her hamleden önce oyun o ana getirilir, böylece kare hızı sonucu
// değiştirmez. Sekme gizlenince ya da ekran dönünce durur, dönünce sürer. "Atla" ve Esc her an kapatır.
import { getCharacterPortraitURL } from '../../art/sprites/index.js';
import { MINIGAME, MINIGAME_TEXT as TX } from '../../data/minigame.js';
import { pointerMode } from '../../core/PointerMode.js';
import { GAMES } from '../minigames/index.js';
import { W, H, personOf } from '../minigames/stage.js';
import { el } from '../dom.js';

const STEP_MS = MINIGAME.step * 1000;
const GAME_KEYS = ['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];

export class MinigameModal {
  constructor(game) {
    this.slot = 'free';
    this.game = game;
    this.events = game.events;
    this.clock = () => performance.now(); // testler kare hızını denetlemek için değiştirir
    this.session = null;
    this.sim = null;

    const button = (cls, text, onClick) => {
      const b = el('button', { className: `hud-btn ${cls}`, type: 'button', text, tabIndex: -1 });
      b.addEventListener('mousedown', (e) => e.preventDefault());
      b.addEventListener('click', onClick);
      return b;
    };
    this.makeButton = button;
    this.title = el('h2', { className: 'minigame-title' });
    this.skipButton = button('minigame-skip', TX.skip, () => this.skip());
    this.hint = el('p', { className: 'minigame-hint' });
    this.note = el('p', { className: 'minigame-note', hidden: true });
    this.canvas = el('canvas', { className: 'minigame-canvas' });
    this.canvas.width = W;
    this.canvas.height = H;
    this.bubbles = el('div', { className: 'minigame-bubbles' });
    this.paused = el('div', { className: 'minigame-paused', text: TX.paused, hidden: true });
    this.stage = el('div', { className: 'minigame-stage' }, [this.canvas, this.bubbles, this.paused]);
    this.controls = el('div', { className: 'minigame-controls' });
    this.tell = el('p', { className: 'minigame-tell', hidden: true, role: 'status' });
    this.reactions = el('div', { className: 'minigame-reactions', hidden: true });
    this.box = el('div', { className: 'panel minigame-box' }, [el('div', { className: 'minigame-head' }, [this.title, this.skipButton]), this.hint, this.note, this.stage, this.tell, this.reactions, this.controls]);
    this.element = el('div', { className: 'minigame-screen ui-interactive', hidden: true, role: 'dialog' }, [this.box]);

    for (const [name, type] of [['pointerdown', 'down'], ['pointermove', 'move'], ['pointerup', 'up'], ['pointercancel', 'up']]) {
      this.canvas.addEventListener(name, (e) => this.pointer(type, e));
    }
    this.onKeyDown = (e) => this.key(e, true);
    this.onKeyUp = (e) => this.key(e, false);
    this.onVisibility = () => (this.last = null);
    this.onResize = () => {
      if (!this.sim) return;
      this.settleUntil = this.clock() + MINIGAME.settleSeconds * 1000;
      this.sim.pointer('up', 0, 0);
      this.fit();
    };
  }

  // ---------------------------------------------------------------- açılış ve kapanış

  begin(game, session) {
    this.end();
    this.session = session;
    const definition = GAMES[session.key];
    const world = game.scenes.current.world;
    if (!definition) return this.skip();
    const people = new Map(world.characters.map((c) => [c.id, personOf(c)]));
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    try {
      this.sim = definition.create({ session, people, calm });
    } catch (error) {
      console.error('şenlik oyunu açılamadı', error);
      return this.skip();
    }
    this.people = people;
    this.phase = 'play';
    this.ms = 0;
    this.steps = 0;
    this.last = null;
    this.settleUntil = 0;
    this.buttonKey = '';
    this.title.textContent = this.sim.data.title;
    this.skipButton.textContent = TX.skip;
    this.hint.textContent = this.sim.hint(pointerMode.touch ? 'touch' : 'mouse');
    this.hint.hidden = false;
    this.note.textContent = this.sim.note ?? '';
    this.note.hidden = !this.sim.note;
    this.tell.hidden = true;
    this.reactions.hidden = true;
    this.controls.hidden = false;
    this.bubbles.replaceChildren();
    this.bubbleKey = '';
    this.element.hidden = false;
    this.element.parentElement?.classList.add('has-minigame');
    window.addEventListener('keydown', this.onKeyDown, true);
    window.addEventListener('keyup', this.onKeyUp, true);
    document.addEventListener('visibilitychange', this.onVisibility);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('orientationchange', this.onResize);
    this.fit();
  }

  end() {
    window.removeEventListener('keydown', this.onKeyDown, true);
    window.removeEventListener('keyup', this.onKeyUp, true);
    document.removeEventListener('visibilitychange', this.onVisibility);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('orientationchange', this.onResize);
    this.element.hidden = true;
    this.element.parentElement?.classList.remove('has-minigame');
    this.sim = null;
    this.session = null;
  }

  /** "Atla" / "Kapat": oynanırken atlanırsa sonuç yazılmaz (yarışma kendi kuralıyla biter). */
  skip() {
    this.end();
    this.events.emit('ui:minigameClose', {});
  }

  /** Tuval, ekranda kalan yere oranını bozmadan sığar. */
  fit() {
    const height = window.innerHeight;
    const width = window.innerWidth;
    // Yatay telefonda sonuç ekranı: sahne solda, sözler sağda (alt alta sığmaz)
    const side = this.phase === 'tell' && height <= 460 && width >= 560;
    this.box.classList.toggle('is-side', side);
    if (side) {
      const w = Math.floor(Math.max(200, Math.min(width - 280, ((height - 76) * W) / H)));
      this.canvas.style.width = `${w}px`;
      this.canvas.style.height = `${Math.floor((w * H) / W)}px`;
      return;
    }
    this.canvas.style.width = '0px';
    this.canvas.style.height = '0px';
    const others = this.box.offsetHeight + 24;
    const room = Math.max(150, height - others);
    const w = Math.floor(Math.max(200, Math.min(width - 24, (room * W) / H, 800)));
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${Math.floor((w * H) / W)}px`;
  }

  // ---------------------------------------------------------------- döngü

  render(game) {
    const session = game.scenes.current?.minigame?.session ?? null;
    if (session !== this.session) {
      if (session) this.begin(game, session);
      else this.end();
    }
    if (!this.sim) return;
    try {
      this.advance();
      if (this.sim) this.draw();
    } catch (error) {
      console.error('şenlik oyunu', error); // oyun bozulursa kasaba donmuş kalmasın
      this.skip();
    }
  }

  /** Oyunu şu ana getirir (kare hızından bağımsız, sabit adımlarla). */
  advance() {
    const now = this.clock();
    const held = document.hidden || now < this.settleUntil;
    this.paused.hidden = !held;
    if (held || this.last === null) {
      this.last = now;
      return;
    }
    const delta = Math.min(500, Math.max(0, now - this.last));
    this.last = now;
    if (this.phase === 'tell') {
      this.tellLeft -= delta;
      if (this.tellLeft <= 0) this.skip();
      return;
    }
    this.ms += delta;
    const wanted = Math.floor(this.ms / STEP_MS + 1e-6);
    while (this.steps < wanted && !this.sim.over) {
      this.sim.step(MINIGAME.step);
      this.steps++;
      if (this.sim.t >= MINIGAME.maxSeconds) this.sim.over = true;
    }
    if (this.sim.over) this.conclude();
  }

  conclude() {
    const result = this.sim.result();
    this.result = result;
    this.phase = 'tell';
    this.tellLeft = MINIGAME.tellSeconds * 1000;
    this.events.emit('ui:minigamePlayed', { play: result.play });
    this.skipButton.textContent = TX.close;
    this.hint.hidden = true;
    this.note.hidden = true;
    this.controls.hidden = true;
    this.controls.replaceChildren();
    this.tell.textContent = result.tell;
    this.tell.hidden = false;
    this.reactions.replaceChildren(
      ...result.reactions.map((r) => {
        const p = this.people.get(r.id);
        return el('div', { className: 'minigame-reaction' }, [
          el('img', { className: `story-portrait${p?.child ? ' is-child' : ''}`, src: p ? getCharacterPortraitURL(p.appearance, p.look) : '', alt: '' }),
          el('span', {}, [el('b', { text: `${r.name}: ` }), el('span', { text: r.text })]),
        ]);
      })
    );
    this.reactions.hidden = !result.reactions.length;
    this.bubbles.replaceChildren();
    this.fit();
  }

  draw() {
    const g = this.canvas.getContext('2d');
    g.imageSmoothingEnabled = false;
    this.sim.draw(g);
    for (const name of this.sim.sfx.splice(0)) this.events.emit('minigame:sfx', { name });
    if (this.phase !== 'play') return;
    const buttons = this.sim.buttons();
    const key = buttons.map((b) => `${b.id}:${b.label}`).join('|');
    if (key !== this.buttonKey) {
      this.buttonKey = key;
      this.controls.replaceChildren(
        ...buttons.map((b) => {
          const node = this.makeButton(`minigame-action is-${b.id}`, b.label, () => {});
          // basış anı önemli: tıklamayı (parmak kalkınca) beklemeden, değince işlenir
          node.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            this.press(b.id);
          });
          node.dataset.id = b.id;
          return node;
        })
      );
      this.fit();
    }
    for (const node of this.controls.children) node.disabled = Boolean(buttons.find((b) => b.id === node.dataset.id)?.disabled);
    this.drawBubbles();
  }

  drawBubbles() {
    const t = this.sim.t;
    const list = this.sim.talk.bubbles.filter((b) => b.until > t).slice(-2);
    const key = list.map((b) => b.text).join('|');
    if (key !== this.bubbleKey) {
      this.bubbleKey = key;
      this.bubbles.replaceChildren(...list.map((b) => el('div', { className: 'minigame-bubble' }, [el('b', { text: `${b.name}: ` }), el('span', { text: b.text })])));
    }
    const width = this.stage.clientWidth;
    const height = this.stage.clientHeight;
    let floor = 0;
    list.forEach((b, i) => {
      const node = this.bubbles.children[i];
      const a = this.sim.anchor(b.id);
      const half = node.offsetWidth / 2;
      const left = Math.max(half + 4, Math.min(width - half - 4, (a.x / W) * width));
      let top = Math.max(2, (a.y / H) * height - node.offsetHeight);
      // Üst üste binerse yer varsa yukarı (yüzler aşağıda), yoksa aşağı
      if (i && Math.abs(top - floor) < node.offsetHeight + 4) top = floor - node.offsetHeight - 4 >= 2 ? floor - node.offsetHeight - 4 : floor + this.bubbles.children[0].offsetHeight + 4;
      floor = top;
      node.style.transform = `translate(${Math.round(left - half)}px, ${Math.round(Math.max(2, Math.min(height - node.offsetHeight - 2, top)))}px)`;
    });
  }

  // ---------------------------------------------------------------- girdi

  press(id) {
    if (!this.sim || this.phase !== 'play') return;
    this.advance();
    if (this.sim && this.phase === 'play') this.sim.press(id);
  }

  pointer(type, e) {
    if (!this.sim || this.phase !== 'play') return;
    if (type === 'move' && e.pointerType === 'mouse' && !e.buttons && !this.sim.hover) return;
    e.preventDefault();
    if (type === 'down') {
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
        /* sahte olay: yakalanamaz */
      }
    }
    const box = this.canvas.getBoundingClientRect();
    this.advance();
    if (this.sim && this.phase === 'play') this.sim.pointer(type, ((e.clientX - box.left) * W) / box.width, ((e.clientY - box.top) * H) / box.height);
  }

  /** Oyun açıkken tuşlar kasabaya gitmez. */
  key(e, down) {
    if (!this.sim || e.code === 'F5' || e.ctrlKey || e.metaKey) return;
    e.stopImmediatePropagation();
    if (e.code === 'Escape') {
      e.preventDefault();
      if (down) this.skip();
      return;
    }
    if (!GAME_KEYS.includes(e.code)) return;
    e.preventDefault();
    if (e.repeat) return;
    if (this.phase === 'tell') {
      if (down && e.code === 'Space' && this.tellLeft < (MINIGAME.tellSeconds - 1) * 1000) this.skip(); // oyunun son basışı anlatımı kapatmasın
      return;
    }
    this.advance();
    if (!this.sim || this.phase !== 'play') return;
    this.hint.textContent = this.sim.hint('keys');
    this.sim.key(e.code, down);
  }
}
