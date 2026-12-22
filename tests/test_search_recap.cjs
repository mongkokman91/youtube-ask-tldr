const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const src = fs.readFileSync(require('node:path').join(__dirname,'../youtube-ask-tldr.user.js'),'utf8');
const slice = (a,b) => src.slice(src.indexOf('  function '+a+'('),src.indexOf('  function '+b+'('));
const elem = () => ({hidden:false,disabled:false,textContent:'',setAttribute(){}, children:[]});
const routes = ['https://m.youtube.com/results?search_query=Tipping+&sp=EgIIBA%253D%253D','https://m.youtube.com/results?search_query=Tipping','https://www.youtube.com/results?search_query=Tipping&sp=EgIIBA%3D%3D'];
function harness(href, short) {
  const id='Tipping0001', card={id,title:'Tipping',short,box:elem(),body:elem(),label:elem(),button:elem(),note:elem(),deepSection:elem(),deepLabel:elem(),deepBody:elem(),deepButton:elem(),deepDetail:elem(),modelButton:elem(),commentDetail:elem(),commentDetailStatus:elem()};
  const h={URL,Date,location:new URL(href),listeners:new Map([[id,{views:new Set([card])}]]),pending:new Map(),retryable:new Map(),errors:new Map(),inFlight:new Set(),deepWaiting:new Set(),waitingForBudget:false,navigating:false,pause:'',CACHE:'c',DEEP_CACHE:'d',THIN_COMMENTS:'thin',LEVELS:{short:{label:'Short'}},selected:null,recoveryCalls:0,
    liveView:()=>true, firstUncachedView:()=>card, autoEnabled:()=>h.enabled, enabled:true, getKey:()=>h.key,key:'mock', cache:(_,ns)=>ns==='d'?null:h.selected, takeawayText:x=>x, thinRecapText:()=>false, renderRecapBody(e,t){e.textContent=t;}, recapLabel:p=>p,nextCommentLevel:()=> 'short',commentLevelFor:()=> 'short',updateDetailGroup(){},forceFlashLite:()=>false,canScanMore:()=>false,pendingKey:(id,d)=>d?id+'-deep':id,putPending(job){h.pending.set(job.id,job);},scheduleRecovery(){h.recoveryCalls++;}};
  vm.runInNewContext("function error(message,kind){return {message,kind};}"+slice('status','refresh')+slice('queueSearchRecap','askBackup')+slice('commentSourceFailure','__NO_SUCH_FUNCTION__').split('  async function fetchPublicComments(')[0]+'\nthis.ui={status,queueSearchRecap,commentSourceFailure}',h);
  return {id,card,h};
}
for (const route of routes) for (const short of [false,true]) {
  const {id,card,h}=harness(route,short), {status,queueSearchRecap}=h.ui;
  status(id); assert.equal(card.button.textContent,'Recap comments');
  assert.equal(card.box.hidden,false); assert.equal(h.recoveryCalls,0,'painting must not enqueue');
  h.waitingForBudget=true;status(id);assert.match(card.note.textContent,/request limit/);
  assert.equal(queueSearchRecap(card),true);assert.equal(queueSearchRecap(card),false);
  assert.equal(h.pending.get(id).page,route); assert.equal(h.recoveryCalls,1);
  assert.equal(card.button.textContent,'Queued'); assert.equal(card.button.disabled,true);
  h.pending.clear();h.inFlight.add(id); status(id);assert.match(card.note.textContent,/Reading top comments/);
  h.inFlight.clear();h.selected={text:'Actual viewer feedback.'};status(id);
  assert.equal(card.label.textContent,'Comment recap');assert.equal(card.button.hidden,true);
  h.selected=null;h.errors.set(id,'YouTube returned no readable comments.');h.retryable.set(id,{});
  status(id);assert.equal(card.button.textContent,'Retry recap');
  h.retryable.clear();h.errors.set(id,'Comments are off or empty.');status(id);assert.equal(card.button.hidden,true);
  assert.equal(queueSearchRecap(card),false,'do not bypass disabled or failed comments');
}
{
  const {id,card,h}=harness('https://m.youtube.com/feed/history',false);
  h.ui.status(id);assert.equal(card.button.hidden,true);
  assert.equal(h.ui.queueSearchRecap(card),false);assert.equal(h.pending.size,0);
}
{
  const {id,card,h}=harness(routes[0],true);
  h.enabled=false;h.ui.status(id);assert.equal(card.button.textContent,'Enable comment recaps');
  assert.equal(h.ui.queueSearchRecap(card),false);
  h.enabled=true;h.navigating=true;assert.equal(h.ui.queueSearchRecap(card),false);
  h.navigating=false;h.key='';h.ui.status(id);assert.equal(card.button.textContent,'Set key for comment recaps');
  assert.equal(h.ui.queueSearchRecap(card),false);
  const source=h.ui.commentSourceFailure;
  assert.equal(source('comments','body').transient,false);
  assert.equal(source('comments',403).kind,'yt-source-denied');
  assert.equal(source('comments',429).kind,'yt-source-limited');
  assert.match(src,/!rows.size && !first.sawCommentText[\s\S]{0,250}commentSourceFailure\('comments','body'\)/);
}
console.log('PASS: filtered and unfiltered mobile, desktop search, Shorts and video states, one tap, retry, quota, disabled and consent safeguards.');

