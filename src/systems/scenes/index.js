// (54.0) Perde türleri: act.stage (data/festivalScenes.js) -> perdenin işi. Hepsi isteğe bağlı işlevlerdir; sistem (FestivalSceneSystem) perdeyi
// seçer, yerleri ve ortak rolleri kurar, sonra buraya sorar. Yerler ve sayaçlar `stage` nesnesindedir (kaydedilmez), sonuçlar `run`da.
//   setUp(sys, run, stage, { ready, main, coming, here })  perde başlarken: rolü 'main' olanlara yer verir (sys.parts)
//   turn(sys, run, stage, tick)                            her adımda bir kez
//   late(sys, c, stage) -> yer ya da null                  sonradan gelen 'main'; crowd: yer yoksa rolü (işlev ya da ad; yoksa 'edge')
//   play(sys, c, part, stage, run, tick) -> bool           kişinin işi; false: ortak roller (duran, koşturan) oynar
//   leave(sys, part) · wait(sys, part) -> karo · draw(sys, stage, run, queue, sprites) · reserve: yoldakinin yeri baştan ayrılır
import { gather } from './gather.js';
import { flowerRace } from './flowerRace.js';
import { ring } from './ring.js';
import { gifts, finale } from './gifts.js';
import { pairs } from './pairs.js';

export const STAGES = { gather, race: flowerRace, ring, gifts, finale, pairs };
