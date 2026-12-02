import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import worker from '../worker/index.js';
function database() {
 const sql=new DatabaseSync(':memory:');
 sql.exec('CREATE TABLE presence(id TEXT PRIMARY KEY,seen INTEGER NOT NULL); CREATE INDEX presence_seen_idx ON presence(seen);');
 const DB={prepare(query){return {bind(...values){return {async first(){return sql.prepare(query).get(...values);},execute(){const s=sql.prepare(query);return {results:s.columns().length?s.all(...values): (s.run(...values),[])};}};}};}, async batch(statements){sql.exec('BEGIN');try{const result=statements.map(s=>s.execute());sql.exec('COMMIT');return result;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 return {sql,DB};
}
const origin='https://jayaragul.github.io';
const id='1'.repeat(32);
const request=(body,extra={})=>new Request('https://counter.example/count',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...extra},body:JSON.stringify(body)});
test('real SQL counts unique sessions, expires inactive sessions and never stores IP or page paths',async()=>{
 const {sql,DB}=database();
 sql.prepare('INSERT INTO presence VALUES(?,?)').run('old',Date.now()-91000);
 const first=await worker.fetch(request({id}),{DB});
 assert.equal((await first.json()).active,1);
 assert.equal((await (await worker.fetch(request({id}),{DB})).json()).active,1);
 assert.equal((await (await worker.fetch(request({id:'2'.repeat(32)}),{DB})).json()).active,2);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM presence WHERE id=?').get('old').n,0);
 assert.deepEqual(sql.prepare('PRAGMA table_info(presence)').all().map(c=>c.name),['id','seen']);
 const read=await worker.fetch(new Request('https://counter.example/count'),{DB});
 assert.equal((await read.json()).windowSeconds,90);
 assert.equal(read.headers.get('cache-control'),'no-store');
 sql.close();
});
test('invalid origins, payloads and oversized bodies cannot add sessions',async()=>{
 const {sql,DB}=database();
 assert.equal((await worker.fetch(request({id},{Origin:'https://evil.example'}),{DB})).status,403);
 assert.equal((await worker.fetch(request({id:'fake'}),{DB})).status,400);
 assert.equal((await worker.fetch(request({id,extra:'x'.repeat(500)}),{DB})).status,413);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM presence').get().n,0);
 sql.close();
});
test('failed storage returns unavailable rather than a fabricated count',async()=>{
 const response=await worker.fetch(new Request('https://counter.example/count'),{});
 assert.equal(response.status,503);
 assert.equal((await response.json()).active,undefined);
});
