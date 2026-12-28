// (51) Deposu dolan iş yeri dinlenir: ürettiği bütün malların deposu dolunca kimse çalışmaya gelmez (fırının kuralı). Hesap systems/StoreRest.js'te.
export const STORE_REST = {
  resumeBelow: 0.9, // mallardan biri depo sınırının bu kadarının altına inince iş yeniden başlar (işçiler gidip gelmesin)
  // Dinlenen iş yerinin panelde yazan adı; listede olmayan yapılar etkilenmez
  types: { lumberHut: 'oduncular dinleniyor', quarry: 'ocak dinleniyor', ironMine: 'maden dinleniyor', sheepFarm: 'çoban dinleniyor' },
  text: (names, who) => `${names.join(', ').replace(/, ([^,]*)$/, ' ve $1')} deposu dolu, ${who}.`,
};
