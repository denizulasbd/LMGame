// (30.2) Hikâye kartlarının SAF mantığı: olay yükünden kart metni, süzgeç, kuyruk, gün özeti, "Yakından izle" listesi.
// Durum yazmaz, zar çekmez, saat okumaz: aynı olay yükü her zaman aynı kartı verir. Olayları dinleyen ve gerçek zamanla
// kartları ilerleten yönetici systems/StoryDirector.js'tedir; çizim components/StoryFeed.js'te.
//
// Kart = { event, priority, text, portraits: [{ id, name, appearance, look, isChild }], ids: [kimlikler], go, action, story?, day, key }
//   go     : null | { kind: 'character', id } | { kind: 'building', id }   ("Git" düğmesi nereye götürür)
//   action : null | { type: 'story' | 'condolence' | 'gift' | 'case', label, id? }   ((32.2) 'case': dava penceresini açar)
import { TROUBLE_TEXT } from '../data/troubles.js'; // (57.1)
import { YEARBOOK, YEARBOOK_TEXT } from '../data/yearbook.js'; // (52)
import { yearInfo } from './Yearbook.js'; // (52)
import { STALL_TEXT } from '../data/stall.js'; // (54.1)
import { MINIGAME_TEXT } from '../data/minigame.js'; // (58.0)
import { canJoin } from './Minigame.js'; // (58.0)
import { stallOf } from './Stall.js';
import { SECURITY_TEXT } from '../data/security.js';
import { defenseStatus } from './Crisis.js';
import { UNIVERSITY_TEXT } from '../data/university.js'; // (32.4)
import { fieldName } from './University.js'; // (32.4)
import { CLUB_TEXT } from '../data/clubs.js'; // (32.5)
import { clubName } from './Clubs.js'; // (32.5)
import { STORY_PRIORITY, STORY_LIMITS as L, STORY_FILTERS, STORY_DEFAULT_FILTER, STORY_ACTIONS, STORY_TEXT, STORY_SMALL_WANTS, STORY_TALLY_ORDER, STORY_TALLY_TEXT, STORY_TALLIED_EVENTS, STORY_URGENT } from '../data/storyCards.js';
import { SPECIAL_KIND_NAMES } from '../data/rites.js';
import { wantName } from './Wants.js';
import { WANTS, FEARS } from '../data/wants.js';
import { condolenceStatus, giftStatus, riteVenue } from './Rites.js';
import { loyaltyTier } from './Loyalty.js';
import { foodSupply } from './TownStatus.js';
import { genitive, accusative } from '../utils/turkish.js';
import { engineOn } from './Engines.js';
import { courtOf } from './Justice.js';
import { COURT_TEXT } from '../data/justice.js';
import { PARCEL_TEXT } from '../data/parcels.js'; // (34.2)
import { LINEAGE_STORY_TEXT } from '../data/lineage.js'; // (45.1)
import { HEIRLOOMS, HEIRLOOM_STORY_TEXT } from '../data/heirloom.js'; // (45.1)

export function filterKeyOf(value) {
  return STORY_FILTERS[value] ? value : STORY_DEFAULT_FILTER;
}

const portrait = (c) => (c ? { id: c.id, name: c.name, appearance: c.appearance, look: c.look, isChild: Boolean(c.isChild) } : null);
const portraits = (...list) => list.filter(Boolean).map(portrait).slice(0, 2);
const kindName = (kind) => (kind === 'anniversary' ? 'evlilik yıl dönümü' : 'doğum günü');

/** İlk cümle (yaşam öyküsünden). */
export function firstSentence(text) {
  const t = String(text ?? '').trim();
  const m = t.match(/^.*?[.!?](?=\s|$)/);
  return m ? m[0] : t;
}

/** Olaydaki sakinler (kimlikler): izleme süzgeci ve "Git" için. */
export function involvedIds(card) {
  return card.ids ?? [];
}

/** (30.3) Dilek / korku kartının üçüncü ağız cümlesi: "{ad} {told}." (told yoksa eski biçim). */
export function toldText(kind, c, entry) {
  const def = (kind === 'fear' ? FEARS : WANTS)[entry?.key];
  if (def?.told) return `${c.name} ${def.told.replace('{who}', entry.whoName ?? 'biri')}.`;
  return kind === 'fear' ? `${genitive(c.name)} korktuğu başına geldi: ${wantName('fear', entry)}.` : `${genitive(c.name)} dileği oldu: ${wantName('want', entry)}.`;
}

