// (53, 54.0'da ayrıldı) Toplanma perdesi: gelenler karşılanır, süsler düzeltilir; çocuklar koşturur (ortak roller, FestivalSceneSystem).
export const gather = {
  crowd(sys, c, stage) {
    const decor = sys.state.seasonFestival?.decor?.length ?? 0;
    const done = [...sys.parts.values()].filter((p) => p.role === 'decorate').length;
    return stage.info.t < 0.6 && !c.isChild && done < Math.min(3, Math.max(1, decor)) ? 'decorate' : 'front';
  },
};
