// (49.0) İnşa menüsünün "Elde" satırı: seçili (ya da fareyle üstüne gelinen) yapının istediği malların eldeki miktarı
export const BUILD_STOCK = {
  base: ['wood', 'stone'], // yapı seçili değilken ya da bedelsizken gösterilenler
  label: 'Elde:',
  tip: (name, have, need) => (need > 0 ? `${name}: elde ${have}, gereken ${need}` : `${name}: elde ${have}`),
};
