// (58.0) Şenlik oyunları. Yeni bir oyun: data/minigames/<ad>.js + ui/minigames/<ad>.js, buraya bir satır, data/minigame.js'e aile adı.
import { flower } from './flower.js';
import { tug } from './tug.js';
import { pumpkin } from './pumpkin.js';
import { snowball } from './snowball.js';

export const GAMES = { [flower.key]: flower, [tug.key]: tug, [pumpkin.key]: pumpkin, [snowball.key]: snowball };
