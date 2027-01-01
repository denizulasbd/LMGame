// İkilem / karar penceresi (11. aşama): bir sürpriz olay gelince ('dilemma:opened') ekranın ortasında açılır.
// Başlık, simge, atmosferik metin ve 2-3 seçenek (maliyet çipleri, etkisi; koşulu tutmayan seçenek soluk ve
// nedeni yazılı). Oyun duraklatılmıştır; alttaki çubuk 30 saniyelik süreyi gösterir: süre dolunca varsayılan
// güvenli seçenek uygulanır. Seçim 'ui:chooseDilemma' { optionId } olarak yayınlanır; kurallar DilemmaSystem'de.
// Pencere yalnızca GameState'i okur: seçeneklerin uygunluğu, başlık ve varsayılan seçenek DilemmaSystem'in
// state.dilemma.active'e yazdığı alanlardan gelir (options: [{ id, ok, reason, detail? }], defaultId, title).
// (16. aşama) Seferdeki kafilenin maceraları (active.kind === 'adventure') da bu pencerede "Maceracı Günlüğü" olarak
// açılır: metin kafileyi, seçenek açıklamaları bu kafileyle kaza riskini söyler.
import { DILEMMAS, DILEMMA_SCHEDULE } from '../../data/dilemmas.js';
import { ADVENTURES } from '../../data/exploration.js';
import { arcChapterDef } from '../../systems/StoryArcs.js'; // (40.5)
import { RESOURCES } from '../../data/resources.js';
import { getAnyIconURL, getIconDataURL } from '../../art/ui/index.js';
import { getCharacterPortraitURL } from '../../art/sprites/index.js';
import { el, setTitleText } from '../dom.js';
import { TROUBLE_TEXT } from '../../data/troubles.js';
import { ECHO_TEXT } from '../../data/echoes.js'; // (57)

/** (57) Eski kararın dönüşündeki ikinci seçim: metin ve etkiler DilemmaSystem'in yazdığı alanlardan. */
const echoDef = (active) => ({ icon: active.icon, title: active.title, text: active.text, options: (active.options ?? []).map((o) => ({ id: o.id, label: o.label, detail: o.detail, cost: o.cost, default: o.id === active.defaultId })) });

export class DilemmaModal {
  constructor(game) {
    this.slot = 'free';
    this.game = game;
    this.events = game.events;
    this.lastKey = '';

    this.icon = el('img', { className: 'dilemma-icon', alt: '' });
    this.title = el('h2', { className: 'dilemma-title' });
    this.text = el('p', { className: 'dilemma-text' });
    this.portraits = el('div', { className: 'dilemma-portraits' }); // (30.4b) kişili olayda konu sakinlerin portresi
    this.views = el('div', { className: 'dilemma-views' }); // (57) "Sakinler ne diyor?"
    this.options = el('div', { className: 'dilemma-options' });
    this.timerFill = el('span', { className: 'dilemma-timer-fill' });
    this.timerText = el('span', { className: 'dilemma-timer-text' });
    this.timerBar = el('span', { className: 'dilemma-timer-bar' }, [this.timerFill]);
    // (30.6) Pencerenin üstünde: oyunun durduğu belli olsun (ekranın geri kalanı da belirgin biçimde kararır)
    this.banner = el('div', { className: 'dilemma-paused', role: 'status', text: 'Oyun durdu · kararını bekliyor' });
    this.element = el('div', { className: 'dilemma ui-interactive', hidden: true }, [
      this.banner,
      el('div', { className: 'panel dilemma-panel' }, [
        el('div', { className: 'dilemma-head' }, [el('div', { className: 'dilemma-icon-frame' }, [this.icon]), this.title]),
        this.text,
        this.portraits,
        this.views,
        this.options,
        el('div', { className: 'dilemma-timer' }, [this.timerBar, this.timerText]),
      ]),
    ]);
  }

