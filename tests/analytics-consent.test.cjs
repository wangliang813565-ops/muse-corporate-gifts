const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('static/js/analytics-consent.js', 'utf8');
test('all catalogue entry scripts parse before launch', () => {
  for (const file of fs.readdirSync('static/js').filter(name => name.endsWith('.js'))) {
    new vm.Script(fs.readFileSync('static/js/' + file, 'utf8'), {filename:file});
  }
});
function browser({host='gifts.aimuse.ae', choice=null, storageBlocked=false, hash="#sensitive", referrer, team}={}) {
  const events={}, documentEvents={}, scripts=[], cookieWrites=[], stored=new Map();
  const key='muse-gifts-analytics-consent-v1';
  if(choice)stored.set(key,JSON.stringify({value:choice,at:Date.now()}));
  const buttons=['granted','denied','analytics_and_ads'].map(value=>({dataset:{analyticsChoice:value},addEventListener(_,fn){this.click=fn;},focus(){}}));
  const panel={hidden:true,dataset:{measurementId:'G-TEST1234',adsPixelId:'test-pixel'},querySelectorAll(){return buttons;},querySelector(){return buttons[0];}};
  const settings={hidden:true,addEventListener(_,fn){this.click=fn;},
    getBoundingClientRect(){return {top:610,bottom:654};},focus(options){this.focused=options||true;}};
  const context={URL,Date,JSON,encodeURIComponent,navigator:{},location:{hostname:host,origin:'https://'+host,pathname:'/ar/',search:'?email=private@example.com',hash,reload(){context.reloaded=true;}},localStorage:{getItem(k){if(storageBlocked)throw Error('disabled');return stored.get(k)||null;},setItem(k,v){if(storageBlocked)throw Error('disabled');stored.set(k,v);}},document:{referrer:'https://example.com/private?email=person@example.com',getElementById(){return panel;},querySelector(){return settings;},createElement(){return {};},head:{appendChild(s){scripts.push(s);}}}};
  Object.defineProperty(context.document,'cookie',{get(){return '_ga=example; _ga_TEST1234=example; unrelated=keep';},set(v){cookieWrites.push(v);}});
  if(referrer!==undefined)context.document.referrer=referrer;
  context.document.getElementById=id=>id==='analytics-notice'?panel:
    id==='card-ramadan-team'?{matches:selector=>selector==='#greetings .gc-card'}:null;
  context.URLSearchParams=URLSearchParams;
  context.document.querySelector=selector=>selector==='[data-analytics-settings]' ? settings :
    selector==='[data-team-url]' && team ? {dataset:{teamUrl:'https://gifts.aimuse.ae/ar/'+team}} : null;
  context.document.documentElement={dataset:{},lang:'en'};
  context.document.dispatchEvent=()=>{};
  context.CustomEvent=class{constructor(type){this.type=type;}};
  context.document.addEventListener=(name,fn)=>{documentEvents[name]=fn;};
  context.innerHeight=800;
  context.window=context;context.addEventListener=(name,fn)=>{events[name]=fn;};
  vm.runInNewContext(source,context);
  return {context,panel,settings,scripts,cookieWrites,buttons,events,documentEvents,stored,key};
}
test('unanswered and declined visitors make no Google request',()=>{
  const fresh=browser();assert.equal(fresh.scripts.length,0);assert.equal(fresh.panel.hidden,false);
  fresh.buttons[1].click();assert.equal(fresh.scripts.length,0);assert.equal(fresh.panel.hidden,true);
  assert.equal(browser({choice:'denied'}).scripts.length,0);
  assert.equal(browser({storageBlocked:true}).scripts.length,0);
});
test('opt-in starts once and strips URL/referrer private data',()=>{
  const b=browser();b.buttons[0].click();b.buttons[0].click();assert.equal(b.scripts.length,1);
  const calls=b.context.dataLayer.map(a=>Array.from(a));
  assert.equal(calls[0][0],'consent');assert.equal(calls[0][2].analytics_storage,'denied');
  assert.equal(calls[1][2].analytics_storage,'granted');
  const config=calls.find(c=>c[0]==='config')[2];
  assert.equal(config.page_location,'https://gifts.aimuse.ae/ar/');
  assert.equal(config.page_referrer,'https://example.com/');
  assert.equal(config.allow_google_signals,false);assert.equal(config.allow_ad_personalization_signals,false);
  assert.equal(JSON.stringify(calls).includes('private@example.com'),false);
});
test('withdrawal disables future events, expires only analytics cookies and stops timers',()=>{
  const b=browser({choice:'granted'});assert.equal(b.scripts.length,1);
  b.settings.click();assert.equal(b.panel.hidden,false);b.buttons[1].click();
  assert.equal(b.context['ga-disable-G-TEST1234'],true);assert.equal(b.context.reloaded,true);
  assert.ok(b.cookieWrites.length>0);assert.ok(b.cookieWrites.every(v=>v.startsWith('_ga')));
  assert.ok(!b.cookieWrites.some(v=>v.includes('Domain=aimuse.ae')));
});
test('a different preview hostname never collects, even with saved consent',()=>{
  const b=browser({host:'127.0.0.1',choice:'granted'});assert.equal(b.scripts.length,0);assert.equal(b.settings.hidden,true);
});
test('consent withdrawal in another tab stops an active tag',()=>{
  const b=browser({choice:'granted'});b.stored.delete(b.key);b.events.storage({key:b.key});
  assert.equal(b.context.reloaded,true);assert.equal(b.context['ga-disable-G-TEST1234'],true);
});
function click(b,{placement='.vg-whatsapp-float',href='https://wa.me/971525682660?text=PRIVATE%20BRIEF',type='click',button=0,defaultPrevented=false,anchor=true}={}) {
  const link={href,matches(selector){return selector===placement;},closest(selector){return selector===placement?{}:null;}};
  b.documentEvents[type]({type,button,defaultPrevented,target:{closest(){return anchor?link:null;}}});
}
function whatsappEvents(b) {return (b.context.dataLayer||[]).map(a=>Array.from(a)).filter(a=>a[0]==='event' && a[1]==='whatsapp_click');}
test('the exact QA URL labels real views and clicks only after analytics consent',()=>{
  for (const query of ['?muse_qa=access-check','?muse_qa=access-check&name=private','']) {
    const b=browser();
    b.context.location.search=query;
    click(b);
    assert.equal(b.scripts.length,0);
    b.buttons[0].click();
    const config=b.context.dataLayer.find(a=>a[0]==='config')[2];
    const qa=query==='?muse_qa=access-check';
    assert.equal(config.debug_mode,qa?true:undefined);
    assert.equal(config.campaign_source,qa?'muse_qa':undefined);
    assert.equal(config.page_title,qa?'MUSE QA | Gifts':undefined);
    assert.equal(whatsappEvents(b).length,0);
    click(b);
    assert.equal(whatsappEvents(b).length,1);
    assert.equal(b.scripts.length,1);
    assert.equal(JSON.stringify(b.context.dataLayer).includes('PRIVATE'),false);
  }
});
test('share events count actual copies and validated views only after consent, with no picks or private strings',()=>{
  const b=browser();
  b.context.document.querySelector=selector=>selector.includes('data-shared-pick') ? {} : null;
  b.context.location.hash='#picks=anker-powerbank,anker-desktop';
  b.documentEvents['gift-shortlist-viewed']();
  b.documentEvents['gift-shortlist-copied']();
  assert.equal(b.context.dataLayer,undefined);
  b.buttons[0].click();
  b.documentEvents['gift-shortlist-viewed']();
  b.documentEvents['gift-shortlist-copied']();
  b.buttons[1].click();
  b.documentEvents['gift-shortlist-copied']();
  const events=Array.from(b.context.dataLayer,a=>Array.from(a)).filter(a=>a[0]==='event');
  assert.deepEqual(events.map(e=>e[1]),['gift_shortlist_view','gift_shortlist_copy']);
  assert.doesNotMatch(JSON.stringify(events),/picks|anker|PRIVATE|private@/);
});
test('only complete unambiguous public campaign labels reach the consented config',()=>{
  for (const [source,medium,name] of [['linkedin','social','tech_approval'],['instagram','social','gift_selection'],['facebook','social','gift_selection'],['youtube','video','tech_approval'],['partner','referral','gift_brief'],['chatgpt','paid','gcc_cafe_cups']]) {
    const b=browser();
    b.context.location.search='?utm_source='+source+'&utm_medium='+medium+'&utm_campaign='+name+'&note=sensitive';
    b.buttons[0].click();
    const cfg=b.context.dataLayer.find(e=>e[0]==='config')[2];
    assert.deepEqual([cfg.campaign_source,cfg.campaign_medium,cfg.campaign_name],[source,medium,name]);
    assert.equal(b.context.document.documentElement.dataset.enquiryReference,undefined);
    assert.doesNotMatch(JSON.stringify(cfg),/sensitive|utm_|note=/);
  }
  for (const query of ['?utm_source=linkedin&utm_medium=social&utm_campaign=tech_approval&utm_medium=paid','?utm_source=chatgpt&utm_medium=social&utm_campaign=gcc_cafe_cups','?utm_source=person@example.com&utm_medium=video&utm_campaign=tech_approval']) {
    const b=browser(); b.context.location.search=query; b.buttons[0].click();
    assert.equal(b.context.dataLayer.find(e=>e[0]==='config')[2].campaign_source,undefined);
  }
});
test('only the fixed public group label can distinguish a consented calculator visit',()=>{
  const path='/guides/corporate-gift-sets-dubai/';
  const query='?utm_source=facebook&utm_medium=social&utm_campaign=gift_selection&utm_content=uae_gifts_sets';
  for(const [where,search,ok] of [
    [path,query+'&fbclid=private',true],['/ar'+path,query,true],
    [path,query+'&utm_content=uae_gifts_sets',false],[path,query+'&utm_content=private',false],
    [path,query.replace('uae_gifts_sets','email%40example.com'),false],
    [path,query.replace('facebook','instagram'),false],[path,query.replace('social','paid'),false],
    [path,query+'&utm_source=facebook',false],['/',query,false]
  ]) {
    const b=browser(); b.context.location.pathname=where; b.context.location.search=search;
    b.buttons[1].click(); assert.equal(b.context.dataLayer,undefined);
    b.buttons[0].click();
    const cfg=b.context.dataLayer.find(e=>e[0]==='config')[2];
    assert.equal(cfg.campaign_content,ok?'uae_gifts_sets':undefined);
    assert.equal(cfg.page_location,'https://gifts.aimuse.ae'+where);
    assert.doesNotMatch(JSON.stringify(cfg),/private|fbclid|utm_|email|sensitive/);
    assert.equal(b.context.document.documentElement.dataset.enquiryReference,undefined);
  }
});
test('WhatsApp clicks require opt-in and stop immediately on withdrawal',()=>{
  const b=browser();click(b);assert.equal(whatsappEvents(b).length,0);
  b.buttons[0].click();click(b);assert.equal(whatsappEvents(b).length,1);
  b.buttons[1].click();click(b);assert.equal(whatsappEvents(b).length,1);
});
test('all real WhatsApp placements are counted without sending URL queries or private content',()=>{
  const b=browser({choice:'granted'});
  const placements={'.vg-whatsapp-float':'floating','.gk-chat':'guide_article','.cg-contact':'home_contact','footer':'footer','[data-send-link]':'reviewed_brief'};
  for(const [selector,expected] of Object.entries(placements)) {
    click(b,{placement:selector});const params=whatsappEvents(b).at(-1)[2];
    assert.equal(params.cta_placement,expected);assert.equal(params.send_to,'G-TEST1234');
    assert.equal(params.page_location,'https://gifts.aimuse.ae/ar/');
  }
  assert.equal(whatsappEvents(b).length,5);
  assert.ok(!/PRIVATE|BRIEF|private@example|wa\.me|971525682660|sensitive/.test(JSON.stringify(whatsappEvents(b))));
});
test('prepare form, unrelated hosts, cancelled actions and right clicks do not count',()=>{
  const b=browser({choice:'granted'});
  click(b,{anchor:false});click(b,{href:'https://wa.me.evil.test/971525682660'});
  click(b,{href:'https://wa.me/999'});click(b,{href:'http://wa.me/971525682660'});
  click(b,{defaultPrevented:true});click(b,{button:2});click(b,{type:'auxclick',button:2});
  assert.equal(whatsappEvents(b).length,0);
  click(b,{type:'auxclick',button:1});assert.equal(whatsappEvents(b).length,1);
});
test('a tag failure does not stop normal link navigation',()=>{
  const b=browser({choice:'granted'});b.context.gtag=()=>{throw Error('unavailable');};
  assert.doesNotThrow(()=>click(b));
});
test('ad consent starts one pixel, reports real actions and excludes private brief data',()=>{
  const b=browser({choice:'granted'});
  click(b);
  assert.equal(b.context.oaiq,undefined);
  b.buttons[2].click();
  b.buttons[2].click();
  assert.equal(b.scripts.filter(s=>s.src==='https://bzrcdn.openai.com/sdk/oaiq.min.js').length,1);
  const calls=()=>JSON.parse(JSON.stringify(Array.from(b.context.oaiq.q,a=>Array.from(a))));
  assert.deepEqual(calls(),[['consent',true],['init',{pixelId:'test-pixel'}]]);
  b.documentEvents['gift-detail-opened']({detail:{productId:'muse-cup'}});
  click(b,{href:'https://wa.me/999'});click(b,{defaultPrevented:true});click(b);
  assert.deepEqual(calls().slice(2),[
    ['measure','contents_viewed',{type:'contents',contents:[{id:'muse-cup',content_type:'product'}]},{opt_out:true}],
    ['measure','custom',{type:'custom'},{custom_event_name:'whatsapp_click',opt_out:true}]
  ]);
  b.buttons[0].click();
  click(b);
  assert.deepEqual(calls().at(-1),['consent',false]);
  assert.equal(b.context.reloaded,undefined);
  assert.equal(whatsappEvents(b).length,3);
});
test('a saved ad opt-in is revoked across tabs and ignored on preview domains',()=>{
  const b=browser({choice:'analytics_and_ads'});
  b.stored.delete(b.key);b.events.storage({key:null});click(b);
  assert.equal(b.context.oaiq.q.at(-1)[1],false);
  assert.equal(b.context.reloaded,true);
  assert.equal(browser({host:'example.test',choice:'analytics_and_ads'}).scripts.length,0);
});
test('paid drafts use only an allowlisted visible reference and are restored on withdrawal',()=>{
  const b=browser();
  const link={href:'https://wa.me/971525682660?text=Existing',dataset:{}};
  b.context.document.querySelectorAll=()=>[link];
  b.context.location.search='?utm_source=chatgpt&utm_medium=paid&utm_campaign=gcc_cafe_cups&email=private';
  b.buttons[2].click();
  assert.equal(new URL(link.href).searchParams.get('text'),'Existing\n\nRef: CG-CUPS');
  assert.equal(b.context.document.documentElement.dataset.enquiryReference,'CG-CUPS');
  b.buttons[0].click();
  assert.equal(link.href,'https://wa.me/971525682660?text=Existing');
  b.context.location.search='?utm_source=chatgpt&utm_medium=paid&utm_campaign=__proto__';
  b.buttons[2].click();
  assert.equal(b.context.document.documentElement.dataset.enquiryReference,'');
});
test('sample checks, successful copies and contact placement omit state and use existing consent',()=>{
  const b=browser();
  const review=()=>['gift-review-start','gift-review-link','gift-review-open'].forEach(key=>b.documentEvents[key]({detail:'PRIVATE'}));
  review();
  assert.equal(b.context.dataLayer,undefined);
  b.buttons[0].click();
  review();
  click(b,{placement:'[data-review-contact]'});
  b.buttons[1].click();
  review();
  const events=Array.from(b.context.dataLayer,a=>Array.from(a)).filter(a=>a[0]==='event');
  assert.deepEqual(events.map(e=>e[1]),['gift_review_start','gift_review_link_copy','gift_review_items_copy','whatsapp_click']);
  assert.equal(events.at(-1)[2].cta_placement,'sample_checklist');
  assert.doesNotMatch(JSON.stringify(events),/private|#|@|sample-checklist/i);
});
test('gift sharing and recipient actions are anonymous and consent gated',()=>{
  const b=browser();
  const names=['gift-item-link-copied','gift-share-handoff','gift-shared-pick-added'];
  const emit=()=>names.forEach(k=>b.documentEvents[k]({detail:'PRIVATE'}));
  emit();
  assert.equal(b.context.dataLayer,undefined);
  b.buttons[0].click();
  emit();
  b.buttons[1].click();
  emit();
  const events=Array.from(b.context.dataLayer,a=>Array.from(a)).filter(a=>a[0]==='event');
  assert.deepEqual(events.map(e=>e[1]),['gift_item_link_copy','gift_share_handoff','gift_shared_add']);
  assert.doesNotMatch(JSON.stringify(events),/PRIVATE|#|@|picks=|anker|utm_/i);
});
test('a catalogue comparison is not a received share, even when analytics starts later',()=>{
  const b=browser();
  const doc=b.context.document;
  const original=doc.querySelector;
  let internal=true;
  doc.querySelector=selector=>selector==='[data-shared-items] [data-shared-pick]' ? {} :
    selector==='[data-shared-board][data-internal-comparison]' && internal ? {} : original(selector);
  const count=()=>b.context.dataLayer.filter(x=>x[1]==='gift_shortlist_view').length;
  b.buttons[0].click();
  b.documentEvents['gift-shortlist-viewed']();
  assert.equal(count(),0);
  internal=false;
  b.documentEvents['gift-shortlist-viewed']();
  assert.equal(count(),1);
});
test('a first choice never sends visitors to the footer; manual settings restore focus',()=>{
  for(const index of [0,1,2]){
    const b=browser();
    b.buttons[index].click();
    assert.equal(b.settings.focused,undefined);
    b.settings.click();
    b.buttons[index].click();
    assert.equal(b.settings.focused.preventScroll,true);
  }
});
test('resume visible deep links without scrolling back to a target the reader has passed',()=>{
  for(const top of [-500,80,1100]){
    const b=browser();
    const anchor={getBoundingClientRect(){return {top,bottom:top+50};},focus(options){this.focused=options;}};
    b.context.document.querySelector=selector=>selector.includes(':target')?anchor:null;
    b.buttons[1].click();
    assert.equal(anchor.focused?.preventScroll,top===80?true:undefined);
    assert.equal(b.settings.focused,undefined);
  }
});
test('card metrics follow analytics choice and omit all link contents',()=>{
  for(const index of [0,1,2]){
    const b=browser({hash:'#card-ramadan-team'});
    b.documentEvents['gift-card-link-copied']();
    b.documentEvents['gift-card-handoff']();
    assert.equal(b.context.dataLayer,undefined);
    b.buttons[index].click();
    b.documentEvents['gift-card-link-copied']();
    b.documentEvents['gift-card-handoff']();
    b.buttons[index].click();
    if(index===1){assert.equal(b.context.dataLayer,undefined);continue;}
    const actions=Array.from(b.context.dataLayer).filter(e=>e[0]==='event');
    assert.deepEqual(actions.map(e=>e[1]),['gift_card_entry','gift_card_link_copy','gift_card_handoff']);
    for(const event of actions)assert.deepEqual({...event[2]},{send_to:'G-TEST1234',page_location:'https://gifts.aimuse.ae/ar/'});
    b.buttons[1].click();
    b.documentEvents['gift-card-handoff']();
    assert.equal(b.context.dataLayer.filter(e=>e[0]==='event').length,3);
  }
});
test('card entry requires the original public target and excludes internal navigation',()=>{
  const hash='#card-ramadan-team';
  for(const options of [{hash:'#card-private-name'}, {hash,referrer:'https://gifts.aimuse.ae/en/'}, {hash:'#greetings'}, {hash:''}]){
    const b=browser(options);b.context.location.hash=hash;b.buttons[0].click();
    assert.equal(b.context.dataLayer.some(e=>e[1]==='gift_card_entry'),false);
  }
  const changed=browser({hash});
  changed.context.location.hash='#greetings';changed.buttons[0].click();
  assert.equal(changed.context.dataLayer.some(e=>e[1]==='gift_card_entry'),false);
  const saved=browser({hash,choice:'granted',referrer:''});
  assert.equal(saved.context.dataLayer.filter(e=>e[1]==='gift_card_entry').length,1);
});
test('public guide links count actions only with consent and omit private data',()=>{
  for (const team of ['#team-guide','#example-80','#packing-list']) {
    const b=browser({hash:team,team,referrer:''});
    b.documentEvents['gift-team-copy'](); b.documentEvents['gift-team-handoff']();
    assert.equal(b.context.dataLayer,undefined);
    b.buttons[0].click(); b.buttons[0].click();
    b.documentEvents['gift-team-copy'](); b.documentEvents['gift-team-handoff']();
    const events=()=>Array.from(b.context.dataLayer).filter(e=>e[0]==='event');
    assert.deepEqual(events().map(e=>e[1]),['gift_guide_entry','gift_guide_link_copy','gift_guide_handoff']);
    assert.ok(events().every(e=>e[2].page_location==='https://gifts.aimuse.ae/ar/'));
    assert.doesNotMatch(JSON.stringify(b.context.dataLayer),/private|example-80|#team-guide|packing-list/);
    b.buttons[1].click(); b.documentEvents['gift-team-copy'](); b.documentEvents['gift-team-handoff']();
    assert.equal(events().length,3);
  }
});
test('ignore internal navigation, mismatched tools, absent pages and private fragments',()=>{
  const team='#team-guide';
  for (const options of [{team,hash:team,referrer:'https://gifts.aimuse.ae/'},{hash:team},{team,hash:'#example-80'},{team,hash:'#team-guide?name=private'},{team,hash:'#quantities'}]) {
    const b=browser({...options,choice:'granted'});
    assert.ok(!b.context.dataLayer.some(e=>e[1]==='gift_guide_entry'));
  }
  const b=browser({team,hash:team}); b.context.location.hash=''; b.buttons[0].click();
  assert.ok(!b.context.dataLayer.some(e=>e[1]==='gift_guide_entry'));
});
