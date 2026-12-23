const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '..', 'youtube-ask-tldr.user.js'), 'utf8');
const box = vm.createContext({ URL, document: {querySelector: () => null}, setTimeout, clearTimeout });
const start = source.indexOf('  const MOBILE_VIDEO_CONTINUATION =');
assert.ok(start >= 0);
vm.runInContext("let navigating = false; function noteHomeBatch(){} function node(tag, cls, text){const x=document.createElement(tag,cls);x.textContent=text;return x;}\n" +
  source.slice(start, source.indexOf('  function scan()', start)) + "\nglobalThis.testAPI={syncVideoFeedGate};", box);
const f = box.testAPI;
  function el(tag,cls=''){
    return {tag,className:cls,children:[],handlers:{},isConnected:true,style:{},
      append(...xs){for(const x of xs){x.parentElement=this;this.children.push(x);}},
      replaceChildren(...xs){this.children=[];this.append(...xs);},
      after(x){const p=this.parentElement;x.parentElement=p;p.children.splice(p.children.indexOf(this)+1,0,x);},
      matches(s){return s.split(',').some(part=>{
        const m=/^([\w-]*)?((?:\.[\w-]+)*)$/.exec(part.trim());
        return m && (!m[1] || m[1]===this.tag) && m[2].split('.').filter(Boolean)
          .every(cls=>this.className.split(' ').includes(cls));
      });},
      closest(s){return this.matches(s)?this:this.parentElement?.closest(s)||null;},
      contains(n){return n===this||this.children.some(c=>c.contains(n));},
      addEventListener(type,fn){this.handlers[type]=fn;},setAttribute(k,v){this[k]=v;}};
  }
  // Use the observed mobile feed hierarchy and real button click callback.
  const hold='data-yat-video-held';
  function feedEl(tag,cls=''){
    const x=el(tag,cls), match=x.matches.bind(x), attrs=new Map();
    Object.defineProperty(x,'nextElementSibling',{get(){
      const list=this.parentElement?.children;
      return list?.[list.indexOf(this)+1];
    }});
    x.matches=s=>s.split(',').some(v=>v==='div.rich-grid-renderer-contents' ?
      x.tag==='div'&&x.className==='rich-grid-renderer-contents' : match(v.trim()));
    x.getClientRects=()=>[{}];
    x.hasAttribute=k=>attrs.has(k);
    x.setAttribute=(k,v)=>attrs.set(k,v);
    x.removeAttribute=k=>attrs.delete(k);
    x.before=function(other){
      other.remove();
      other.parentElement=this.parentElement;
      const siblings=this.parentElement.children;
      siblings.splice(siblings.indexOf(this),0,other);
    };
    x.remove=function(){
      const p=this.parentElement;
      if(p){p.children.splice(p.children.indexOf(this),1);this.parentElement=null;}
    };
    return x;
  }
  let videoObserver, scrollReleases=0;
  box.MutationObserver=class {
    constructor(cb){this.trigger=cb;videoObserver=this;}
    observe(target,options){this.target=target;this.options=options;}
    disconnect(){this.disconnected=true;}
  };
  box.document.createElement=feedEl;
  const grid=feedEl('div','rich-grid-renderer-contents');
  const originalCard=feedEl('ytm-rich-item-renderer');
  const makeSentinel=()=>{
    const sentinel=feedEl('ytm-continuation-item-renderer','YtmContinuationItemRendererHost');
    sentinel.append(feedEl('div','spinner'));
    sentinel.querySelector=s=>s===':scope > div.spinner'?sentinel.children.find(c=>c.className==='spinner'):null;
    sentinel.scrollIntoView=()=>{scrollReleases++;};
    return sentinel;
  };
  const nativeOne=makeSentinel();
  grid.append(originalCard,nativeOne);
  box.document.querySelectorAll=selector=>{
    assert.equal(selector,'div.rich-grid-renderer-contents > ytm-continuation-item-renderer.YtmContinuationItemRendererHost');
    return grid.children.filter(c=>c.tag==='ytm-continuation-item-renderer'&&c.className==='YtmContinuationItemRendererHost');
  };
  box.location=new URL('https://m.youtube.com/feed/subscriptions');
  f.syncVideoFeedGate();
  const gate=grid.children.find(c=>c.className==='yat-button yat-load-videos');
  const trustedFeedClick={isTrusted:true,preventDefault(){},stopPropagation(){}};
  assert.equal(gate.textContent,'Load more videos');
  assert.equal(gate.nextElementSibling,nativeOne);
  assert.equal(nativeOne.hasAttribute(hold),true);
  assert.equal(videoObserver.target,grid);
  assert.equal(videoObserver.options.childList,true);
  assert.ok(!videoObserver.options.subtree);
  gate.handlers.click({...trustedFeedClick,isTrusted:false});
  f.syncVideoFeedGate();
  assert.equal(scrollReleases,0,'scroll/mutations or an untrusted click do not release the next page');
  gate.handlers.click(trustedFeedClick);
  gate.handlers.click(trustedFeedClick);
  assert.equal(gate.disabled,true);
  assert.equal(nativeOne.hasAttribute(hold),false);
  assert.equal(scrollReleases,1,'one native reveal before settling, even with a double click');
  const newCard=feedEl('ytm-rich-item-renderer');
  nativeOne.before(newCard);
  videoObserver.trigger();
  assert.equal(originalCard.parentElement,grid);
  assert.equal(newCard.parentElement,grid);
  assert.equal(nativeOne.hasAttribute(hold),true,'even a reused native sentinel is gated after an added batch');
  assert.equal(gate.disabled,false);
  gate.handlers.click(trustedFeedClick);
  const nativeTwo=makeSentinel();
  nativeOne.remove();
  videoObserver.trigger();
  assert.equal(gate.disabled,true,'keep the gate during transient native replacement');
  grid.append(nativeTwo);
  videoObserver.trigger();
  assert.equal(scrollReleases,2);
  assert.equal(nativeTwo.hasAttribute(hold),true,'the next native sentinel is held until another click');
  assert.equal(nativeOne.hasAttribute(hold),false,'detached native sentinel does not keep a hidden marker');
  assert.equal(gate.nextElementSibling,nativeTwo);
  for(const path of ['watch?v=legacyvid01','results?search_query=test','shorts/legacyvid01','feed/library']) {
    box.location=new URL('https://m.youtube.com/'+path);
    f.syncVideoFeedGate();
    assert.equal(nativeTwo.hasAttribute(hold),false);
    assert.equal(gate.parentElement,null);
  }
  box.location=new URL('https://www.youtube.com/feed/subscriptions');
  f.syncVideoFeedGate();
  assert.equal(nativeTwo.hasAttribute(hold),false,'unverified desktop DOM stays unchanged');
  box.location=new URL('https://m.youtube.com/');
  f.syncVideoFeedGate();
  assert.equal(nativeTwo.hasAttribute(hold),true,'mobile Home supports the same verified feed gate');
  for (const path of ['/@LoctaOda', '/@LoctaOda/videos', '/channel/UCexample/videos', '/user/example/videos', '/c/example/videos']) {
    box.location = new URL('https://m.youtube.com' + path);
    f.syncVideoFeedGate();
    assert.equal(nativeTwo.hasAttribute(hold), true, path + ' gates the verified mobile video grid');
    const channelGate = grid.children.find(c => c.className === 'yat-button yat-load-videos');
    channelGate.handlers.click({...trustedFeedClick, isTrusted:false});
    assert.equal(nativeTwo.hasAttribute(hold), true, 'channel scroll does not release the next batch');
  }
  for (const path of ['/@LoctaOda/shorts', '/@LoctaOda/playlists', '/@LoctaOda/search', '/@LoctaOda/streams']) {
    box.location = new URL('https://m.youtube.com' + path);
    f.syncVideoFeedGate();
    assert.equal(nativeTwo.hasAttribute(hold), false, path + ' stays unchanged');
  }
  box.location = new URL('https://m.youtube.com/@LoctaOda/videos');
  f.syncVideoFeedGate();
  nativeTwo.children[0].remove();
  f.syncVideoFeedGate();
  assert.equal(nativeTwo.hasAttribute(hold),false,'unverified continuation shapes are ignored');
  assert.equal(originalCard.parentElement,grid);
  assert.equal(newCard.parentElement,grid);
  box.location=new URL('https://m.youtube.com/feed/subscriptions');
  box.document.createElement=el;
  assert.match(source,/ytm-continuation-item-renderer\[data-yat-video-held\],ytd-continuation-item-renderer\[data-yat-video-held\]\{display:none!important\}/);
  console.log('PASS: native Home/Subscriptions/channel feed is gated one batch per click, without touching loaded cards or other paths.');