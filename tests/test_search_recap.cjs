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
