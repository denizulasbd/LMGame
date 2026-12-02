// Prints goodsUses(key).projects for every food good (ECO lead: feast line on pastirma/cheese). Run: node audit/eco-goods-uses.mjs
import { goodsUses } from '../src/systems/Goods.js';
import { foodKeys } from '../src/systems/Diet.js';
for (const k of foodKeys()) console.log(k.padEnd(11), JSON.stringify(goodsUses(k).projects.map((p) => p.text)));
