const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname,'../youtube-ask-tldr.user.js'),'utf8');
const end = source.indexOf('  for (const [level,preset] of Object.entries(LEVELS)) GM_registerMenuCommand');
assert.ok(end > 0);
const sample = 'https://www.youtube.com/watch?v=ucMzapyA6VQ';
function fixture(plan = [], liteOnly = false) {
  const seen = [], saved = new Map();
  const ctx = {URL, Date, Intl, TextEncoder, setTimeout, clearTimeout, window:{scrollY:0,addEventListener(){}},document:{addEventListener(){}},navigator:{language:'en'},
    GM_getValue:(k,d)=>k.endsWith('recap-model-mode-v1')&&liteOnly?'lite':saved.get(k)??d,
    GM_xmlhttpRequest(config) {
      const payload = JSON.parse(config.data);
      seen.push(payload);
      const status = plan.shift() ?? 200;
      queueMicrotask(()=>config.onload({status,finalUrl:config.url,
        responseText:JSON.stringify({status:'completed',output_text:JSON.stringify({
          grounded:true,summary:'The speaker compares the new model with earlier models and explains why the timing matters.'
        })})}));
      return {abort(){}};
    }
  };
  vm.runInNewContext(source.slice(0,end)+'\nthis.api={askVideoWithFallback,askGemini,HELIUM_MODEL,cachedVideoRecap,videoRecapStorageKey};})();',ctx);
  return {seen,saved,api:ctx.api};
}
(async()=>{
  let f=fixture();
  let req=(x,aut=false)=>x.api.askVideoWithFallback('fake',sample,'en',()=>true,aut,Date.now()+15000,'short');
  const result=await req(f);
  assert.equal(result.provider,'flash-lite');
  assert.equal(f.seen[0].model,'gemini-3.5-flash-lite');
  assert.equal(f.seen[0].store,false);
  assert.equal(f.seen[0].input[1].uri,sample);
  assert.equal(f.seen[0].response_format.mime_type,'application/json');
  await f.api.askGemini('fake','Summarize these public comments.',3,f.api.HELIUM_MODEL);
  assert.equal(f.seen[1].model,'gemini-helium');
  assert.equal(f.seen[1].input[0].type,'text');
  f=fixture(); await req(f,true);
  assert.deepEqual(f.seen.map(x=>x.model),['gemini-3.5-flash-lite']);
  f=fixture([503]); await req(f);
  assert.deepEqual(f.seen.map(x=>x.model),['gemini-3.5-flash-lite','gemini-helium']);
  f=fixture([503]); await req(f,true);
  assert.deepEqual(f.seen.map(x=>x.model),['gemini-3.5-flash-lite','gemini-helium']);
  f=fixture([503,503]); await req(f);
  assert.deepEqual(f.seen.map(x=>x.model),['gemini-3.5-flash-lite','gemini-helium','gemini-3.8-flash']);
  f=fixture([],true); await req(f);
  assert.deepEqual(f.seen.map(x=>x.model),['gemini-3.5-flash-lite']);
  const k=f.api.videoRecapStorageKey('ucMzapyA6VQ','en','short');
  f.saved.set(k,{id:'ucMzapyA6VQ',language:'en',provider:'hydrogen',text:'The speaker explained how to make the original test run more consistently.',at:Date.now()});
  assert.equal(f.api.cachedVideoRecap('ucMzapyA6VQ','en','short').provider,'hydrogen');
  console.log('Helium request, routing, fallback and retained Hydrogen cache checks passed (simulated API).');
})().catch(e=>{console.error(e);process.exitCode=1;});
