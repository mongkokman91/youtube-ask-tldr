from pathlib import Path
from playwright.sync_api import sync_playwright
import json, os
SCRIPT=(Path(__file__).resolve().parents[1] / "youtube-ask-tldr.user.js").read_text()
PREFIX='youtube-ask-tldr:'
mobile='https://m.youtube.com'
desktop='https://www.youtube.com'
ids=[f'video{i:06}' for i in range(1,10)]
card=lambda id:f'<ytm-rich-item-renderer><yt-lockup-view-model><a href="/watch?v={id}"><div class="yt-lockup-metadata-view-model__text-container"><h3>{id}</h3></div></a></yt-lockup-view-model></ytm-rich-item-renderer>'
search=lambda id:f'<ytm-video-with-context-renderer><a href="https://www.youtube.com/watch?v={id}">thumb</a><div class="media-item-info"><h3 class="media-item-headline">Mobile search</h3></div></ytm-video-with-context-renderer>'
oldcard=lambda id:f'<ytd-rich-item-renderer><yt-lockup-view-model><a href="/watch?v=Ignored1234">thumb</a><div class="ytLockupMetadataViewModelTextContainer"><h3><a id="video-title-link" href="/watch?v={id}">Desktop</a></h3></div></yt-lockup-view-model></ytd-rich-item-renderer>'
style='<style>ytm-rich-item-renderer,ytm-video-with-context-renderer,ytd-rich-item-renderer,yt-lockup-view-model {display:block;padding:8px}</style>'
body=style+card(ids[0])+search(ids[1])+search(ids[1])+''.join(card(i) for i in ids[2:])+ '<ytm-rich-item-renderer><a href="https://evil.example/watch?v=Ignored1234">ad</a></ytm-rich-item-renderer><ytm-rich-item-renderer><a href="/shorts/Ignored1234">short</a></ytm-rich-item-renderer><ytm-rich-item-renderer><a href="/watch?v=Ignored1234" data-style="LIVE">live</a></ytm-rich-item-renderer>'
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
window.setTimeout=(fn,ms,...args)=>realTimeout(fn, ms>=14000 && ms<=120000 ? 50 : ms===900 ? 35 : ms,...args);
window.GM_xmlhttpRequest=r=>{
  const data=JSON.parse(r.data);
  requests.push({data,url:r.url,key:r.headers['x-goog-api-key']});
  const code=window.codes?.shift() || 200;
  const response=code===200 ? {status:'completed',steps:[{type:'thought',content:[{type:'text',text:'discard'}]},{type:'model_output',content:[{type:'text',text:'A grounded video preview below the card.'}]}]} :
       {error:{message:code===403?'account blocked':'failure'}};
  if (code===-1) return {abort(){window.aborts=(window.aborts||0)+1;}};
  realTimeout(()=>r.onload({status:code,finalUrl:r.url,responseText:JSON.stringify(response),responseHeaders:''}),5);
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
    assert page.evaluate("requests.every(x=>x.url==='https://generativelanguage.googleapis.com/v1beta/interactions' && x.key==='fixture-key' && x.data.store===false && x.data.model==='gemini-3.8-flash')")
    assert page.evaluate('requests.map(r=>r.data.input[0].uri)')==[desktop+'/watch?v='+i for i in ids]
    assert not page.evaluate('scrolled')
    assert len(ctx.pages)==1 and page.url.startswith(mobile)
    page.reload()
    page.wait_for_selector('.yat-paragraph:visible')
    assert page.evaluate('requests.length')==0
    ctx.close()
    for url,html,codes,expected,notice in [
       (mobile+'/?',style+card(ids[0])+card(ids[1]),[503,200,200],3,'A grounded'),
       (mobile+'/?',style+card(ids[0])+card(ids[1]),[503,503],2,'temporarily unavailable'),
       (mobile+'/?',style+card(ids[0])+card(ids[1]),[429],1,'quota reached'),
       (mobile+'/?',style+card(ids[0])+card(ids[1]),[403],1,'denied access'),
       (desktop+'/feed/subscriptions',style+oldcard(ids[0]),[200],1,'A grounded'),
    ]:
        ctx,page=new(url,html,auto,'window.codes='+json.dumps(codes)+';')
        page.get_by_text(notice).first.wait_for()
        page.wait_for_timeout(330)
        assert page.evaluate('requests.length')==expected,(codes,page.evaluate('requests.length'))
        assert all('Ignored' not in u for u in page.evaluate('requests.map(r=>r.data.input[0].uri)'))
        ctx.close()
    ctx,page=new(mobile+'/?',style+card(ids[0]),key,'window.consent=false;')
    page.locator('.yat-button:visible').click()
    page.wait_for_timeout(200)
    assert page.evaluate('requests.length')==0
    # A 22:53:55 card is not sent. The next hangs without any manager callback;
    # the 26-second watchdog aborts it and the third card still gets a summary.
    long_card=card(ids[0]).replace('</a>', '<yt-thumbnail-overlay-badge-view-model>22:53:55</yt-thumbnail-overlay-badge-view-model></a>')
    ctx,page=new(mobile+'/?',style+long_card+card(ids[1])+card(ids[2]),auto,'window.codes=[-1,200];')
    page.get_by_text('video is over 1 hour').wait_for()
    page.get_by_text('TL;DR queued').first.wait_for()
    page.get_by_text('A grounded').wait_for()
    assert page.evaluate('requests.map(r=>r.data.input[0].uri)')==[desktop+'/watch?v='+i for i in ids[1:3]]
    assert page.evaluate('aborts')==1
    assert page.get_by_text('timed out. Trying the next').count()==1
    assert page.locator('ytm-rich-item-renderer').count()==3
    assert not page.evaluate('scrolled')
    ctx.close()
    ctx,page=new(mobile+'/?',style+card(ids[0])+card(ids[1])+card(ids[2]),auto,'window.codes=[-1,504,200,200];')
    page.get_by_text('timed out twice').wait_for()
    assert page.evaluate('requests.length')==2
    page.evaluate("menus['Resume auto TL;DRs']()")
    page.wait_for_function('requests.length===4')
    assert page.locator('.yat-paragraph:visible').count()==2
    ctx.close()
    browser.close()
print('PASS: desktop, mobile home/search renderers, automatic queue, no scroll/tab, cache, consent, long-video skip, hung-request watchdog, retry, and quota/access pauses')
