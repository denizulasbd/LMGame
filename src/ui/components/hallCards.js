// (46.1) Belediye Konağı ve Halk & Krallık > Belediye sekmesinin ortak arayüz parçaları:
// İç Vergi ve Öşür kartı, Kraliyet Fermanı kartı, Kasaba Doktrini / Belediye Fermanları ve Keşif Seferleri.
// Yalnızca GameState okur; istekleri olay olarak yayınlar ('ui:setTaxRate', 'ui:deliverDecree', 'ui:rejectDecree',
// 'ui:civicProject', 'ui:launchExpedition', 'ui:rallyBell').
import { el } from '../dom.js';
import { getAnyIconURL, getIconDataURL } from '../../art/ui/index.js';
import { adoptTip } from './HoverTip.js';
import { relicShelf, goldDecreeCards } from './luxuryCards.js';
import { BUILDINGS } from '../../data/buildings.js';
import { CIVIC_TEXT } from '../../data/civic.js';
import { TAX_RATES, TAX_RATE_KEYS, TAX, DECREES, DECREE_ITEMS } from '../../data/crown.js';
import { DOCTRINES, DOCTRINE_KEYS } from '../../data/doctrines.js';
import { EXPLORATION, EXOTIC_ITEMS } from '../../data/exploration.js';
import { LOYALTY_SOURCES } from '../../data/loyalty.js';
import { RESOURCES, formatCost } from '../../data/resources.js';
import { CIVIC_PROJECTS, CIVIC_PROJECT_KEYS } from '../../data/town.js';
import { townHallOf } from '../../systems/Civic.js';
import { civicStatus, CivicSystem } from '../../systems/CivicSystem.js';
import { estimateTax, levyAmount, levyPlan, decreeStatus, reputationLevel, taxLockLeft } from '../../systems/Crown.js';
import { engineOn } from '../../systems/Engines.js';
import { expeditionLaunchStatus, pickParty } from '../../systems/Exploration.js';
import { buildingStatus } from '../../systems/Money.js';
import { formatRemaining } from '../../systems/Petitions.js';
import { rallyStatus, isRallyActive, RALLY } from '../../systems/RallySystem.js';

