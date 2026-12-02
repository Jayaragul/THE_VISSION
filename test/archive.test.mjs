import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { collectHistory, renderHistory } from '../tools/lib/archive.mjs';
import { wireBlock } from '../tools/lib/wire.mjs';
import { readJSON } from '../tools/lib/util.mjs';

test('archive combines streams by date and preserves old and stream-only records', () => {
  const editions=[{edition:{date:'2001-01-01',title:'An archived edition'},stories:[{headline:'An old research result'}]}];
  const digests=[{edition:{date:'2026-12-02'},items:[{title:'An AI model release'}]}];
  const wire=[{date:'2026-12-02',items:[{title:'A later feed headline'}]},{date:'2026-12-01',items:[{title:'A Wire-only day'}]}];
  const history=collectHistory(editions,digests,wire);
  assert.deepEqual(history.map(day=>day.date),['2026-12-02','2026-12-01','2001-01-01']);
  assert.deepEqual(history[0].records.map(record=>record.kind),['digest','wire']);
  assert.ok(history[0].headlines.includes('A later feed headline'));
  assert.equal(history[1].records[0].data,'generated/wire/2026-12-01.json');
  assert.equal(history[2].records[0].href,'edition/2001-01-01.html');
});

test('Wire offers an accessible empty state when explicitly requested', () => {
  assert.equal(wireBlock([]),'');
  const empty=wireBlock([],{showEmpty:true});
  assert.ok(empty.includes('id="wire"'));
  assert.ok(empty.includes('No current feed headlines'));
});

test('archive search combines all saved headlines, month and record type and recovers after reset', () => {
  const field=()=>({hidden:true,value:'',textContent:'',listeners:{},addEventListener(type,callback){this.listeners[type]=callback;}});
  const query=field(),month=field(),kind=field(),controls=field(),count=field(),empty=field();
  const rows=[
    {hidden:false,dataset:{date:'2026-12-02',search:'gemini coding model research',kinds:'digest wire'},links:[{dataset:{historyRecord:'digest'}},{dataset:{historyRecord:'wire'}}]},
    {hidden:false,dataset:{date:'2001-01-01',search:'old scientific method',kinds:'edition'},links:[{dataset:{historyRecord:'edition'}}]},
  ];
  for(const row of rows) row.querySelectorAll=()=>row.links;
  const elements={'[data-history-controls]':controls,'[data-history-count]':count,'[data-history-empty]':empty};
  runInNewContext(readFileSync(new URL('../assets/js/app.js',import.meta.url),'utf8'),{
    document:{documentElement:{},querySelector:selector=>elements[selector]||null,querySelectorAll:selector=>selector==='[data-history-day]'?rows:[],getElementById:id=>({'history-query':query,'history-month':month,'history-kind':kind}[id])},
    setInterval(){},setTimeout(callback){callback();},console:{log(){}},
  });
  assert.equal(controls.hidden,false);
  assert.equal(count.textContent,'2 of 2 saved dates');
  query.value='gemini research';query.listeners.input();
  assert.equal(rows[0].hidden,false);
  assert.equal(rows[1].hidden,true);
  kind.value='wire';kind.listeners.change();
  assert.equal(rows[0].links[0].hidden,true);
  assert.equal(rows[0].links[1].hidden,false);
  month.value='2001-01';month.listeners.change();
  assert.equal(empty.hidden,false);
  query.value='';month.value='';kind.value='';controls.listeners.reset();
  assert.ok(rows.every(row=>!row.hidden));
  assert.ok(rows.every(row=>row.links.every(link=>!link.hidden)));
  assert.equal(empty.hidden,true);
});


test('archive month labels and data links are readable without JavaScript', () => {
  const site=readJSON(new URL('../input/site.json',import.meta.url));
  const history=collectHistory([], [{edition:{date:'2026-12-02'},items:[{title:'A saved model release'}]}], []);
  const html=renderHistory({site,latestDate:'2026-12-02'},history);
  assert.match(html, /value="2026-12"[^>]*>Dec 2026<\/option>/);
  assert.ok(html.includes('href="digest/2026-12-02.html"'));
  assert.ok(html.includes('href="generated/digest/2026-12-02.json"'));
  assert.ok(html.includes('id="day-2026-12-02"'));
});


test('technical briefs remain discoverable in the archive after their news window', () => {
  const site=readJSON(new URL('../input/site.json',import.meta.url));
  const briefs=readJSON(new URL('../input/technical-briefings.json',import.meta.url)).briefs;
  const html=renderHistory({site,latestDate:'2030-01-01'},[],[],briefs);
  assert.ok(html.includes('Technical brief archive'));
  assert.ok(html.includes('href="brief/amazon-ergo.html"'));
  assert.ok(html.includes('href="input/technical-briefings.json"'));
});
