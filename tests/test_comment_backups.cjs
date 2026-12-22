'use strict';
const assert=require('node:assert/strict');
const vm=require('node:vm');
const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../youtube-ask-tldr.user.js'),'utf8');
const setup=source.slice(0,source.indexOf('  function canAuto('))+
  '\n globalThis.test={request,cache,validatePhoneSummary,recapPrompt,heliumStarts}; function liveView(){return true;} })();';
const page='https://www.youtube.com/results?search_query=repair';
const prefix='youtube-ask-tldr:';
const comments=['I solved the noise by changing the rubber gasket, not by tightening the screws.','A replacement gasket stopped the rattling for me too.'];
const result='Two viewers said the replacement gasket stopped the noise without tightening the screws.';
const good=[200,{status:'completed',output_text:JSON.stringify({grounded:true,summary:result})}];
const daily=[429,{error:{message:'Requests per day exhausted'}}];
const models=['gemini-helium','gemini-3.5-flash-lite','gemini-4-hydrogen','gemini-3.8-flash','gemini-3.1-flash-lite','gemma-4-31b-it','gemma-4-26b-a4b-it'];
function make(plan){
 const g=new Map([[prefix+'gemini-key','test'],[prefix+'auto-comments-v1',true]]);
 const calls=[];
 const box={URL,Date,Intl,TextEncoder,setTimeout,clearTimeout,window:{},document:{},location:new URL(page),
   GM_getValue:(k,d)=>g.get(k)??d,GM_setValue:(k,v)=>g.set(k,v),GM_deleteValue:k=>g.delete(k),
   GM_xmlhttpRequest:opts=>{
     const payload=JSON.parse(opts.data);
     calls.push({url:opts.url,payload,timeout:opts.timeout});
     const [status,body]=plan.shift()||[500,{}];
     queueMicrotask(()=>opts.onload({status,responseText:JSON.stringify(body),finalUrl:opts.url}));
     return {abort(){}};
   }};
 vm.runInNewContext(setup,box);
 const request=(deeper=false)=>box.test.request({id:'fixture0001',box:{isConnected:true}},'test',page,{comments},deeper);
 return {g,calls,request,api:box.test};
}
// An explicit retry takes the next free slot, even with a full background queue.
{
 const schedule=source.slice(source.indexOf('  function scheduleRecovery()'),source.indexOf('  async function run(view,'));
 const ids=['auto','manual','later'];
 const jobs=ids.map((id,i)=>[id,{id,page,title:id,manual:i>0,readyAt:0,expires:Date.now()+10000}]);
 const dispatched=[];
 const context={canAuto:()=>true,deepWaiting:new Set(),pending:new Map(jobs),inFlight:new Set(),
   MAX_VIDEOS:3,pendingTimer:null,clearTimeout(){},location:{href:page},trimWindow(){},serviceRetries:[],
   starts:[],TOTAL_PER_WINDOW:10,cache:()=>null,listeners:new Map(ids.map(id=>[id,{views:[{id,title:id}]}])),
   isRecapList:()=>true,isLoaded:()=>true,liveView:()=>true,getKey:()=>'',setTimeout(){},
   run:view=>dispatched.push(view.id)};
 vm.runInNewContext(schedule+'\nscheduleRecovery();',context);
 assert.deepEqual(dispatched,['manual']);
}
(async()=>{
 for(let i=0;i<4;i++){
   const f=make([...Array(i).fill(daily),good]);
   const recap=await f.request(i%2===1);
   assert.equal(recap.provider,['helium','flash-lite','hydrogen','flash-38'][i]);
   assert.deepEqual(f.calls.map(c=>c.payload.model),models.slice(0,i+1));
   if(i===3) assert.ok(f.calls.at(-1).timeout>f.calls[0].timeout);
   assert.ok(f.calls.every(c=>c.url==='https://generativelanguage.googleapis.com/v1beta/interactions' &&
     c.payload.input[0].text===f.calls[0].payload.input[0].text && c.payload.store===false));
 }
 for(const index of [4,5,6]){
   const f=make([...Array(index).fill(daily),[200,{candidates:[{finishReason:'STOP',content:{parts:[{thought:true,text:'ignore'},{text:good[1].output_text}]}}]}]]);
   f.g.set('dot-local-comment-model-key-v1','a'.repeat(48));
   assert.equal((await f.request()).provider,models[index]);
   assert.equal(f.calls.at(-1).url,'https://generativelanguage.googleapis.com/v1beta/models/'+models[index]+':generateContent');
   assert.equal(f.calls.at(-1).payload.generationConfig.thinkingConfig.thinkingLevel,"minimal");
   assert.ok(f.calls.at(-1).payload.contents[0].parts[0].text.includes(comments[0]));
 }
 const remote=make([...models.map(()=>daily),[200,{choices:[{finish_reason:'stop',message:{content:good[1].output_text}}]}]]);
 remote.g.set(prefix+'qwen-free-key-v1','sk-or-'+'a'.repeat(48));
 remote.g.set('dot-local-comment-model-key-v1','a'.repeat(48));
 assert.equal((await remote.request()).provider,'qwen');
 assert.equal(remote.calls.length,8);
 const limited=make(models.map(()=>daily));
 await assert.rejects(limited.request(),e=>e.kind==='provider-wait'&&e.comments===comments);
 await assert.rejects(limited.request(),e=>e.kind==='provider-wait');
 assert.equal(limited.calls.length,7);
 const restricted=make([daily,good]);
 restricted.g.set(prefix+'recap-model-mode-v1','lite');
 await assert.rejects(restricted.request(),e=>e.kind==='provider-wait');
 assert.deepEqual(restricted.calls.map(c=>c.payload.model),[models[1]]);
 for(const status of [401,402,403]){
   const bad=make([[status,{}],good]);
   await assert.rejects(bad.request(),e=>e.status===status);
   assert.equal(bad.calls.length,1);
 }
 const {api,g}=limited;
 g.set(prefix+'comments-v5:short:fixture0001',{id:'fixture0001',provider:'qwen-phone',text:comments[0],count:2,at:Date.now()});
 assert.equal(api.cache('fixture0001'),null);
 const validate=(summary,ids)=>api.validatePhoneSummary(JSON.stringify({summary,ids}),comments);
 assert.equal(validate(result,[1,2]),result);
 assert.equal(validate(comments[0],[1]),'');
 assert.equal(validate(result,[5]),'');
 assert.equal(validate(result+' It cost $71.',[1]),'');
 assert.equal(api.validatePhoneSummary('{"picks":[1]}',comments),'');
 const phone=make([...models.map(()=>daily),[200,{choices:[{finish_reason:'stop',message:{content:JSON.stringify({summary:result,ids:[1,2]})}}]}]]);
 phone.g.set('dot-local-comment-model-key-v1','a'.repeat(48));
 const local=await phone.request();
 assert.equal(local.provider,'qwen-local-summary');
 assert.equal(local.text,result);
 assert.match(phone.calls.at(-1).url,/^http:\/\/127\.0\.0\.1:/);
 const topical=(summary,rows,title)=>api.validatePhoneSummary(JSON.stringify({summary,ids:[1]}),rows,title);
 assert.equal(topical('The viewer expresses skepticism about trusting AI and its bubbles.', ['I have skepticism about trusting AI and those bubbles.'],'How to repair a flat bicycle tire'),'');
 assert.equal(topical('The video demonstrates using ham for a tire change as a humorous tool.', ['Are you using ham for the tire change?'],'How to fix a flat bike tyre'),'');
 assert.equal(topical(result,comments,'Replacing the rubber gasket'),result);
 assert.equal(validate(result,[1,1]),'');
 const offline=make([...models.map(()=>daily),...Array(2).fill([200,{choices:[{finish_reason:'stop',message:{content:JSON.stringify({summary:result,ids:[1]})}}]}])]);
 await assert.rejects(offline.request(),e=>e.kind==='provider-wait');
 offline.g.set('dot-local-comment-model-key-v1','c'.repeat(48));
 const pair=await Promise.all([offline.request(),offline.request(true)]);
 assert.ok(pair.every(r=>r.provider==='qwen-local-summary' && r.topicChecked));
 assert.equal(offline.calls.length,9);
 console.log('PASS: queued phone summaries, irrelevant reactions and source IDs');
 console.log('PASS: daily limits, reserve order, batch reuse, Lite-only, key rejection, paired local synthesis and stale quotes');
})().catch(e=>{console.error(e);process.exitCode=1});