const base = (event, text, chars, extra = {}) => {
  const ps = portraits(...chars);
  return { event, priority: STORY_PRIORITY[event], text, portraits: ps, ids: chars.filter(Boolean).map((c) => c.id), go: ps[0] ? { kind: 'character', id: ps[0].id } : null, action: null, ...extra };
};

/**
 * Olay yükünden kart (ya da kart gerektirmeyen olay için null).
 * ctx: { state, day, story? } — story: ölenin yaşam öyküsü (vefattan önce hesaplanır), journal: sistemin günlük metni.
 */
export function makeCard(event, p = {}, ctx = {}) {
  const state = ctx.state;
  const day = ctx.day ?? state?.time?.day ?? 0;
  let card = null;
  switch (event) {
    case 'population:died': {
      const c = p.character;
      if (!c) return null;
      const first = firstSentence(ctx.story) || p.text || '';
      const venue = state ? riteVenue(state) : null;
      card = base(event, `${c.name} aramızdan ayrıldı.${first ? ` ${first}` : ''}`, [c], {
        go: venue ? { kind: 'building', id: venue.id } : null,
        action: { type: 'story', label: STORY_ACTIONS.story },
        story: String(ctx.story ?? p.text ?? '').slice(0, L.storyChars * 2),
        key: `died:${c.id}`,
      });
      break;
    }
    case 'rite:started': {
      const names = p.rite?.names ?? [];
      if (!names.length) return null;
      const venue = p.rite?.place ?? (state ? riteVenue(state)?.id : null);
      const ids = (p.ids ?? []).slice(0, 2).map((id) => state?.characters.find((c) => c.id === id)).filter(Boolean);
      card = base(event, `${names.join(' ve ')} için anma töreni başlıyor.`, ids, {
        go: Number.isFinite(venue) ? { kind: 'building', id: venue } : null,
        action: { type: 'condolence', label: STORY_ACTIONS.condolence },
        key: `rite:${p.rite?.day}:${names.join()}`,
      });
      break;
    }
    case 'relationship:married':
      if (!p.a || !p.b) return null;
      card = base(event, `${p.a.name} ile ${p.b.name} evlendi.`, [p.a, p.b]);
      break;
    case 'family:childBorn': {
      const [a, b] = p.parents ?? [];
      if (!p.child) return null;
      card = base(event, a && b ? `${a.name} ile ${genitive(b.name)} bir evladı oldu: ${p.child.name}.` : `${p.child.name} dünyaya geldi.`, [a, p.child]);
      break;
    }
    case 'trait:evolved': {
      const c = p.character;
      if (!c) return null;
      card = base(event, ctx.journal || `${c.name} artık eskisi gibi değil.`, [c]);
      break;
    }
    case 'special:morning': {
      const c = p.character;
      if (!c) return null;
      const kind = p.kind ?? 'birthday';
      card = base(event, `Bugün ${genitive(c.name)} ${kindName(kind)}.`, [c], { action: { type: 'gift', id: c.id, label: STORY_ACTIONS.gift }, key: `special:${day}:${c.id}` });
      break;
    }
    case 'special:forgotten': {
      const c = p.character;
      if (!c) return null;
      card = base(event, `${genitive(c.name)} ${kindName(p.kind ?? 'birthday')}nü kimse hatırlamadı.`, [c]);
      break;
    }
    case 'want:fulfilled': {
      if (!p.character || !(p.points >= L.wantMin)) return null;
      if (STORY_SMALL_WANTS.includes(p.want?.key)) return null; // (42.1) küçük sosyal haber: yalnızca günlük + akşam özeti
      // (30.3) kartta üçüncü ağız: "Mehmet gönlüne göre birini buldu." (WANTS[].told)
      card = base(event, toldText('want', p.character, p.want), [p.character]);
      break;
    }
    case 'fear:realized': {
      if (!p.character || !(p.points >= L.fearMin)) return null;
      card = base(event, toldText('fear', p.character, p.fear), [p.character]);
      break;
    }
    case 'parcel:bought':
      // (34.2) kasaba genişledi: "Doğu Çayırı artık bizim!" (portre yok; "Git" yok)
      if (!p.parcel) return null;
      card = base(event, PARCEL_TEXT.story(p.parcel.name), [], { go: null, key: `parcel:${p.parcel.id}` });
      break;
    case 'pantry:low':
      // (30.3) kiler bir günden az yeter ("Git" kileri seçer)
      card = base(event, 'Kiler boşalıyor: yiyecek bir günden az yeter.', [], { go: Number.isFinite(p.buildingId) ? { kind: 'building', id: p.buildingId } : null, key: `pantry:${day}` });
      break;
    case 'winter:prep':
      // (42.1) kışa hazırlık: tek satır (portre yok; "Git" yok). Kışa 3-4 gün ve 1 gün kala, kış başına birer kez
      if (!p.text) return null;
      card = base(event, p.text, [], { go: null, key: `winter:${p.stage}:${day}` });
      break;
    case 'yearbook:ready':
      // (52) yıl dönümü: düğmesi Kasaba Arşivi'nin Yıllık sekmesini açar
      if (!p.year) return null;
      card = base(event, YEARBOOK_TEXT.card(p.year), [], { go: null, key: `year:${p.year}`, action: { type: 'yearbook', id: p.year, label: STORY_ACTIONS.yearbook } });
      break;
    case 'festival:started':
      // (54.3) yalnızca adı olan büyük şenlikler (mevsim şenliği, panayır)
      if (!p.festival?.name) return null;
      card = base(event, STORY_TEXT.festival(p.festival.name), [], { go: null, key: `festival:${day}`, once: true, front: true, action: { type: 'watch', id: day, label: STORY_ACTIONS.watch }, second: { type: 'join', id: day, label: MINIGAME_TEXT.join } }); // (58.0) "Katıl": yalnızca oyunu olan yarışmada görünür
      break;
    case 'stall:opened':
      // (54.1) şenlik sabahı: bu yıl tezgâhta ne var?
      if (!p.festival?.name) return null;
      card = base(event, STALL_TEXT.card(p.festival.name), [], { go: null, key: `stall:${day}`, once: true, action: { type: 'stall', id: day, label: STORY_ACTIONS.stall } });
      break;
    case 'crisis:raidWarning': {
      // (47.2) haydut izi: karar penceresini açan kart (karar verilene ya da baskın gelene dek kalır)
      if (!p.raid || !state) return null;
      const days = Math.ceil((p.raid.arriveAt - state.totalMinutes) / 1440);
      card = base(event, SECURITY_TEXT.story.warning(SECURITY_TEXT.story.days(days), defenseStatus(state).ok), [], { go: null, key: `raid:${p.raid.id}`, action: { type: 'raid', id: p.raid.id, label: STORY_ACTIONS.raid } });
      break;
    }
    case 'storm:struck':
    case 'crisis:raidResolved': {
      // (30.6) hasar nerede? Ne oldu ve hangi yapılar hasarlı; "Git" ilk hasarlı yapıyı seçer
      if (!engineOn('novicePath')) return null;
      const list = event === 'storm:struck' ? (p.damaged ?? []) : [state?.buildings.find((b) => b.id === p.damagedId)].filter(Boolean);
      const names = list.map((b) => b.name).filter(Boolean);
      // (47.2) hasarsız baskının sonucu da kart olur (püskürtüldü, haraç verildi, yalnızca mal gitti)
      if (!names.length) {
        if (event !== 'crisis:raidResolved' || !p.text) return null;
        card = base(event, `${p.text}.`, [], { go: null, key: `raid:${day}`, action: { type: 'security', label: STORY_ACTIONS.security } });
        break;
      }
      const what = event === 'crisis:raidResolved' ? 'Haydutlar baskın yaptı' : p.kind === 'wolves' ? 'Kurtlar Koyun Ağılı\'na daldı' : p.winter ? 'Kar fırtınası vurdu' : 'Fırtına vurdu';
      card = base(event, `${what}: ${names.join(', ')} hasarlı. Ustalar onarır; hemen onarmak için yapıya tıkla.`, [], { go: { kind: 'building', id: list[0].id }, key: `damage:${day}:${event}`, ...(event === 'crisis:raidResolved' ? { action: { type: 'security', label: STORY_ACTIONS.security } } : {}) });
      break;
    }
    case 'dilemma:resolved': {
      // (30.4b) karar sonrası: sonucu anlatan kart (kişili olayda konu sakinin portresi)
      if (!(p.dilemma?.midgame || p.place) || !p.result) return null; // (57) haritada karşılığı olan her kararın kartı var
      const chars = (p.targetIds ?? []).map((id) => state?.characters.find((c) => c.id === id)).filter(Boolean);
      card = base(event, p.result, chars, { key: `dilemma:${p.id}:${day}`, ...(p.place ? { go: { kind: 'place', ...p.place }, once: true } : {}) });
      break;
    }
    case 'trouble:waiting': {
      // (57.1) derdi olan sakin meydanda: "Git" onu gösterir, "Dinle" pencereyi açar
      const c = p.character;
      if (!c) return null;
      card = base(event, p.again ? TROUBLE_TEXT.again(c.name) : TROUBLE_TEXT.card(c.name), [c], { key: `trouble:${c.id}:${day}:${p.again ? 2 : 1}`, once: true, front: true, action: { type: 'trouble', id: c.id, label: TROUBLE_TEXT.listen } });
      break;
    }
    case 'trouble:resolved': {
      // (57.1) oyuncu seçtiyse sonuç bildirimde yazar; kendi çözdüyse ne yaptığı kısa bir kartla duyulur
      if (!p.self || !p.text) return null;
      card = base(event, p.text, [p.who, p.who2].filter(Boolean), { key: `trouble:self:${p.k}:${day}`, once: true });
      break;
    }
    case 'trouble:moment': {
      // (57.1) seçimin sonucu olduğu anda: kısa kart, "Git" ana götürür
      if (!p.text) return null;
      card = base(event, p.text, [p.who, p.who2].filter(Boolean), { key: `trouble:moment:${p.k}:${p.who?.id ?? 0}:${day}`, once: true, go: p.place ? { kind: 'place', ...p.place } : null });
      break;
    }
    case 'echo:returned': {
      // (57) eski kararın dönüşü: hangi karar, kaç gün önce, ne seçilmişti; "Git" haritadaki ana götürür
      if (!p.text) return null;
      card = base(event, p.text, p.people ?? [], { key: `echo:${p.echo.k}:${p.echo.d}`, once: true, go: p.place ? { kind: 'place', ...p.place } : null });
      break;
    }
    case 'crime:caught':
    case 'crime:unsolved': {
      // (32.1) suç: yakalanan (suçlu ve tanık portresi, "Git" suçluyu seçer) ya da kayıp (portresiz, "Git" yeri seçer)
      const k = p.kase;
      if (!k || !p.text) return null;
      const caught = event === 'crime:caught';
      const chars = caught ? [p.character, p.witness] : [];
      const go = caught ? null : p.building ? { kind: 'building', id: p.building.id } : p.victim ? { kind: 'character', id: p.victim.id } : null;
      // (32.2) Adalet Sarayı varken dava saraya düşer: kartta "Dava dosyası" (courtOf, ENGINES.court kapalıyken hep null)
      const court = caught && state && courtOf(state);
      card = base(event, court ? `${p.text} ${COURT_TEXT.opened}` : p.text, chars, { key: `crime:${k.id}`, crime: true, ...(caught ? {} : { go }), ...(court ? { action: { type: 'case', id: k.id, label: STORY_ACTIONS.case } } : {}) });
      break;
    }
    case 'crime:unease':
      if (!p.text) return null;
      card = base(event, p.text, [], { go: null, key: `unease:${day}` });
      break;
    case 'court:verdict': {
      // (32.2) karar: sert / zalim önemli (öncelik 4), adil / hafif / gevşek kısa kart
      if (!p.kase || !p.text) return null;
      const heavy = p.band === 'harsh' || p.band === 'cruel';
      card = base(event, p.text, [p.character, p.victim], { key: `court:v:${p.kase.id}`, ...(heavy ? { priority: 4 } : {}) });
      break;
    }
    case 'court:exiled':
      if (!p.character || !p.text) return null;
      card = base(event, p.text, (p.kin ?? []).slice(0, 2), { key: `court:x:${p.character.id}` });
      break;
    case 'court:revealed':
      if (!p.kase || !p.text) return null;
      card = base(event, p.text, [p.character, p.witness], { key: `court:r:${p.kase.id}`, action: { type: 'case', id: p.kase.id, label: STORY_ACTIONS.case } });
      break;
    case 'court:stale':
      if (!p.kase || !p.text) return null;
      card = base(event, p.text, [p.character], { key: `court:s:${p.kase.id}` });
      break;
    case 'renown:tier': {
      // (32.3) Krallık İtibarı kademesi: Gözde'ye çıkış ve Şüpheli'ye düşüş önemli (4)
      if (!p.text) return null;
      const heavy = (p.up && p.key === 'favored') || (!p.up && p.key === 'bad');
      card = base(event, p.text, [], { key: `renown:t:${day}:${p.key}`, ...(heavy ? { priority: 4 } : {}) });
      break;
    }
    case 'renown:grant':
      if (!p.key || !p.name) return null;
      card = base(event, `Kraliyet Lütufnamesi geldi: ${p.name} kurma izni! (İnşa Et → Kraliyet Lütfu)`, [], { key: `renown:g:${p.key}`, once: true, action: { type: 'letter', id: p.key, label: STORY_ACTIONS.letter } });
      break;
    case 'university:admitted':
    case 'university:graduated':
    case 'university:dropped': {
      // (32.4) Darülfünun: "Zeynep Darülfünun'u Şifacılık bölümünden bitirdi."
      if (!p.character || !p.field) return null;
      const t = UNIVERSITY_TEXT[event.slice(11)];
      const text = t.replace('{name}', p.character.name).replace('{field}', fieldName(p.field)).replace('{pct}', String(Math.floor((p.ratio ?? 0) * 100)));
      card = base(event, text, [p.character], { key: `uni:${event.slice(11, 13)}:${p.character.id}`, ...(p.first ? { once: true } : {}) }); // (32.6a) ilk mezun tek seferlik
      break;
    }
    case 'club:founded':
    case 'club:work':
    case 'club:exhibition': {
      // (32.5) Hobi evleri: kuruluş (ilk 3 üye), ürün kilometre taşları, Kasaba Sergisi. "Yalnızca önemli"de günde en çok bir kulüp kartı.
      const people = (p.members ?? (p.ids ?? []).map((id) => state?.characters.find((c) => c.id === id))).filter(Boolean);
      const go = p.building ? { kind: 'building', id: p.building.id } : null;
      if (event === 'club:founded') {
        if (!p.key || people.length < 3) return null;
        const text = CLUB_TEXT.founded.replace('{club}', clubName(p.key)).replace('{names}', people.slice(0, 3).map((c) => c.name).join(', '));
        card = base(event, text, people.slice(0, 3), { key: `club:f:${p.key}`, club: true, once: true, go });
      } else if (event === 'club:work') {
        if (!p.key || !p.text) return null;
        const chars = [...(p.recipient ? [p.recipient] : []), ...people].slice(0, 3);
        card = base(event, p.text, chars, { key: `club:w:${p.key}:${p.kind}:${p.n ?? 0}`, club: true, go, ...(p.milestone ? { priority: STORY_PRIORITY['club:milestone'] } : {}) });
      } else {
        if (!p.text) return null;
        card = base(event, p.text, people.slice(0, 3), { key: `club:x:${p.key}`, club: true, once: true, go });
      }
      break;
    }
    case 'mahalle:special': {
      // (56) nadir ve özel mahalle sahnesi (günde en çok 1)
      if (!p.text) return null;
      const people = (p.people ?? []).filter(Boolean).slice(0, 3);
      card = base(event, p.text, people, { key: `mahalle:${day}:${p.scene?.key ?? 'sp'}` });
      break;
    }
    case 'apprentice:grandmaster':
      if (!p.character) return null;
      card = base(event, `${p.character.name} Başusta oldu.`, [p.character]);
      break;
    case 'masterwork:created':
      if (!p.character) return null;
      card = base(event, `${p.character.name} usta işi bir eser yaptı${p.piece?.name ? `: ${p.piece.name}` : ''}.`, [p.character]);
      break;
    case 'relationship:partnered':
      if (!p.a || !p.b) return null;
      card = base(event, `${p.a.name} ile ${p.b.name} birbirine âşık oldu.`, [p.a, p.b]);
      break;
    case 'chemistry:kindred':
      if (!p.a || !p.b) return null;
      card = base(event, `${p.a.name} ile ${p.b.name} ruh ikizi oldu.`, [p.a, p.b]);
      break;
    case 'loyalty:changed': {
      const c = p.character;
      if (!c) return null;
      const tier = loyaltyTier(p.to);
      card = base(event, tier === 'bitter' ? `${c.name} yönetime kırgın.` : tier === 'loyal' ? `${c.name} yönetime sadık.` : '', [c]);
      if (!card.text) return null;
      break;
    }
    case 'moodlet:mourning':
      if (!p.character) return null;
      card = base(event, p.whoName ? `${p.character.name}, ${p.whoName} için yas tutuyor.` : `${p.character.name} yas tutuyor.`, [p.character]);
      break;
    case 'moodlet:consoled':
      if (!p.by || !p.character) return null;
      card = base(event, `${p.by.name}, yasta olan ${accusative(p.character.name)} teselli etti.`, [p.by, p.character]);
      break;
    case 'family:grownUp':
      if (!p.character) return null;
      card = base(event, `${p.character.name} büyüdü, artık genç bir sakin.`, [p.character]);
      break;
    case 'venerable:became':
      if (!p.character) return null;
      card = base(event, `${p.character.name} Saygın Büyük oldu, artık kasabanın bilgesi.`, [p.character]);
      break;
    case 'relationship:quarrel':
      if (!p.a || !p.b) return null;
      if (!p.firstToday && !ctx.watchedForce) return null; // o günün ilk atışması
      card = base(event, `${p.a.name} ile ${p.b.name} atıştı.`, [p.a, p.b]);
      break;
    case 'relationship:reconciled':
      if (!p.a || !p.b) return null;
      card = base(event, `${p.a.name} ile ${p.b.name} barıştı.`, [p.a, p.b]);
      break;
    case 'lineage:gen2Wedding': {
      if (!p.a || !p.b) return null;
      const gen = Math.max(p.a.generation ?? 2, p.b.generation ?? 2);
      card = base(event, LINEAGE_STORY_TEXT.gen2Wedding(p.a.name, p.b.name, gen), [p.a, p.b]);
      break;
    }
    case 'lineage:handover':
      if (!p.elder || !p.heir) return null;
      card = base(event, LINEAGE_STORY_TEXT.handover(p.elder.name, p.heir.name), [p.elder, p.heir], {
        go: p.home ? { kind: 'building', id: p.home.id } : { kind: 'character', id: p.heir.id },
      });
      break;
    case 'lineage:newHome':
      if (!p.a || !p.b) return null;
      card = base(event, LINEAGE_STORY_TEXT.newHome(p.a.name, p.b.name), [p.a, p.b], {
        go: p.home ? { kind: 'building', id: p.home.id } : { kind: 'character', id: p.a.id },
      });
      break;
    case 'lineage:housingPetition':
      if (!p.a || !p.b || !p.petition) return null;
      card = base(event, LINEAGE_STORY_TEXT.housingPetition(p.a.name, p.b.name), [p.a, p.b]);
      break;
    case 'heirloom:created': {
      if (!p.character) return null;
      const item = HEIRLOOMS[p.kind]?.name ?? p.slot?.name ?? 'yadigâr';
      card = base(event, HEIRLOOM_STORY_TEXT.created(p.character.name, item), [p.character]);
      break;
    }
    case 'heirloom:passed': {
      if (!p.from || !p.to) return null;
      const item = HEIRLOOMS[p.kind]?.name ?? p.slot?.name ?? 'yadigâr';
      card = base(event, HEIRLOOM_STORY_TEXT.passed(p.from.name, p.to.name, item), [p.from, p.to]);
      break;
    }
    default:
      return null;
  }
  if (!card) return null;
  card.day = day;
  card.key ??= `${event}:${card.ids.join(',')}:${day}`;
  return card;
}

