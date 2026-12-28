// (54.1) Şenlik tezgâhından alınıp yerleştirilmeyi bekleyen süsler: state.stall.bag = { yapı türü: [renk, ...] }. Kurulunca ilk renk çıkar,
// sökülünce geri konur (ConstructionSystem). Ayrı dosyadadır: İnşa ve arayüz, tezgâhın geri kalanını içe aktarmasın.
export const bagCount = (state, building) => state.stall?.bag?.[building]?.length ?? 0;
export const bagTone = (state, building) => state.stall?.bag?.[building]?.[0] ?? 0;

export function takeFromBag(state, building) {
  const list = state.stall?.bag?.[building];
  if (!list?.length) return 0;
  const tone = list.shift();
  if (!list.length) delete state.stall.bag[building];
  return tone;
}

export function putInBag(state, building, tone) {
  state.stall ??= { open: null, bag: {}, wear: null, gifts: [] };
  (state.stall.bag[building] ??= []).push(tone);
}