  render(game) {
    const active = game.state.dilemma?.active;
    this.element.hidden = !active;
    if (!active) {
      this.lastKey = '';
      return;
    }
    const adventure = active.kind === 'adventure';
    const arc = active.kind === 'arc';
    const def = adventure ? ADVENTURES[active.id] : arc ? arcChapterDef(active.arcId, active.chapter, active.traceId, active.variant ?? 0, active.vars ?? null) : active.kind === 'echo' || active.kind === 'trouble' ? echoDef(active) : DILEMMAS[active.id];
    const trouble = active.kind === 'trouble'; // (57.1) sakin kendi derdini anlatır
    if (!def) {
      this.element.hidden = true;
      return;
    }
    this.element.classList.toggle('is-adventure', adventure);
    const resources = game.state.resources;
    const statuses = def.options.map((o) => active.options?.find((x) => x.id === o.id) ?? { ok: true, reason: null });
    const views = this.viewsOf(game.state, active);
    const key = `${views.map((v) => v.id + v.t).join()}|${active.kind ?? ''}|${active.id}|${active.text ?? ''}|${statuses.map((s) => `${s.ok}${s.label ?? ''}${s.detail ?? ''}`).join(',')}|${Object.values(resources).join(',')}`;
    if (key !== this.lastKey) {
      this.lastKey = key;
      this.icon.src = getAnyIconURL(def.icon);
      setTitleText(this.title, adventure ? `Maceracı Günlüğü · ${def.title}` : active.title ?? def.title);
      this.text.textContent = active.text ?? def.text;
      this.portraits.replaceChildren(...(trouble ? [] : active.portraits ?? []).map((c) => this.portrait(c)));
      this.views.replaceChildren(...(views.length ? [el('div', { className: 'dilemma-views-title', text: trouble ? TROUBLE_TEXT.viewsTitle : ECHO_TEXT.viewsTitle }), ...views.map((v) => this.view(v, statuses.find((s) => s.id === v.o)?.label ?? def.options.find((o) => o.id === v.o)?.label ?? ''))] : []));
      this.element.classList.toggle('has-views', views.length > 0);
      this.options.replaceChildren(...def.options.map((option, i) => this.optionButton(option, statuses[i], resources, views.filter((v) => v.o === option.id))));
    }
    // (30.1) Süre yalnızca Ayarlar'da "30 saniye" seçiliyse işler; yoksa çubuk gizlenir ve pencere seçim yapılana dek bekler
    const timed = game.state.settings?.dilemmaTimer === true;
    this.timerBar.hidden = !timed;
    this.element.classList.toggle('is-untimed', !timed);
    if (!timed) {
      this.timerText.textContent = 'Oyun duraklatıldı · süre yok, hazır olunca seç';
      return;
    }
    const left = Math.max(0, active.remaining);
    this.timerFill.style.width = `${(left / DILEMMA_SCHEDULE.timeoutSeconds) * 100}%`;
    const fallback = def.options.find((o) => o.id === active.defaultId);
    this.timerText.textContent = `Oyun duraklatıldı · ${Math.ceil(left)} sn içinde seçilmezse: ${fallback?.label ?? '—'}`;
  }

  /** (30.4b) Kişili olayın konu sakini: portre ve ad. */
  portrait(c) {
    return el('span', { className: 'dilemma-portrait' }, [
      el('img', { className: `dilemma-portrait-img${c.isChild ? ' is-child' : ''}`, src: getCharacterPortraitURL(c.appearance, c.look), alt: c.name }),
      el('span', { className: 'dilemma-portrait-name', text: c.name }),
    ]);
  }

  /** (57) Pencerede konuşan sakinler: hâlâ kasabada olanlar. */
  viewsOf(state, active) {
    return (active.views ?? []).map((v) => ({ ...v, c: state.characters.find((c) => c.id === v.id) })).filter((v) => v.c);
  }

  /** (57) Bir görüş: küçük portre, ad, tek cümle; sağda istediği seçeneğin adı. */
  view(v, label) {
    return el('div', { className: 'dilemma-view' }, [
      el('img', { className: `dilemma-view-img${v.c.isChild ? ' is-child' : ''}`, src: getCharacterPortraitURL(v.c.appearance, v.c.look), alt: '' }),
      el('div', { className: 'dilemma-view-body' }, [
        el('div', { className: 'dilemma-view-head' }, [el('b', { text: v.c.name }), ...(v.o ? [el('span', { className: 'dilemma-view-want', text: `→ ${label}` })] : [])]),
        el('div', { className: 'dilemma-view-text', text: v.t }),
      ]),
    ]);
  }

  optionButton(option, status, resources, fans = []) {
    const costs = Object.entries(status.cost ?? option.cost ?? {}).map(([r, v]) =>
      el('span', { className: `build-cost${(resources[r] ?? 0) < v ? ' is-missing' : ''}` }, [
        el('img', { src: getIconDataURL(RESOURCES[r].icon), alt: RESOURCES[r].name }),
        String(v),
      ])
    );
    const button = el('button', { className: `dilemma-option${option.default ? ' is-default' : ''}`, type: 'button', tabIndex: -1 }, [
      el('span', { className: 'dilemma-option-label' }, [status.label ?? option.label, ...fans.map((v) => el('img', { className: 'dilemma-option-fan', src: getCharacterPortraitURL(v.c.appearance, v.c.look), alt: v.c.name, title: v.c.name }))]),
      el('span', { className: 'dilemma-option-detail', text: status.ok ? status.detail ?? option.detail : `${status.detail ?? option.detail} · ${status.reason}` }),
      // (30.4b) yeni kartlarda bedel metni (Bedel: ...) açıklamada yazılı; kaynak bedeli yoksa "Bedelsiz" etiketi çıkmaz
      el('span', { className: 'build-costs' }, costs.length ? costs : status.label ? [] : [el('span', { className: 'build-cost', text: 'Bedelsiz' })]),
    ]);
    button.disabled = !status.ok;
    button.addEventListener('mousedown', (e) => e.preventDefault());
    button.addEventListener('click', () => this.events.emit('ui:chooseDilemma', { optionId: option.id }));
    return button;
  }
}
