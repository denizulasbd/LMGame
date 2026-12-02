import { BUILDINGS } from '../../../src/data/buildings.js';
const rows=[];
for (const [k,d] of Object.entries(BUILDINGS)) {
  const keys = Object.keys(d).filter(x=>!['name','icon','description','sprite','art','hint','tint','colors'].includes(x));
  rows.push(k+': '+JSON.stringify(Object.fromEntries(keys.map(x=>[x,d[x]]))).slice(0,700));
}
console.log(rows.join('\n'));
