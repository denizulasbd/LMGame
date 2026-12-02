// (35.4) Büyük Tarla'nın Yapı Bilgi Paneli bölümü: aşama ve durum satırı, ilerleme çubuğu,
// uyarılar (kiler dolu, kış yaklaşıyor) ve "Sıradaki ekim" düğmeleri (Arpa / Sebze / Buğday).
// (35.5) Çok yıllık ekinlerde (Meyve Bahçesi, Bağ) başlık "Bahçe Durumu", yaş satırı eklenir, ekin seçimi gizlenir.
// Paneli yalnızca okur; seçimleri olay olarak yayınlar: ui:setFieldCrop { buildingId, crop }.
import { el } from '../dom.js';
import { RESOURCES } from '../../data/resources.js';
import { FIELD_CROPS, FIELD_TEXT } from '../../data/fields.js';
import { WINE_TEXT } from '../../data/wine.js';
import { fieldCropKeys, fieldStatus } from '../../systems/Fields.js';

const lower = (s) => (s ?? '').toLocaleLowerCase('tr');

/** Panel yenileme anahtarı: tarla / bahçe durumu, ilerleme, gün, Bağbozumu veya uyarı değişince yenilenir. */
export function fieldKey(building, state) {
  const f = building?.field;
  if (!f || building.underConstruction || building.ruined) return '';
  return [
    f.stage,
    f.crop ?? '',
    f.next,
    Math.floor((f.progress ?? 0) * 100),
    f.tendedToday ? 1 : 0,
    f.tendedDays,
    f.grownDays,
    f.yieldLeft,
    f.mature ? 1 : 0,
    f.plantedDay ?? '',
    f.harvestsThisSeason ?? 0,
    building.vintage ? `v${building.workerIds.size}` : '',
    building.processStatus ?? '',
    state.time.day,
  ].join(':');
}

/** Tarla / bahçe bölümü DOM düğümleri (tarla olmayan / şantiye / harabe yapıda boş dizi). */
export function fieldSection(building, state, { emit }) {
  const f = building?.field;
  if (!f || building.underConstruction || building.ruined) return [];
  const status = fieldStatus(building, state);
  const nodes = [
    el('div', { className: 'building-section-title', text: status.perennial ? FIELD_TEXT.perennialTitle : FIELD_TEXT.title }),
    el('div', { className: 'upgrade-text is-active', text: status.line }),
  ];

  if (building.vintage) {
    nodes.push(el('div', { className: 'upgrade-text is-active field-vintage', text: WINE_TEXT.vintagePanel(building.workerIds.size) }));
  }

  if (status.ageLine) {
    nodes.push(el('div', { className: 'upgrade-text field-age', text: status.ageLine }));
  }

  if (status.showBar) {
    const pct = Math.round(status.ratio * 100);
    nodes.push(
      el('div', { className: 'need-bar building-progress field-progress' }, [
        el('span', { className: 'need-fill need-fun', style: `width: ${pct}%` }),
      ])
    );
  }

  for (const warn of status.warnings) {
    nodes.push(el('div', { className: 'upgrade-text is-warn', text: warn }));
  }

  const cropKeys = fieldCropKeys(building.type);
  if (!status.perennial && cropKeys.length > 1) {
    const buttons = cropKeys.map((key) => {
      const spec = FIELD_CROPS[key];
      const product = lower(RESOURCES[spec.resource]?.name ?? spec.name);
      const b = el('button', {
        className: 'hud-btn craft-mode crop-mode field-crop-mode',
        type: 'button',
        text: spec.shortName,
        title: FIELD_TEXT.cropTip(spec, product),
        tabIndex: -1,
      });
      b.dataset.fieldCrop = key;
      b.classList.toggle('is-active', f.next === key);
      b.addEventListener('mousedown', (e) => e.preventDefault());
      b.addEventListener('click', () => emit('ui:setFieldCrop', { buildingId: building.id, crop: key }));
      return b;
    });

    nodes.push(
      el('div', { className: 'building-section-title is-sub', text: FIELD_TEXT.nextTitle }),
      el('div', { className: 'craft-modes crop-modes field-crop-modes' }, buttons),
      el('div', { className: 'upgrade-text', text: FIELD_TEXT.nextNote(FIELD_CROPS[f.next].name, f.stage !== 'fallow') })
    );
  }
  return nodes;
}