/** Sakin kimliği olaylarından hangileri bu kartı izlenen sakin kartı yapar. */
export function isWatchedCard(card, watched) {
  return Boolean(watched?.length) && card.ids.some((id) => watched.includes(id));
}

/** Süzgeç: kart gösterilir mi? Kapalıyken hiçbir kart; izlenen sakinin her olayı süzgeçten bağımsızdır. */
export function allows(card, filter, watched = []) {
  const f = STORY_FILTERS[filterKeyOf(filter)];
  if (f.min === Infinity) return false;
  return card.priority >= f.min || isWatchedCard(card, watched);
}

/**
 * Kuyruğa ekler: aynı anahtarlı kart tekrar girmez; sınır aşılırsa önceliği en düşük (eşitse en eski) atılır.
 * Dönüş: { queue, dropped: kart | null, added: bool }
 */
export function enqueue(queue, card, limit = L.queue) {
  if (queue.some((c) => c.key === card.key)) return { queue, dropped: null, added: false };
  const next = [...queue, card];
  if (next.length <= limit) return { queue: next, dropped: null, added: true };
  // (32.6a) tek seferlik kart (once: kuruluş, sergi, lütuf, ilk mezun) atılacak kart olarak seçilmez (hepsi tek seferlikse eski kural)
  let worst = -1;
  for (let i = 0; i < next.length; i++) if (!next[i].once && (worst < 0 || next[i].priority < next[worst].priority)) worst = i;
  if (worst < 0) {
    worst = 0;
    for (let i = 1; i < next.length; i++) if (next[i].priority < next[worst].priority) worst = i;
  }
  const dropped = next.splice(worst, 1)[0];
  return { queue: next, dropped, added: dropped !== card };
}

