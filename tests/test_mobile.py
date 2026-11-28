from pathlib import Path
from playwright.sync_api import sync_playwright
import json, os
SCRIPT=(Path(__file__).resolve().parents[1] / "youtube-ask-tldr.user.js").read_text()
PREFIX='youtube-ask-tldr:'
mobile='https://m.youtube.com'
desktop='https://www.youtube.com'
ids=[f'video{i:06}' for i in range(1,10)]
card=lambda id:f'<ytm-rich-item-renderer><yt-lockup-view-model><a href="/watch?v={id}"><div class="yt-lockup-metadata-view-model__text-container"><h3>Video sample number {id}</h3></div></a></yt-lockup-view-model></ytm-rich-item-renderer>'
search=lambda id:f'<ytm-video-with-context-renderer><a href="https://www.youtube.com/watch?v={id}">thumb</a><div class="media-item-info"><h3 class="media-item-headline">Mobile search</h3></div></ytm-video-with-context-renderer>'
oldcard=lambda id:f'<ytd-rich-item-renderer><yt-lockup-view-model><a href="/watch?v={id}">thumb</a><div class="ytLockupMetadataViewModelTextContainer"><h3><a id="video-title-link" href="/watch?v={id}">Desktop</a></h3></div></yt-lockup-view-model></ytd-rich-item-renderer>'
style='<style>ytm-rich-item-renderer,ytm-video-with-context-renderer,ytd-rich-item-renderer,yt-lockup-view-model {display:block;padding:8px}</style>'
body=style+card(ids[0])+search(ids[1])+search(ids[1])+''.join(card(i) for i in ids[2:])+ '<ytm-rich-item-renderer><a href="https://evil.example/watch?v=Ignored1234">ad</a></ytm-rich-item-renderer><ytm-rich-item-renderer><a href="/shorts/">short</a></ytm-rich-item-renderer><ytm-rich-item-renderer><a href="/watch?v=Ignored1234" data-style="LIVE">live</a></ytm-rich-item-renderer>'
mock="""
window.requests=[]; window.menus={}; window.scrolled=false; window.scrollTo=window.scrollBy=()=>{window.scrolled=true};
const read=k=>JSON.parse(localStorage.getItem(k) || 'null');
window.GM_getValue=(k,f)=>read(k) ?? f;
window.GM_setValue=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
window.GM_deleteValue=k=>localStorage.removeItem(k);
window.GM_addValueChangeListener=()=>1; window.GM_removeValueChangeListener=()=>{};
window.GM_registerMenuCommand=(n,f)=>menus[n]=f;
window.confirm=()=>window.consent ?? true; window.prompt=()=>'fixture-key';
const realTimeout=window.setTimeout.bind(window);
const epoch=Date.now.bind(Date); let offset=0;
Date.now=()=>epoch()+offset;
window.setTimeout=(fn,ms,...args)=>['budgetWake','fallbackWake'].includes(fn.name) ? realTimeout(()=>{offset+=ms;fn(...args)},450) : realTimeout(fn, ms>=8000 && ms<12000 ? 350 : ms===61000 ? 450 : ms>=14000 && ms<=120000 && !window.keepWatchdog ? 50 : ms===900 ? 35 : ms,...args);
window.GM_xmlhttpRequest=r=>{
  const data=JSON.parse(r.data);
  requests.push({data,url:r.url,key:r.headers['x-goog-api-key']});
  const entry=window.codes?.shift() || 200;
  const code=typeof entry==='number' ? entry : entry.status;
  const response=code===200 ? {status:'completed',steps:[{type:'thought',content:[{type:'text',text:'discard'}]},{type:'model_output',content:[{type:'text',text:JSON.stringify(entry.result || {grounded:true,summary:'A grounded video preview below the card.'})}]}]} :
       {error:entry.error || {message:code===403?'account blocked':'failure'}};
  if (code===-2 || code===-3) {realTimeout(()=>code===-2 ? r.onabort() : r.onerror(),5); return {abort(){}};}
  if (code===-1) return {abort(){window.aborts=(window.aborts||0)+1;}};
  realTimeout(()=>r.onload({status:code,finalUrl:r.url,responseText:JSON.stringify(response),responseHeaders:''}),entry.delay || 5);
  return {abort(){}};
};
"""
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM"),args=['--no-sandbox'])
    def new(url, html, initial="", options=""):
        ctx=browser.new_context(viewport={"width":390,"height":480},is_mobile=True,has_touch=True,device_scale_factor=1)
        ctx.route('**/*',lambda r:r.fulfill(content_type='text/html',body='<!doctype html><html dark><meta name=viewport content="width=device-width">'+html))
        ctx.add_init_script(mock+initial+options+'\ndocument.addEventListener("DOMContentLoaded",()=>{'+SCRIPT+'});')
        page=ctx.new_page()
        page.goto(url)
        page.wait_for_selector('.yat-box',state='attached')
        return ctx,page
    key=f"localStorage.setItem('{PREFIX}gemini-key','\"fixture-key\"');"
    auto=key+f"localStorage.setItem('{PREFIX}page-autofill','true');"
    ctx,page=new(mobile+'/?',body,key)
    assert page.locator('.yat-box').count()==10
    assert page.locator('.yat-button:visible').count()==1
    assert page.evaluate('requests.length')==0
    page.evaluate("document.querySelector('.yat-button').click()")
    assert page.evaluate('requests.length')==0
    page.locator('.yat-button:visible').click()
    page.wait_for_function('requests.length===9')
    page.wait_for_timeout(300)
    assert page.locator('.yat-paragraph:visible').count()==10
    assert page.locator('.yat-button:visible').count()==0
    assert page.locator('a .yat-box').count()==0
    assert page.locator('.media-item-info .yat-paragraph:visible').count()==2
    assert page.evaluate("requests.every(x=>x.url==='https://generativelanguage.googleapis.com/v1beta/interactions' && x.key==='fixture-key' && x.data.store===false && x.data.model==='gemini-3.5-flash-lite')")
    assert page.evaluate('requests.map(r=>r.data.input[0].uri)')==[desktop+'/watch?v='+i for i in ids]
    assert not page.evaluate('scrolled')
    assert len(ctx.pages)==1 and page.url.startswith(mobile)
    page.reload()
    page.wait_for_selector('.yat-paragraph:visible')
    assert page.evaluate('requests.length')==0
    ctx.close()
    ctx,page=new(desktop+'/feed/subscriptions',style+oldcard(ids[0]),auto)
    page.get_by_text('A grounded').wait_for()
    assert page.evaluate('requests.length')==1 and ids[0] in page.evaluate('requests[0].data.input[0].uri')
    ctx.close()
    for code,label in [(429,'quota reached'),(403,'denied access')]:
        ctx,page=new(mobile+'/?',style+card(ids[0])+card(ids[1]),auto,f'window.codes=[{code},200];')
        page.get_by_text(label).first.wait_for()
        page.get_by_text('A grounded').wait_for()
        page.evaluate('(html)=>document.body.insertAdjacentHTML("beforeend",html)',card(ids[2]))
        page.wait_for_timeout(600)
        assert page.evaluate('requests.length')==2,'global errors pause new batches only'
        page.evaluate("menus['Resume auto TL;DRs']()")
        page.wait_for_function('requests.length===4')
        ctx.close()
    minute={"status":429,"error":{"details":[{"violations":[{"quotaId":"GenerateContentInputTokensPerModelPerMinute-FreeTier"}]},{"retryDelay":"20s"}]}}
    daily={"status":429,"error":{"details":[{"violations":[{"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier"},{"quotaId":"GenerateRequestsPerMinutePerProjectPerModel-FreeTier"}]},{"retryDelay":"20s"}]}}
    for sequence,total,expected in [([minute,200,200],3,2),([minute,200,minute],3,1),([daily,200],2,1)]:
        opts=f'window.codes={json.dumps(sequence)};'
        ctx,page=new(mobile+'/?',style+card(ids[0])+card(ids[1]),auto,opts)
        if total==3:
            page.get_by_text('per-minute limit was reached').wait_for()
        else:
            page.get_by_text('daily quota reached').wait_for()
        page.wait_for_function(f'requests.length==={total}')
        page.wait_for_timeout(350)
        assert page.evaluate('requests.length')==total
        assert page.locator('.yat-paragraph:visible').count()==expected
        if total==3:
            assert ids[0] in page.evaluate('requests.at(-1).data.input[0].uri')
        if sequence[-1]==minute:
            page.get_by_text('still busy').wait_for()
        ctx.close()
    ctx,page=new(mobile+'/?',style+card(ids[0]),key,'window.consent=false;')
    page.locator('.yat-button:visible').click()
    page.wait_for_timeout(200)
    assert page.evaluate('requests.length')==0
    # No card waits for the 503 or a stuck request. All start before the
    # timeout watchdog fires and the successful card renders independently.
    long_card=card(ids[0]).replace('</a>', '<yt-thumbnail-overlay-badge-view-model>22:53:55</yt-thumbnail-overlay-badge-view-model></a>')
    ctx,page=new(mobile+'/?',style+long_card+card(ids[1])+card(ids[2])+card(ids[3]),auto,'window.codes=[-1,503,200,503];')
    page.get_by_text('video is over 1 hour').wait_for()
    page.get_by_text('A grounded').wait_for()
    assert page.evaluate('requests.map(r=>r.data.input[0].uri)')==[desktop+'/watch?v='+i for i in ids[1:4]]
    page.get_by_text('timed out').wait_for()
    assert page.evaluate('aborts')==1
    page.wait_for_function('requests.length===4')
    page.get_by_text('Preview will retry when onscreen.').wait_for()
    assert page.get_by_text('Preview will retry when onscreen.').count()==1
    assert page.get_by_text('TL;DR queued').count()==0
    assert page.evaluate('requests.length')==4
    assert not page.evaluate('scrolled')
    ctx.close()
    short=card(ids[0]).replace('</a>', '<yt-thumbnail-overlay-badge-view-model>2:00</yt-thumbnail-overlay-badge-view-model></a>')
    interview=card(ids[1]).replace('</a>', '<yt-thumbnail-overlay-badge-view-model>35:34</yt-thumbnail-overlay-badge-view-model></a>')
    ctx,page=new(mobile+'/?',style+short+interview,auto)
    page.wait_for_function('requests.length===2')
    assert page.evaluate('requests[0].data.input[0].processing === undefined')
    assert page.evaluate("requests[1].data.input[0].processing === 'agentic'")
    ctx.close()
    twelve=[f'burst{i:06}' for i in range(12)]
    ctx,page=new(mobile+'/?',style+'<style>ytm-rich-item-renderer{height:240px}</style>'+''.join(map(card,twelve)),auto,'window.codes=Array(10).fill(-1);')
    page.wait_for_function('requests.length===10')
    page.wait_for_timeout(350)
    assert page.evaluate('requests.length')==10, 'ten videos per page, no second wave'
    assert page.evaluate('aborts')==10, 'all ten started independently'
    page.evaluate('document.scrollingElement.scrollTop=1800')
    page.wait_for_timeout(400)
    assert page.evaluate('requests.length')==10,'programmatic scroll does not unlock a batch'
    cdp=ctx.new_cdp_session(page)
    cdp.send('Input.dispatchTouchEvent', {'type':'touchStart','touchPoints':[{'x':150,'y':405}]})
    for y in [370,310,240,160,85,45]:
        cdp.send('Input.dispatchTouchEvent', {'type':'touchMove','touchPoints':[{'x':150,'y':y}]})
    cdp.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]})
    page.wait_for_function('requests.length===12')
    page.wait_for_timeout(400)
    assert page.evaluate('requests.length')==12
    assert page.evaluate('requests.slice(-2).map(r=>r.data.input[0].uri)')==[desktop+'/watch?v='+i for i in twelve[-2:]]
    assert page.get_by_text('TL;DR queued').count()==0
    ctx.close()
    sa,sb,sc='short000001','short000002','short000003'
    tall=f'<ytm-shorts-lockup-view-model-v2><a href="/shorts/{sa}?feature=share"><h3>Short A</h3></a></ytm-shorts-lockup-view-model-v2>'
    second=f'<ytm-shorts-lockup-view-model><a href="/shorts/{sb}"><h3>Short B</h3></a></ytm-shorts-lockup-view-model>'
    third=f'<ytd-reel-item-renderer><a href="https://m.youtube.com/shorts/{sc}"><h3>Short C</h3></a></ytd-reel-item-renderer>'
    shelf='<style>ytm-reel-shelf-renderer{display:flex;overflow-x:auto;width:240px}ytm-reel-shelf-renderer> *{display:block;flex:0 0 240px}</style>'
    html=style+shelf+f'<ytm-reel-shelf-renderer>{tall}{second}</ytm-reel-shelf-renderer>'+f'<ytd-rich-item-renderer>{third}</ytd-rich-item-renderer>'+card(sa)
    ctx,page=new(mobile+'/?',html,auto)
    page.wait_for_function('requests.length===2')
    page.wait_for_timeout(300)
    assert page.locator('.yat-short').count()==3
    assert page.locator('a .yat-short').count()==0
    assert page.locator('.yat-short .yat-paragraph:visible').count()==2
    reqs=page.evaluate('requests.map(r=>r.data.input[0])')
    assert [r['uri'] for r in reqs]==[desktop+'/watch?v='+i for i in [sa,sc]]
    assert all('processing' not in r for r in reqs)
    page.mouse.move(110,25)
    page.mouse.wheel(255,0)
    page.wait_for_function('requests.length===3')
    assert page.evaluate('requests.at(-1).data.input[0].uri')==desktop+'/watch?v='+sb
    ctx.close()
    # Reproduce the Android Home overlap: the label fits, but native fixed
    # shelf/card heights crop the recap and let the next upload cover it.
    clipped='<style>ytm-rich-section-renderer{display:block;height:300px;max-height:300px;overflow:hidden}ytm-reel-shelf-renderer{height:300px;max-height:300px;overflow:hidden}ytm-shorts-lockup-view-model-v2{height:300px;max-height:300px;overflow:hidden}ytm-shorts-lockup-view-model-v2>a{display:block;height:274px}</style>'
    fixture=style+shelf+clipped+f'<ytm-rich-section-renderer><ytm-reel-shelf-renderer>{tall}{second}</ytm-reel-shelf-renderer></ytm-rich-section-renderer>'+card(ids[0])
    ctx,page=new(mobile+'/?',fixture,auto)
    page.locator('.yat-short .yat-paragraph:visible').first.wait_for()
    bounds=page.evaluate('''() => {
      const p=document.querySelector('.yat-short .yat-paragraph').getBoundingClientRect();
      const s=document.querySelector('ytm-reel-shelf-renderer').getBoundingClientRect();
      const c=document.querySelector('ytm-shorts-lockup-view-model-v2').getBoundingClientRect();
      const rail=document.querySelector('ytm-rich-section-renderer').getBoundingClientRect();
      const next=document.querySelector('ytm-rich-item-renderer').getBoundingClientRect();
      return {paragraph:p.bottom,shelf:s.bottom,card:c.bottom,next:next.top,rail:rail.bottom,shelfWidth:s.width};
    }''')
    assert bounds['paragraph']<=min(bounds['shelf'],bounds['card'],bounds['next'],bounds['rail']),bounds
    assert bounds['shelfWidth']==240
    ctx.close()
    product=card(ids[0]).replace(f'Video sample number {ids[0]}','AULA neos 75 | HADES')
    mix=card(ids[1]).replace(f'/watch?v={ids[1]}',f'/watch?v={ids[1]}&list=RD{ids[1]}')
    conflict=oldcard(ids[2]).replace(f'/watch?v={ids[2]}">thumb',f'/watch?v={ids[3]}">thumb')
    playlist=f'<yt-lockup-view-model content-type="PLAYLIST"><h3><a href="/watch?v={ids[4]}&list=PLtest">Mix</a></h3></yt-lockup-view-model>'
    legacy=auto+f'''localStorage.setItem('{PREFIX}{ids[0]}',JSON.stringify({{text:"Loupedeck stale recap",source:"gemini"}}));'''
    wrong={"status":200,"result":{"grounded":True,"summary":"Loupedeck Live S macro keypad has a touch panel."}}
    good={"status":200,"result":{"grounded":True,"summary":"The AULA Neos75 has a compact keyboard layout [11] and a case [99:99]."}}
    for result,want in [(wrong,False),(good,True),({"status":200,"result":{"grounded":False,"summary":"Invented output"}},False)]:
        ctx,page=new(mobile+'/?',style+product+mix+conflict+playlist,legacy,f'window.codes={json.dumps([result])};')
        page.get_by_text('Neos75 has a compact keyboard' if want else 'No reliable preview').wait_for()
        assert page.evaluate('requests.length')==1
        assert page.locator('.yat-box').count()==1
        assert page.get_by_text('Loupedeck').count()==0
        if want:
            assert page.locator('.yat-paragraph').inner_text().count('[00:11]')==1
            assert '[99:99]' not in page.locator('.yat-paragraph').inner_text()
        ctx.close()
    ctx,page=new(mobile+'/?',style+card(ids[0])+card(ids[1]),auto,'window.codes=[503,200,200];')
    page.get_by_text('A grounded').wait_for()
    page.wait_for_function('requests.length===3')
    assert page.evaluate('requests.map(r=>r.data.input[0].uri)')==[desktop+'/watch?v='+i for i in [ids[0],ids[1],ids[0]]]
    ctx.close()
    ctx,page=new(mobile+'/?',style+card(ids[0])+card(ids[1]),auto,'window.codes=[503,200];')
    page.get_by_text('A grounded').wait_for()
    page.evaluate("document.querySelector('ytm-rich-item-renderer').remove()")
    page.wait_for_timeout(600)
    assert page.evaluate('requests.length')==2
    ctx.close()
    slow={"status":200,"delay":500,"result":{"grounded":True,"summary":"Only belongs to the original video."}}
    ctx,page=new(mobile+'/?',style+card(ids[0]),auto,f'window.keepWatchdog=true;window.codes={json.dumps([slow])};')
    page.wait_for_function('requests.length===1')
    page.evaluate("(url)=>document.querySelector('a').href=url",'/watch?v='+ids[1])
    page.wait_for_timeout(700)
    assert page.get_by_text('Only belongs to the original video').count()==0
    assert page.evaluate("(key)=>JSON.parse(localStorage.getItem(key)).text",PREFIX+"grounded-v1:"+ids[0])=="Only belongs to the original video."
    assert page.evaluate('requests.length')==1
    ctx.close()
    clipcard=card(ids[0]).replace('</a>','<yt-thumbnail-overlay-badge-view-model>34:58</yt-thumbnail-overlay-badge-view-model></a>')
    opening={"status":200,"result":{"grounded":True,"summary":"The narrator lays out the premise [00:48] from the opening [09:23]."}}
    for failure in [{"status":200,"result":{"grounded":False,"summary":""}}]:
        ctx,page=new(mobile+'/?',style+clipcard,auto,f'window.codes={json.dumps([failure,opening])};')
        page.get_by_text('Opening preview').wait_for()
        assert page.evaluate('requests.length')==2
        assert page.evaluate('requests[0].data.input[0].processing')=='agentic'
        assert page.evaluate('requests[1].data.input[0].processing')=={'type':'static','start_offset':'0s','end_offset':'120s','fps':0.5}
        assert page.get_by_text('[00:48]').count()==1 and page.get_by_text('[09:23]').count()==0
        ctx.close()
    spaced=style+card(ids[1])+('<div style="height:850px"></div>')+clipcard
    ctx,page=new(mobile+'/?',spaced,auto,f'window.codes={json.dumps([200,503,opening])};')
    page.wait_for_function('requests.length===2')
    page.wait_for_timeout(550)
    assert page.evaluate('requests.length')==2
    page.mouse.move(175,320)
    page.mouse.wheel(0,920)
    page.get_by_text('Audio recap').wait_for()
    assert page.evaluate('requests.length')==3
    assert page.evaluate('requests.at(-1).data.input[0].processing')=={'type':'static','content_layers':['audio']}
    assert ids[0] in page.evaluate('requests[2].data.input[0].uri')
    ctx.close()
    # Manager abort and transport failure stay local to the failed card.
    # Both get one bounded retry and never stop other cards or request billing.
    for failure in [-2,-3,502]:
        ctx,page=new(mobile+'/?',style+card(ids[0])+card(ids[1]),auto,f'window.codes=[{failure},200,200];')
        page.wait_for_function('requests.length===3 && document.querySelectorAll(".yat-paragraph:not([hidden])").length===2')
        assert page.evaluate('requests.map(r=>r.data.input[0].uri)')==[desktop+'/watch?v='+i for i in [ids[0],ids[1],ids[0]]]
        assert page.get_by_text('paused').count()==0
        ctx.close()
    browser.close()
print('PASS: desktop, mobile home/search renderers, simultaneous requests, ten-video cap, trusted touch unlock, no auto-scroll/tab, cache, consent, long-video skip, hung-request watchdog, bounded 503 retries, quota/access pauses, Mix/playlist exclusion, stale or conflicting IDs, recap grounding checks, free-tier pacing, and explicitly labeled opening fallback, and retry on return to viewport')