const percent = (value) => `%${Math.round(value * 100)}`;
const signed = (v) => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(v)}`;

function btn(label, title, onClick) {
  const b = el('button', { className: 'hud-btn', type: 'button', text: label, title, tabIndex: -1 });
  b.addEventListener('mousedown', (e) => e.preventDefault());
  b.addEventListener('click', onClick);
  return b;
}

/** (30.3) Vergi kademesinin sadakat etkisi (düğme ipucu). */
export function taxLoyaltyText(rate, current) {
  const daily = LOYALTY_SOURCES.taxDaily[rate] ?? 0;
  const collected = LOYALTY_SOURCES.taxCollected[rate] ?? 0;
  const raise = rate === 'heavy' && current !== 'heavy' ? ` · geçişte ${signed(LOYALTY_SOURCES.taxRaisedToHeavy)}` : '';
  return `Günlük: herkes ${signed(daily)} sadakat · tahsilatta ${signed(collected)}${raise}`;
}

/**
 * İç Vergi ve Öşür kartı: kademe düğmeleri, kilit notu, sıradaki tahsilat tahmini ve son tahsilat.
 * `scope === 'panel'` seçicileri (.tax-rate-button, .tax-lock-note) BuildingPanel testleriyle uyumludur;
 * `scope === 'civic'` Halk ve Krallık penceresinde çakışmayan sınıflar (.civic-tax-btn, .civic-tax-lock-note) kullanır.
 */
export function buildTaxCard(state, { emit, scope = 'panel', armState, onRefresh } = {}) {
  const tax = state.tax;
  const rate = TAX_RATES[tax.rate];
  const est = estimateTax(state);
  const lockLeft = taxLockLeft(state);
  const btnCls = scope === 'civic' ? 'civic-tax-btn' : 'tax-rate-button';
  const lockNoteCls = scope === 'civic' ? 'civic-tax-lock-note' : 'tax-lock-note';

  const buttons = TAX_RATE_KEYS.map((key) => {
    const def = TAX_RATES[key];
    const locked = lockLeft > 0 && key !== tax.rate;
    // (30.3) ipucunda beklenen sadakat etkisi: "Günlük: herkes −3 sadakat · tahsilatta −7"
    const effect = engineOn('discontent') ? `\n${taxLoyaltyText(key, tax.rate)}` : '';
    // (30.6) tıklamadan ÖNCE "3 gün değiştirilemez"; Ağır Vergi ilk tıklamada onay ister (ikinci tıklama uygular)
    const novice = engineOn('novicePath');
    const lockNote = novice && key !== tax.rate && !locked ? `\nSeçersen ${TAX.lockDays} gün değiştirilemez` : '';
    const armed = novice && key === 'heavy' && key !== tax.rate && armState?.armed === true;
    const label = armed ? 'Emin misin?' : def.short;
    const tip = armed
      ? `Ağır Vergi: çalışma hızı −%15, güven ve sadakat düşer, ${TAX.lockDays} gün değiştirilemez. Onaylamak için yeniden tıkla.`
      : locked
        ? `Ferman kilitli: ${formatRemaining(lockLeft)}${effect}`
        : `${def.name}: ${def.description}${effect}${lockNote}`;
    const b = adoptTip(btn(label, tip, () => {
      if (novice && key === 'heavy' && tax.rate !== 'heavy' && armState && armState.armed !== true) {
        armState.armed = true;
        clearTimeout(armState.timer);
        armState.timer = setTimeout(() => {
          armState.armed = false;
          onRefresh?.();
        }, 6000);
        onRefresh?.();
        return;
      }
      if (armState) {
        armState.armed = false;
        clearTimeout(armState.timer);
      }
      emit('ui:setTaxRate', { rate: key });
    }));
    b.disabled = locked;
    b.classList.add(btnCls, `is-${key}`);
    b.classList.toggle('is-active', key === tax.rate);
    b.dataset.rate = key;
    return b;
  });

  const last = tax.last
    ? `Son tahsilat (Gün ${tax.last.day}, ${TAX_RATES[tax.last.rate]?.short}): +${tax.last.gold} altın${Object.keys(tax.last.goods ?? {}).length ? `, öşür ${Object.values(tax.last.goods).reduce((a, b) => a + b, 0)} birim` : ''}`
    : 'Henüz tahsilat yapılmadı';

  return el('div', { className: `decree luxury-card tax-card is-${tax.rate}` }, [
    el('div', { className: 'decree-head' }, [el('img', { src: getAnyIconURL(rate.icon), alt: '' }), rate.name, el('span', { className: 'decree-state', text: `%${rate.percent}` })]),
    ...(engineOn('novicePath') ? [el('div', { className: `upgrade-text ${lockNoteCls}${lockLeft > 0 ? ' is-active' : ''}`, text: lockLeft > 0 ? `Kilitli: ${formatRemaining(lockLeft)} sonra değiştirilebilir` : `Seçtiğin kademe ${TAX.lockDays} gün değiştirilemez` })] : []),
    el('div', { className: 'tax-rates' }, buttons),
    el('div', { className: 'upgrade-text', text: rate.description }),
    el('div', { className: `upgrade-text${lockLeft > 0 ? ' is-active' : ''}`, text: lockLeft > 0 ? `Ferman kilitli: ${formatRemaining(lockLeft)} (kademe ${TAX.lockDays} oyun günü boyunca değiştirilemez)` : `Kademeyi değiştirirsen ferman ${TAX.lockDays} gün kilitlenir (bir tam tahsilat döngüsü).` }),
    el('div', { className: 'upgrade-text', text: `Sıradaki tahsilat ${formatRemaining(tax.nextAt - state.totalMinutes)} sonra (${TAX.everyDays} günde bir, ${TAX.hour}:00): tahminen +${est.gold} altın${est.goods ? `, ${est.goods} birim öşür` : ''} (${est.payers} vergi veren)` }),
    el('div', { className: 'upgrade-text', text: last }),
  ]);
}

/** Süren Kraliyet Fermanı kartı (yoksa null). */
export function buildRoyalDecreeCard(state, { emit } = {}) {
  const decree = state.crown?.decree;
  if (!decree) return null;
  const def = DECREES[decree.kind];
  const st = decreeStatus(state, decree);
  const needText = Object.entries(decree.need ?? {}).map(([r, v]) => `${RESOURCES[r].name} ${Math.min(state.resources[r] ?? 0, v)}/${v}`).join(' · ')
    || (def.kind === 'research' ? 'Süre içinde bir araştırma tamamla' : 'Depodaki bir usta işi eseri gönder');
  const reward = decree.reward ? `Ödül: ${decree.reward.gold} altın${decree.reward.item ? ` + ${DECREE_ITEMS[decree.reward.item].name}` : ''}` : '';
  const deliver = btn('Teslim Et', st.ok ? 'Fermanı teslim et ve ödülü al' : st.reason, () => emit('ui:deliverDecree'));
  deliver.classList.add('upgrade-button');
  deliver.disabled = !st.ok;
  const reject = btn('Reddet', 'Fermanı reddet: Krallık para / erzak cezası keser, itibar düşer', () => emit('ui:rejectDecree'));
  reject.classList.add('decree-reject');
  return el('div', { className: 'decree luxury-card royal-decree' }, [
    el('div', { className: 'decree-head' }, [el('img', { src: getAnyIconURL('decree'), alt: '' }), def.name, el('span', { className: 'decree-state', text: formatRemaining(decree.deadline - state.totalMinutes) })]),
    el('div', { className: 'upgrade-text', text: `"${def.text}"` }),
    el('div', { className: 'upgrade-text', text: needText }),
    el('div', { className: 'upgrade-text', text: reward }),
    el('div', { className: 'upgrade-row' }, [reject, deliver]),
  ]);
}

/** (28.4) Kasaba Doktrini özeti: seçilmişse etkileri, değilse üç yol ve uyarı. */
export function buildDoctrineSummary(state) {
  const chosen = state.doctrine?.chosen;
  if (chosen) {
    const d = DOCTRINES[chosen];
    return el('div', { className: 'decree doctrine-card is-done' }, [
      el('div', { className: 'decree-head' }, [el('img', { src: getIconDataURL(d.icon), alt: '' }), `Kasaba Doktrini: ${d.name}`, el('span', { className: 'decree-state', text: `Gün ${state.doctrine.day}` })]),
      el('div', { className: 'upgrade-text', text: d.description }),
      el('div', { className: 'upgrade-text', text: 'Öteki iki doktrinin araştırma ve fermanları kilitlidir.' }),
    ]);
  }
  return el('div', { className: 'decree doctrine-card' }, [
    el('div', { className: 'decree-head' }, [el('img', { src: getAnyIconURL('book'), alt: '' }), 'Kasaba Doktrini: henüz seçilmedi']),
    el('div', { className: 'upgrade-text is-active', text: 'Bir doktrine bağlı ilk araştırmayı ya da fermanı başlattığında o doktrin SEÇİLİR; ötekilerin yolları kalıcı olarak kilitlenir.' }),
    ...DOCTRINE_KEYS.map((k) => el('div', { className: 'upgrade-text', text: `${DOCTRINES[k].name}: ${DOCTRINES[k].short}` })),
  ]);
}

/** Belediye ferman kartları (Büyük Kışlık Ziyafet, Depo Genişletmesi, Zanaat Loncası, Ticaret Beratı). */
export function buildCivicDecreeCards(state, { emit } = {}) {
  return CIVIC_PROJECT_KEYS.map((id) => {
    const project = CIVIC_PROJECTS[id];
    const st = civicStatus(state, id, true);
    const done = st.maxed;
    const levelText = project.levels ? `Kademe ${Math.min(st.level, project.levels.length)}/${project.levels.length}` : done ? 'İlan edildi' : project.cooldownDays ? 'Tekrarlanabilir' : 'Bir kez';
    const costs = Object.entries(st.cost).map(([r, v]) =>
      el('span', { className: `build-cost${state.resources[r] < v ? ' is-missing' : ''}` }, [el('img', { src: getIconDataURL(RESOURCES[r].icon), alt: RESOURCES[r].name }), String(v)])
    );
    if (st.provisions) {
      const stores = state.resources.bread + state.resources.food;
      costs.push(el('span', { className: `build-cost${stores < st.provisions ? ' is-missing' : ''}`, title: 'Erzak: önce ekmek, yetmezse yiyecek' }, [el('img', { src: getIconDataURL('bread'), alt: 'Erzak' }), `${st.provisions} erzak`]));
    }
    const go = btn(done ? 'Tamamlandı' : 'Fermanı İlan Et', st.ok ? `${project.name}: ${CivicSystem.describeCost(st)}` : st.reason, () =>
      emit('ui:civicProject', { id })
    );
    go.classList.add('upgrade-button');
    go.disabled = !st.ok;
    return el('div', { className: `decree${done ? ' is-done' : ''}` }, [
      el('div', { className: 'decree-head' }, [el('img', { src: getIconDataURL(project.icon), alt: '' }), project.name, el('span', { className: 'decree-state', text: levelText })]),
      el('div', { className: 'upgrade-text', text: project.description }),
      ...(project.doctrine ? [el('div', { className: `upgrade-text doctrine-tag${!st.ok && st.reason?.startsWith('Doktrin kilitli') ? '' : ' is-active'}`, text: `Doktrin: ${DOCTRINES[project.doctrine].name}${st.reason?.startsWith('Doktrin kilitli') ? ' (kilitli)' : ''}` })] : []),
      ...(done ? [] : [el('div', { className: 'upgrade-row' }, [el('span', { className: 'build-costs' }, costs), go])]),
      ...(!st.ok && !done ? [el('div', { className: 'upgrade-text is-active', text: st.reason })] : []),
    ]);
  });
}

/** (16. aşama) Keşif Seferleri gövde düğümleri (başlık hariç). */
export function buildExpeditionNodes(state, { source, emit } = {}) {
  const exp = state.dilemma.expedition;
  const ex = state.exploration;
  const children = [];
  if (exp) {
    const names = exp.members.map((id) => state.characters.find((c) => c.id === id)?.name).filter(Boolean);
    const left = Math.max(0, Math.ceil((exp.until - state.totalMinutes) / 60));
    children.push(el('div', { className: 'upgrade-text is-active', text: `Yolda: ${names.join(', ')} · dönüşe ≈${left} saat` }));
    for (const l of exp.log ?? []) children.push(el('div', { className: 'upgrade-text', text: `• ${l.text}` }));
    if ((exp.adventures?.length ?? 0) > (exp.next ?? 0)) children.push(el('div', { className: 'upgrade-text', text: 'Kafile yolda yeni bir maceraya doğru ilerliyor; kararını soracaklar' }));
  } else {
    const st = expeditionLaunchStatus(state, source);
    const cost = Object.entries(EXPLORATION.cost).map(([r, v]) =>
      el('span', { className: `build-cost${state.resources[r] < v ? ' is-missing' : ''}` }, [el('img', { src: getIconDataURL(RESOURCES[r].icon), alt: RESOURCES[r].name }), String(v)])
    );
    const party = pickParty(state.characters, EXPLORATION.partySize).map((c) => c.name);
    const go = btn('Sefere Çıkar', st.ok ? `${EXPLORATION.partySize} kişilik kafile bir gün sürecek bir sefere çıkar; yolda iki kez kararını isteyecekler` : st.reason, () =>
      emit('ui:launchExpedition', { source })
    );
    go.classList.add('upgrade-button');
    go.disabled = !st.ok;
    children.push(el('div', { className: 'upgrade-text', text: `Kafile: ${party.join(', ') || '-'} (ustalar ve Sağlam Aletliler maceralarda riski azaltır)` }));
    children.push(el('div', { className: 'upgrade-row' }, [el('span', { className: 'build-costs' }, cost), go]));
    if (!st.ok) children.push(el('div', { className: 'upgrade-text is-active', text: st.reason }));
  }
  const last = ex.log[ex.log.length - 1];
  if (last) children.push(el('div', { className: 'upgrade-text', text: `Son sefer (Gün ${last.day}): ${last.route} Seferi · ${last.members.join(', ')}${last.finds.length ? ` · ${last.finds.length} ganimet` : ''}` }));
  const inv = [
    ...['vineSeed', 'ancientTorch', 'relicShard'].filter((k) => ex.items[k] > 0).map((k) => `${EXOTIC_ITEMS[k].name} ×${ex.items[k]}${k === 'relicShard' ? `/${EXPLORATION.shardsPerRelic}` : ''}`),
    ...(ex.cityMap ? [`${EXOTIC_ITEMS.cityMap.name} (tüccar iki kat sık gelir)`] : []),
  ];
  children.push(el('div', { className: 'upgrade-text', text: inv.length ? `Ganimet sandığı: ${inv.join(' · ')}` : `${ex.expeditions} sefer düzenlendi · ganimet sandığı boş` }));
  return children;
}

/**
 * Halk ve Krallık penceresinin Belediye ('hall') sekmesi:
 * Sol sütun İç Vergi ve Öşür; sağ sütun Krallık vergisi / aktif ferman / Toplanma Zili / yapı bağlantısı;
 * altta tam genişlikte Belediye Konağı bölümü (kuruluysa fermanlar + yadigârlar + altın fermanları + seferler;
 * kurulu değilse ilerleme / inşa et / kilit notu).
 */
export function buildCivicHallDetail(state, { emit, armState, onRefresh, openHall, openBuildTownHall } = {}) {
  const hall = townHallOf(state);
  const site = hall ? null : state.buildings.find((b) => b.type === 'townHall' && b.underConstruction) ?? null;
  const cr = state.crown ?? {};
  const amount = cr.notice?.amount ?? levyAmount(state);
  const plan = levyPlan(state, amount);
  const levyLeft = formatRemaining((cr.nextLevyAt ?? state.totalMinutes) - state.totalMinutes);
  const rep = reputationLevel(cr.reputation ?? 50);
  const levyText = cr.notice
    ? `Kraliyet Tahsildarı yolda! ${levyLeft} sonra ${amount} altın ${plan.ok ? (Object.keys(plan.goods).length ? '(altın yetmiyor: bir kısmı malla ödenecek)' : '(hazine hazır)') : `— ${plan.short} altın eksik: ödenemezse hazineye el konur!`}`
    : `Sıradaki Krallık Vergisi ${levyLeft} sonra: yaklaşık ${amount} altın`;
  const bellSt = rallyStatus(state);
  const decreeCard = buildRoyalDecreeCard(state, { emit });
  const hallBuildSt = !hall && !site ? buildingStatus(state, 'townHall') : null;

  const key = JSON.stringify([
    state.tax?.rate,
    state.tax?.lockedUntil,
    Math.floor(taxLockLeft(state) / 60),
    state.tax?.last,
    Math.floor(((state.tax?.nextAt ?? 0) - state.totalMinutes) / 60),
    estimateTax(state),
    armState?.armed === true,
    cr.reputation,
    cr.notice,
    cr.paid,
    cr.levies,
    cr.delivered,
    cr.statueRight,
    Math.floor(((cr.nextLevyAt ?? 0) - state.totalMinutes) / 60),
    amount,
    cr.decree ? decreeStatus(state, cr.decree) : null,
    cr.decree ? Math.floor((cr.decree.deadline - state.totalMinutes) / 60) : null,
    bellSt.ok,
    bellSt.reason,
    isRallyActive(state),
    hall?.id ?? null,
    site ? Math.floor(site.buildRatio * 100) : null,
    state.town?.tier,
    state.doctrine?.chosen,
    hall ? CIVIC_PROJECT_KEYS.map((id) => { const st = civicStatus(state, id, true); return `${st.ok}:${st.level}:${st.maxed}`; }) : null,
    hall ? [state.luxury, Math.floor((state.buffs?.goldBonus ?? 0) / 60), Math.floor((state.buffs?.royalArchitects ?? 0) / 60), state.time.day] : null,
    hall ? [state.exploration?.expeditions, state.dilemma?.expedition ? [state.dilemma.expedition.members, state.dilemma.expedition.log?.length, Math.floor((state.dilemma.expedition.until - state.totalMinutes) / 60)] : null, expeditionLaunchStatus(state, 'townHall').reason] : null,
    state.resources,
  ]);

  const taxSection = el('div', { className: 'civic-section' }, [
    el('div', { className: 'civic-section-title', text: CIVIC_TEXT.hall.taxTitle }),
    buildTaxCard(state, { emit, scope: 'civic', armState, onRefresh }),
  ]);

  const crownCard = el('div', { className: `decree luxury-card crown-card${cr.notice && !plan.ok ? ' is-revolt' : ''}` }, [
    el('div', { className: 'decree-head' }, [el('img', { src: getAnyIconURL('crown'), alt: '' }), `Krallık İtibarı %${Math.round(cr.reputation ?? 50)}`, el('span', { className: 'decree-state', text: rep.name })]),
    el('div', { className: `upgrade-text${cr.notice ? ' is-active' : ''}`, text: levyText }),
    el('div', { className: 'upgrade-text', text: `Ödenen vergi ${cr.paid ?? 0}/${cr.levies ?? 0} · teslim edilen ferman ${cr.delivered ?? 0}${cr.statueRight ? " · Kraliyet Beratı: Aslanlı Heykel dikilebilir" : ''}` }),
  ]);

  const bellBtn = btn(CIVIC_TEXT.hall.bellBtn, bellSt.ok ? `Uyanık herkes ${RALLY.minutes} dakikalığına meydanda toplanır` : bellSt.reason, () => emit('ui:rallyBell'));
  bellBtn.classList.add('upgrade-button');
  bellBtn.disabled = !bellSt.ok;
  const bellCard = el('div', { className: 'decree luxury-card civic-hall-bell' }, [
    el('div', { className: 'decree-head' }, [el('img', { src: getAnyIconURL('bell'), alt: '' }), CIVIC_TEXT.hall.bellLabel, el('span', { className: 'decree-state', text: isRallyActive(state) ? CIVIC_TEXT.hall.bellActive : '3 saatte bir' })]),
    el('div', { className: 'upgrade-row' }, [
      el('span', { className: 'upgrade-text', text: bellSt.ok ? 'Sakinleri meydanda topla' : bellSt.reason }),
      bellBtn,
    ]),
  ]);

  const hallBtn = btn(hall ? CIVIC_TEXT.buttons.openHall : CIVIC_TEXT.buttons.openFountain, CIVIC_TEXT.buttons.openHallTip, () => openHall?.());
  hallBtn.classList.add('civic-hall-btn');

  const crownSection = el('div', { className: 'civic-section' }, [
    el('div', { className: 'civic-section-title', text: CIVIC_TEXT.hall.crownTitle }),
    crownCard,
    ...(decreeCard ? [decreeCard] : []),
    bellCard,
    el('div', { className: 'civic-actions' }, [hallBtn]),
  ]);

  const townHallBody = [];
  if (hall) {
    townHallBody.push(
      el('div', { className: 'civic-hall-grid' }, [
        el('div', { className: 'civic-hall-col' }, [
          el('div', { className: 'civic-sub-title', text: CIVIC_TEXT.hall.decreesTitle }),
          buildDoctrineSummary(state),
          ...buildCivicDecreeCards(state, { emit }),
        ]),
        el('div', { className: 'civic-hall-col' }, [
          el('div', { className: 'civic-sub-title', text: CIVIC_TEXT.hall.luxuryTitle }),
          relicShelf(state),
          ...goldDecreeCards(state, { emit }),
          el('div', { className: 'civic-sub-title', text: CIVIC_TEXT.hall.expeditionTitle }),
          ...buildExpeditionNodes(state, { source: 'townHall', emit }),
        ]),
      ])
    );
  } else if (site) {
    townHallBody.push(el('div', { className: 'civic-row civic-row-note', text: CIVIC_TEXT.hall.buildingNote(Math.floor(site.buildRatio * 100)) }));
  } else if (hallBuildSt?.canBuild) {
    const buildBtn = btn(CIVIC_TEXT.hall.buildBtn, CIVIC_TEXT.hall.buildTip, () => openBuildTownHall?.());
    buildBtn.classList.add('goods-build');
    buildBtn.dataset.build = 'townHall';
    townHallBody.push(
      el('div', { className: 'civic-row has-actions civic-hall-build-row' }, [
        el('span', { className: 'civic-row-note', text: CIVIC_TEXT.hall.readyNote(formatCost(BUILDINGS.townHall.cost)) }),
        buildBtn,
      ])
    );
  } else {
    townHallBody.push(el('div', { className: 'civic-row civic-row-note', text: CIVIC_TEXT.hall.lockedNote('Kasaba') }));
  }

  const townHallSection = el('div', { className: 'civic-section civic-section-wide' }, [
    el('div', { className: 'civic-section-title', text: CIVIC_TEXT.hall.townHallTitle }),
    ...townHallBody,
  ]);

  return { key, nodes: [taxSection, crownSection, townHallSection] };
}