/**
 * (54.1) Hemen görünmesi gereken kart (card.front) için yerini bırakacak görünen kart: önce eylemi olmayan, sonra en eski. Acil kart, açık
 * duran öykü ve başka bir "hemen görünen" kart yerini bırakmaz (hepsi böyleyse null: yeni kart fazladan görünür).
 */
export function yieldingCard(visible) {
  const list = visible.filter((c) => !STORY_URGENT.includes(c.event) && !c.open && !c.front);
  return list.find((c) => !c.action || c.used) ?? list[0] ?? null;
}

/** Kuyrukta sıradaki kartın dizini (en yüksek öncelik, eşitte en eski); boşsa -1. */
export function nextIndex(queue) {
  let best = -1;
  for (let i = 0; i < queue.length; i++) if (best < 0 || queue[i].priority > queue[best].priority) best = i;
  return best;
}

/** (42.1) Günün küçük sosyal haberlerinin sayımı -> "3 yeni dostluk, 1 atışma, 2 barışma" (hiçbiri yoksa boş metin). */
export function tallyText(tally) {
  return STORY_TALLY_ORDER.filter((k) => (tally?.[k] ?? 0) > 0).map((k) => STORY_TALLY_TEXT[k](tally[k])).join(', ');
}

/**
 * Gün özeti kartı: günün sosyal haber sayımı ("Bugün kasabada: 3 yeni dostluk, 1 atışma, 2 barışma") ve (varsa) kart olamayan öteki
 * olaylardan en önemlileri (toplam en çok L.summaryItems parça). Sayılan olaylar (atışma, barışma, gönül bulma) bir daha ayrıca yazılmaz.
 * Hiçbiri yoksa null.
 */