// Exercise the actual scheduler with a virtual clock and identical 1s jobs.
// No YouTube or model requests are issued.
function mobileQueue(script=src) {
  let now=100000, serial=0;
  const timers=new Map(), dispatch=[], saved=new Set();
  const ctx={window:{innerWidth:390,innerHeight:800},document:{hidden:false},location:new URL('https://m.youtube.com/'),
    Date:{now:()=>now},setTimeout(fn,ms){timers.set(++serial,{fn,at:now+ms});return serial;},clearTimeout:id=>timers.delete(id),
    autoEnabled:()=>true,getKey:()=>'mock',videoManualWaiting:()=>false,foregroundDetailReady:()=>false,
    pause:'',navigating:false,cooldownUntil:0,batchPage:'',resumeWave:false,firstWave:true,scrollPermit:0,
    gestureAt:0,autoTimer:undefined,scanTimer:undefined,MAX_VIDEOS:3,recovery:false,starts:[],seen:new Map(),
    inFlight:new Set(),pending:new Map(),errors:new Map(),retryable:new Map(),deepWaiting:new Set(),rateLimited:new Set(),
    liveView:v=>!v.stale,cache:id=>saved.has(id),refresh(){},scan:()=>ctx.api.scheduleAuto(),
    run(v){
      assert(!ctx.inFlight.has(v.id)&&!saved.has(v.id));
      ctx.inFlight.add(v.id);
      ctx.starts.push(now);
      dispatch.push({id:v.id,ms:now-100000});
      assert(ctx.inFlight.size<=3 && ctx.starts.length<=8);
      ctx.setTimeout(()=>{ctx.inFlight.delete(v.id);saved.add(v.id);ctx.api.scheduleAuto();},1000);
    }};
  vm.runInNewContext(script.slice(script.indexOf('  const WINDOW_MS'),script.indexOf('  const KEY ='))+
    script.slice(script.indexOf('  function canAuto('),script.indexOf('  function noteGesture('))+
    script.slice(script.indexOf('  function scheduleScan('),script.indexOf('  for (const [level,preset] of Object.entries(LEVELS)) GM_registerMenuCommand'))+
    '\nthis.api={scheduleScan,scheduleAuto,load:()=>{if(typeof noteHomeBatch==="function")noteHomeBatch()}};',ctx);
  const advance=ms=>{
    const end=now+ms;
    for(let n=0;n<2000;n++){
      const next=[...timers.entries()].sort((a,b)=>a[1].at-b[1].at)[0];
      if(!next || next[1].at>end){now=end;return;}
      timers.delete(next[0]);now=next[1].at;next[1].fn();
    }
    throw Error('Timer spin');
  };
  function add(id,top,props={}){
    const card={isConnected:true,closest:()=>null,getClientRects:()=>[{}],
      getBoundingClientRect:()=>({top,bottom:top+355,left:0,right:390})};
    ctx.seen.set(card,{card,id,...props});
    return card;
  }
  return {ctx,dispatch,advance,add,saved,...ctx.api};
}
function appendedFeed(script=src){
  const q=mobileQueue(script);
  for(let i=0;i<16;i++)q.add('old'+i,i*400);
  q.scheduleScan();q.advance(5000);
  for(const {card} of q.ctx.seen.values())card.getBoundingClientRect=()=>({top:-950,bottom:-595,left:0,right:390});
  q.load();
  q.add('new0',10);
  q.add('new1',830);
  q.add('new0',470);
  q.add('stale',180,{stale:true});
  q.add('removed',80).isConnected=false;
  q.add('waiting',60);q.ctx.pending.set('waiting',{});
  q.add('saved',55);q.saved.add('saved');
  q.scheduleScan();q.advance(190000);
  return q.dispatch;
}
{
  const jobs=appendedFeed();
  assert.deepEqual(jobs.slice(6,8).map(x=>x.id),['new0','new1']);
  assert(jobs[6].ms-5000<=150,'new cards stalled behind old cards');
  assert.equal(jobs.length,18);
  assert.equal(new Set(jobs.map(x=>x.id)).size,jobs.length);
  assert(jobs[8].ms>=jobs[0].ms+61000,'budget bypassed');
  const idle=mobileQueue();
  for(let i=0;i<10;i++)idle.add('item'+i,i*400);
  idle.scheduleScan();idle.advance(5000);assert.equal(idle.dispatch.length,6);
  idle.advance(27000);assert.equal(idle.dispatch.length,8);
  idle.advance(33000);assert.equal(idle.dispatch.length,10);
  const capped=mobileQueue();
  for(let i=0;i<16;i++)capped.add('queued'+i,i*400);
  capped.scheduleScan();capped.advance(35000);
  capped.load();capped.add('next',5);capped.scheduleScan();
  capped.advance(25000);assert.equal(capped.dispatch.length,8);
  capped.advance(2000);assert.equal(capped.dispatch[8].id,'next');
  const other=mobileQueue();
  other.ctx.location=new URL('https://m.youtube.com/results?search_query=repair');
  other.add('earlier',1100);other.add('visible',0);
  other.scheduleScan();other.advance(500);
  assert.equal(other.dispatch[0].id,'earlier');
  const paused=mobileQueue();
  paused.add('one',10);paused.scheduleScan();paused.ctx.document.hidden=true;
  paused.advance(1000);assert.equal(paused.dispatch.length,0);
  paused.ctx.document.hidden=false;paused.ctx.autoEnabled=()=>false;paused.scheduleAuto();
  paused.advance(1000);assert.equal(paused.dispatch.length,0);
  const busy=mobileQueue();
  for(let i=0;i<12;i++)busy.add('old'+i,i*400);
  busy.scheduleAuto();busy.advance(300);
  busy.add('during',10);busy.scheduleScan();busy.advance(1000);
  assert.equal(busy.dispatch[3].id,'during');
  console.log('PASS: mobile Home second batch, visible priority with busy slots, duplicate/stale cards, idle fill, request and consent limits');
}
