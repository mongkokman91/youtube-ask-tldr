const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const full = fs.readFileSync(process.argv[2] || path.join(__dirname,'../youtube-ask-tldr.user.js'),'utf8');
const fixture = full.slice(0,full.indexOf('  // Declare both background')) + `
  liveView = () => true; status = () => {}; refresh = () => {};
  isLoaded = () => true; nearViewport = () => true;
  globalThis.test = { run, seen, inFlight, pending, listeners, scheduleAuto, scheduleRecovery, fitMobileShort, usefulLead, cache,
    get pause() { return pause; }, set firstWave(x) { firstWave=x; } };
})();`;
function harness(responses) {
  const reqs=[], payloads=[], timers=new Map(), data=new Map(), events={};
  let clock=100000, sequence=0;
  class FakeDate extends Date { static now() { return clock; } }
  const sandbox={Date:FakeDate, Math, URL, navigator:{language:'en'}, location:{href:'https://m.youtube.com/'},
    window:{scrollY:0,innerHeight:480,addEventListener:(n,fn)=>events[n]=fn},
    document:{hidden:false}, Element:class {},
    GM_getValue:(key,fallback) => data.get(key) ?? (key.endsWith('page-autofill') ? true : key.endsWith('gemini-key') ? 'fixture-key' : fallback),
    GM_setValue:(k,v)=>data.set(k,v), GM_registerMenuCommand:()=>{},
    clearTimeout:id=>timers.delete(id), setTimeout:(fn,ms)=>{timers.set(++sequence,{fn,due:clock+ms});return sequence;},
    GM_xmlhttpRequest(r) {payloads.push(JSON.parse(r.data));reqs.push(payloads.at(-1).input[0].uri);const result=responses.shift() ?? 200;
      if(result==='abort') r.onabort(); else if(result==='network') r.onerror(); else if(result!=='hang') r.onload({
        status:result,finalUrl:r.url,responseText:JSON.stringify({status:'completed',steps:[{type:'model_output',content:[{type:'text',text:'{"grounded":true,"summary":"A grounded preview."}'}]}]})
      }); return {abort(){}}; }};
  vm.runInNewContext(fixture,sandbox);
  const settle=async()=>{for(let i=0;i<8;i++) await Promise.resolve();};
  const tick=async(ms)=>{const end=clock+ms;for(;;){const next=[...timers.entries()].filter(([,t])=>t.due<=end).sort((a,b)=>a[1].due-b[1].due)[0];if(!next)break;const [id,t]=next;timers.delete(id);clock=t.due;t.fn();await settle();}clock=end;};
  const register=(id)=>{const card={getBoundingClientRect:()=>({top:20,bottom:100}),querySelectorAll:()=>[]};
    const view={id,short:false,title:'Test video',card};sandbox.test.seen.set(card,view);sandbox.test.listeners.set(id,{views:new Set([view])});return view;};
  return { ...sandbox, reqs, payloads, data, events, tick, register };
}
(async()=>{
  for(const err of ['abort','network',502,503]){
    const h=harness([err,200,200]);const a=h.register('video000001'),b=h.register('video000002');
    h.test.firstWave=false;
    await Promise.all([h.test.run(a,'fixture-key',90),h.test.run(b,'fixture-key',90)]);
    assert.equal(h.test.pause,'');
    assert.equal(h.test.pending.size,1);
    assert.equal(h.data.get('youtube-ask-tldr:grounded-v1:'+b.id)?.text,'A grounded preview.');
    await h.tick(12100);
    assert.equal(h.reqs.length,3);
    assert.equal(h.data.get('youtube-ask-tldr:grounded-v1:'+a.id)?.text,'A grounded preview.');
  }
  for (const [duration,mode] of [[1893,'audio'],[1675,'audio'],[480,'opening'],[2110,'opening']]) {
    const h=harness([503,200]);h.test.firstWave=false;const a=h.register('sNlBmHttva0');
    await h.test.run(a,'fixture-key',duration);await h.tick(12100);
    assert.equal(h.payloads.length,2);
    assert.equal(h.payloads[0].input[0].processing,'agentic');
    const fallback=h.payloads[1].input[0].processing;
    if(mode==='audio'){
      assert.deepEqual(fallback,{type:'static',content_layers:['audio']});
      assert.match(h.payloads[1].input[1].text,/full supplied audio/);
    } else assert.equal(fallback.end_offset,'120s');
    assert.equal(h.data.get('youtube-ask-tldr:grounded-v1:'+a.id)?.source,mode);
  }
  const stubborn=harness([503,503,200]);stubborn.test.firstWave=false;
  await stubborn.test.run(stubborn.register('el6Bvdjkyj0'),'fixture-key',1675);
  await stubborn.tick(75000);assert.equal(stubborn.payloads.length,2);
  const stalin=harness([]);
  const vague="Stalin's deep hostility toward Poland stemmed from historical failures, geopolitics, and political tensions.";
  const concrete="The short links Stalin's hostility to the Red Army's 1920 defeat at Warsaw and Soviet ambitions in Eastern Europe.";
  stalin.data.set('youtube-ask-tldr:grounded-v1:csp54UsMBJM',{id:'csp54UsMBJM',text:vague});
  assert.equal(stalin.test.cache('csp54UsMBJM'),null);
  assert.equal(stalin.test.usefulLead(concrete),true);
  assert.equal(stalin.test.usefulLead('The video explores various topics and gives valuable insights.'),false);
  const layout=harness([]);
  const labeled=[];
  const element=(name,parentElement)=>({parentElement,setAttribute:(key)=>labeled.push([name,key])});
  const unrelated=element('feed',null), rail=element('outer-section',unrelated), wrapper=element('rich-item',rail), shelf=element('shelf',wrapper);
  const row=element('row',shelf), card=element('card',row), metadata=element('metadata',card);
  card.closest=selector=>selector==='ytm-rich-section-renderer' ? rail : shelf;shelf.closest=()=>wrapper;
  layout.test.fitMobileShort(card,metadata);
  assert.deepEqual(labeled.map(([name])=>name),['metadata','card','row','shelf','rich-item','outer-section']);
  const limited=harness([403]); const failed=limited.register('video000001');limited.test.firstWave=false;
  await limited.test.run(failed,'fixture-key',90);
  assert.match(limited.test.pause,/denied access/);
  const h=harness([]); h.test.firstWave=false;
  for(let i=0;i<10;i++)h.test.inFlight.add('busy-'+i);
  h.register('video000003');
  h.events.wheel({isTrusted:true});h.window.scrollY=80;h.events.scroll({target:null});
  await h.tick(8000); assert.equal(h.reqs.length,0);
  h.test.inFlight.clear();
  h.test.scheduleAuto();
  await h.tick(500); assert.equal(h.reqs.length,1, 'a real scroll while full remains eligible after the slot frees');
  console.log('PASS: bounded abort, network, 502 and 503 recovery, long-video audio fallback, true access pause, and scroll while all ten slots are occupied');
})().catch(e=>{console.error(e);process.exitCode=1;});