export function daySummary(missed, day, tally = null) {
  const counted = tallyText(tally);
  const others = missed.filter((c) => !STORY_TALLIED_EVENTS.includes(c.event));
  if (!counted && !others.length) return null;
  const room = Math.max(0, L.summaryItems - (counted ? 1 : 0));
  const ranked = others.map((c, i) => ({ c, i })).sort((a, b) => b.c.priority - a.c.priority || a.i - b.i).slice(0, room).map((x) => x.c);
  const parts = [...(counted ? [counted] : []), ...ranked.map((c) => c.text.replace(/\.$/, ''))];
  const text = `${STORY_TEXT.summaryLead} ${parts.join('; ')}.`;
  const chars = [];
  for (const c of ranked) for (const pt of c.portraits) if (!chars.some((x) => x.id === pt.id) && chars.length < 2) chars.push(pt);
  return {
    event: 'story:summary',
    priority: STORY_PRIORITY['story:summary'],
    text,
    portraits: chars,
    ids: chars.map((x) => x.id),
    go: chars[0] ? { kind: 'character', id: chars[0].id } : null,
    action: null,
    day,
    key: `summary:${day}`,
    summary: true,
  };
}

/** "Yakından izle" listesi: kimliği ekler / çıkarır (en çok watchedMax). Dönüş: { list, ok }. */
export function toggleWatched(list, id, max = L.watchedMax) {
  if (list.includes(id)) return { list: list.filter((x) => x !== id), ok: true, on: false };
  if (list.length >= max) return { list, ok: false, on: false };
  return { list: [...list, id], ok: true, on: true };
}

/** Ölen / ayrılan sakinleri düşürür. */
export function pruneWatched(list, state) {
  return list.filter((id) => state.characters.some((c) => c.id === id));
}

/** Kayıttaki izleme listesi: yinelenenler ve sayı dışı değerler atılır, en çok watchedMax. */
export function restoreWatched(data) {
  if (!Array.isArray(data)) return [];
  return [...new Set(data.filter((x) => Number.isInteger(x) && x >= 0))].slice(0, L.watchedMax);
}

/** Eylem düğmesinin durumu: { show, enabled, reason }. Kart kullanıldıysa pasif. a: kartın eylemi ya da ikinci düğmesi. */
export function actionStatus(state, card, a = card.action) {
  if (!a) return { show: false, enabled: false, reason: '' };
  if (a.type === 'join') { // (58.0) yarışma bitene dek; yer ayrıldıysa pasif
    const show = state.events.festival.lastDay === a.id && canJoin(state);
    return { show, enabled: show && !card.joined, reason: '' };
  }
  if (a.type === 'story') return { show: true, enabled: true, reason: '' };
  if (card.used) return { show: true, enabled: false, reason: 'Yapıldı' };
  if (a.type === 'gift') {
    const c = state.characters.find((x) => x.id === a.id);
    const st = c ? giftStatus(state, c) : { ok: false, reason: 'Sakin yok' };
    return { show: st.ok, enabled: st.ok, reason: st.reason ?? '' };
  }
  if (a.type === 'condolence') {
    const st = condolenceStatus(state, foodSupply(state));
    return { show: st.ok, enabled: st.ok, reason: st.reason ?? '' };
  }
  if (a.type === 'watch') return { show: true, enabled: Boolean(state.events.festival.active && state.events.festival.lastDay === a.id), reason: '' }; // (54.3) şenlik sürdükçe
  if (a.type === 'stall') return { show: true, enabled: Boolean(stallOf(state)), reason: '' }; // (54.1)
  if (a.type === 'letter') return { show: true, enabled: true, reason: '' }; // (32.3)
  if (a.type === 'security') return { show: true, enabled: true, reason: '' }; // (47.2)
  if (a.type === 'trouble') { // (57.1) sakin beklediği sürece
    const waiting = state.echoes?.t?.c?.w === a.id;
    return { show: waiting, enabled: waiting, reason: '' };
  }
  if (a.type === 'yearbook') return { show: true, enabled: state.yearbook?.seen < a.id && yearInfo(state).dayOfYear <= YEARBOOK.cardDays, reason: '' }; // (52)
  if (a.type === 'raid') {
    const waiting = state.crisis?.raid?.id === a.id; // (47.2) karar hâlâ bekliyor mu
    return { show: waiting, enabled: waiting, reason: '' };
  }
  if (a.type === 'case') {
    // (32.2) dava hâlâ açıksa dosya açılır
    const open = Boolean(state.justice?.cases?.some((k) => k.id === a.id)) && Boolean(courtOf(state));
    return { show: open, enabled: open, reason: open ? '' : 'Karara bağlandı' };
  }
  return { show: false, enabled: false, reason: '' };
}

export { SPECIAL_KIND_NAMES };
