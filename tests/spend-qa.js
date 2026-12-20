#!/usr/bin/env node
// QA of Spend data and calculations (serve the repo first: python3 -m http.server 8123; then node tests/spend-qa.js). Expected values are computed here independently of app.js.
const fs=require('fs');const { chromium } = require('playwright');const {execFileSync}=require('child_process');
const path=require('path');const ROOT=path.resolve(__dirname,'..'),BASE=process.env.BASE||'http://localhost:8123/',S=fs.mkdtempSync(path.join(require('os').tmpdir(),'spend-qa-'));
const RATE={AUD:1,INR:59.8,LKR:197};
const trip=JSON.parse(fs.readFileSync(ROOT+'/trip.json'));
let fails=0,passes=0;const ok=(c,m,extra)=>{if(c)passes++;else{fails++;console.log('  ✗ '+m+(extra?'  → '+extra:''));}};
// ---------- test costs ----------
const C=[
 {day:'pre',text:'Gift',amt:140,cur:'AUD',cat:'gifts'},{day:'pre',text:'Sweets',amt:100,cur:'AUD',cat:'sweets'},
 {k:'2026-12-16|fl16b',amt:3854,cur:'AUD',cat:'transport'},{k:'2026-12-16|fl16d',amt:428,cur:'AUD',cat:'transport'},
 {day:'2026-12-16',text:'Liquor',amt:99,cur:'AUD',cat:'gifts'},{day:'2026-12-16',text:'Breakfast',amt:63.5,cur:'AUD',cat:'food'},{day:'2026-12-16',text:'Kochi uber',amt:1550,cur:'INR',cat:'transport'},
 {day:'2026-12-17',text:'Shoes',amt:1130,cur:'INR',cat:'shopping'},
 {day:'2026-12-19',text:'Rare',amt:7631,cur:'INR',cat:'shopping'},{day:'2026-12-19',text:'Hospital',amt:3095,cur:'INR',cat:'health'},{day:'2026-12-19',text:'Exchange test',amt:5000,cur:'LKR',cat:'other'},
 {day:'2026-12-20',text:'Specs',amt:45.5,cur:'AUD',cat:'shopping'},
 {k:'2027-01-04|s05',amt:600,cur:'AUD',cat:'transport'},{day:'2027-01-04',text:'Kochi snacks',amt:900,cur:'INR',cat:'food'},{day:'2027-01-04',text:'Van',amt:46000,cur:'LKR',cat:'transport'},{day:'2027-01-04',text:'Hotel',amt:271.25,cur:'AUD',cat:'stay'},
 {day:'2027-01-05',text:'Van',amt:46000,cur:'LKR',cat:'transport'},{day:'2027-01-05',text:'Dinner',amt:15000,cur:'LKR',cat:'food'},
 {k:'2027-01-10|s29',amt:300,cur:'AUD',cat:'transport'},{day:'2027-01-10',text:'Flight change fee',amt:50,cur:'AUD',cat:'other'},
 {k:'2027-01-11|s33',amt:1840,cur:'AUD',cat:'transport'},{day:'2027-01-11',text:'Colombo airport',amt:3000,cur:'LKR',cat:'food'},{day:'2027-01-11',text:'Melbourne taxi',amt:85,cur:'AUD',cat:'transport'}];
// ---------- independent rules ----------
const SL=/sri lanka|kandy|nuwara|koggala|colombo|galle|mirissa|ella|ramboda|negombo/i,AU=/australia|melbourne/i;
const placeC=k=>{const d=trip.days[k]||{};const s=((d.placeGeo&&d.placeGeo.label)||'')+' '+(d.place||'');return SL.test(s)?'lk':AU.test(s)?'home':'in';};
const item=k=>{const [d,id]=k.split('|');const D=trip.days[d];for(const s of ['morning','afternoon','evening'])for(const it of D[s]||[])if(it.id===id)return it;};
const costs=C.map(c=>{const day=c.k?c.k.split('|')[0]:c.day;const it=c.k&&item(c.k);return Object.assign({},c,{day,text:c.k?it.text:c.text,flight:c.k?!!it.flight:/^\s*flights?\b/i.test(c.text)});});
const homeDay=k=>placeC(k)==='home'||['morning','afternoon','evening'].some(s=>(trip.days[k][s]||[]).some(i=>i.flight&&(/^(MEL|AVV)$/.test(i.flight.from)||/^(MEL|AVV)$/.test(i.flight.to))));
const where=c=>c.day==='pre'?'pre':c.flight?'fl':c.cur==='INR'?'in':c.cur==='LKR'?'lk':homeDay(c.day)?'home':placeC(c.day);
const conv=(a,from,to)=>a/RATE[from]*RATE[to];
const VC={all:'AUD',in:'INR',lk:'LKR'};
const fmt=(v,cur)=>({AUD:'A$',INR:'₹',LKR:'Rs '})[cur]+new Intl.NumberFormat({AUD:'en-AU',INR:'en-IN',LKR:'en-LK'}[cur],{maximumFractionDigits:0}).format(Math.round(v));
const fmtRaw=(v,cur)=>({AUD:'A$',INR:'₹',LKR:'Rs '})[cur]+new Intl.NumberFormat({AUD:'en-AU',INR:'en-IN',LKR:'en-LK'}[cur],{maximumFractionDigits:Math.abs(v)<100&&v%1?2:0}).format(v);
const days=Object.keys(trip.days).sort().filter(k=>k>='2026-12-16'&&k<='2027-01-11');
function expect(sel){const mine=costs.filter(c=>sel==='all'||where(c)===sel);const vc=VC[sel];const cv=c=>conv(c.amt,c.cur,vc);
 const vDays=days.filter(k=>sel==='all'||placeC(k)===sel||costs.some(c=>c.day===k&&where(c)===sel));
 const total=mine.reduce((a,c)=>a+cv(c),0);const plain=mine.filter(c=>!c.flight);
 const perDay={};vDays.forEach(k=>perDay[k]=plain.filter(c=>c.day===k).reduce((a,c)=>a+cv(c),0));
 const cats={};plain.forEach(c=>cats[c.cat]=(cats[c.cat]||0)+cv(c));const pTot=plain.reduce((a,c)=>a+cv(c),0);
 const byCur={};mine.forEach(c=>byCur[c.cur]=(byCur[c.cur]||0)+c.amt);
 const daysWith=new Set(plain.filter(c=>c.day!=='pre').map(c=>c.day));
 const w={};mine.forEach(c=>{const b=where(c);w[b]=(w[b]||0)+cv(c);});
 return{mine,vc,vDays,total,perDay,cats,pTot,byCur,daysWith,w,count:mine.length,avg:daysWith.size?plain.filter(c=>c.day!=='pre').reduce((a,c)=>a+cv(c),0)/daysWith.size:0};}
(async()=>{const b=await chromium.launch();const t=JSON.parse(JSON.stringify(trip));delete t.vault;delete t.inbox;delete t.inboxKey;
const gh={file:t,sha:'s0'};const ctx=await b.newContext({viewport:{width:390,height:844},timezoneId:'Asia/Kolkata'});const page=await ctx.newPage();
const errs=[];page.on('pageerror',e=>errs.push(e.message));
await ctx.route(/fonts\.googleapis|fonts\.gstatic|photon|geocoding|api\.open-meteo/,r=>r.fulfill({contentType:'application/json',body:'{}'}));
await ctx.route(/open\.er-api\.com/,r=>r.fulfill({contentType:'application/json',body:JSON.stringify({rates:{INR:RATE.INR,LKR:RATE.LKR},time_last_update_utc:'Mon, 11 Jan 2027 00:00:01 +0000'})}));
await ctx.route(/api\.github\.com/,async r=>{const q=r.request();if(q.method()==='GET')return r.fulfill({contentType:'application/json',body:JSON.stringify({sha:gh.sha,content:Buffer.from(JSON.stringify(gh.file)).toString('base64')})});const body=JSON.parse(q.postData());gh.file=JSON.parse(Buffer.from(body.content,'base64').toString());gh.sha+='p';return r.fulfill({contentType:'application/json',body:'{}'});});
await page.clock.install({time:new Date('2027-01-11T10:00:00Z')});
await page.goto(BASE+'?edit');await page.evaluate(()=>localStorage.setItem('indiatrip.cfg',JSON.stringify({token:'T',owner:'Alohapanic',repo:'Indiatrip',branch:'main',path:'trip.json'})));
await page.goto(BASE+'?edit#/spend');await page.reload();await page.waitForSelector('form[data-form=pass-set]');
await page.fill('[name=pass]','qa12345');await page.fill('[name=pass2]','qa12345');await page.click('form[data-form=pass-set] button');await page.waitForSelector('.sync.ok');await page.reload();await page.waitForTimeout(2500);
fs.writeFileSync(S+'/qa-t.json',JSON.stringify(gh.file));fs.writeFileSync(S+'/qa-c.json',JSON.stringify(C));execFileSync('node',[ROOT+'/tools/post-costs.js',S+'/qa-t.json',S+'/qa-c.json']);
gh.file=JSON.parse(fs.readFileSync(S+'/qa-t.json'));gh.sha+='L';await page.reload();await page.waitForTimeout(3500);
console.log('Letterbox and storage');
ok(!(gh.file.inbox&&gh.file.inbox.length),'letter opened and inbox emptied');
const raw=JSON.stringify(gh.file);ok(!/7631|3854|Rare|Liquor|Hospital/.test(raw),'no plaintext amounts or spend names in trip.json');
await page.goto(BASE+'#/spend');await page.waitForSelector('.spend-total');await page.waitForTimeout(500);
const txt=s=>page.$eval(s,e=>e.textContent.trim()).catch(()=>null);
for(const sel of ['all','in','lk']){
 const E=expect(sel);console.log('View: '+sel+'  (expected total '+fmt(E.total,E.vc)+')');
 await page.click('.sp-tabs [data-v='+sel+']');await page.waitForTimeout(400);
 ok((await txt('.spend-total'))==='≈ '+fmt(E.total,E.vc),'hero total',await txt('.spend-total')+' vs ≈ '+fmt(E.total,E.vc));
 const foot=await page.$$eval('.hero-foot span',e=>e.map(x=>x.textContent.trim()));
 ok(foot[0]===E.count+' expenses','expense count',foot[0]+' vs '+E.count);
 if(sel!=='all')ok(foot[1]==='≈ '+fmt(E.avg,E.vc)+' a day','average a day',foot[1]+' vs ≈ '+fmt(E.avg,E.vc));
 const curs=await txt('.spend-curs');const curList=['INR','LKR','AUD'].filter(c=>E.byCur[c]).map(c=>fmtRaw(E.byCur[c],c)).join(' · ');
 ok(sel==='all'||Object.keys(E.byCur).length>1?curs===curList:curs==='Across '+E.daysWith.size+' days','hero currency line',curs+' vs '+curList);
 // chart days
 const ks=await page.$$eval('.sp-day',e=>e.map(x=>x.dataset.k));
 ok(JSON.stringify(ks)===JSON.stringify(E.vDays),'chart days',ks.length+' vs '+E.vDays.length+' '+E.vDays.filter(k=>ks.indexOf(k)<0).join(','));
 const planes=await page.$$eval('.sp-day',e=>e.filter(x=>x.querySelector('i svg')).map(x=>x.dataset.k));
 ok(sel==='all'?planes.length===4:planes.length===0,'plane marks only in Whole trip',planes.join(','));
 // each day: amount and listed items
 let run=0;
 for(const k of ks){await page.click('.sp-day[data-k="'+k+'"]');await page.waitForTimeout(120);
  const amt=await txt('.sp-details .sp-amt');ok(amt===fmt(E.perDay[k],E.vc),'day '+k+' amount',amt+' vs '+fmt(E.perDay[k],E.vc));
  const more=await page.$('[data-action=spend-all]');if(more){await more.click();await page.waitForTimeout(120);}
  const rows=await page.$$eval('.sp-details .sp-list:not(.sp-others) .top-text',e=>e.map(x=>x.childNodes[0].textContent.trim()));
  const others=await page.$$eval('.sp-details .sp-others .top-text',e=>e.map(x=>x.childNodes[0].textContent.trim()));
  const expRows=costs.filter(c=>c.day===k&&(sel==='all'||where(c)===sel)).map(c=>c.text).sort();
  const expOthers=sel==='all'?[]:costs.filter(c=>c.day===k&&where(c)!==sel&&!c.flight).map(c=>c.text).sort();
  ok(JSON.stringify(rows.slice().sort())===JSON.stringify(expRows),'day '+k+' list',rows.join('|')+' vs '+expRows.join('|'));
  ok(JSON.stringify(others.slice().sort())===JSON.stringify(expOthers),'day '+k+' also-this-day',others.join('|')+' vs '+expOthers.join('|'));
  run+=E.perDay[k];}
 // running total at last day
 await page.click('.sp-mode [data-v=cum]');await page.waitForTimeout(200);await page.click('.sp-day[data-k="'+ks[ks.length-1]+'"]');await page.waitForTimeout(200);
 const sub=await txt('.sp-details .sp-read small');ok(sub&&sub.includes(fmt(run,E.vc)+' so far'),'running total at end',sub+' vs '+fmt(run,E.vc));
 await page.click('.sp-mode [data-v=day]');await page.waitForTimeout(150);
 // country tab
 await page.click('.sp-dtabs [data-v=ctry]');await page.waitForTimeout(250);
 const cats=await page.$$eval('.sp-details .cat-top',e=>e.map(x=>[x.querySelector('span').textContent.trim(),x.querySelector('b').textContent.trim(),x.querySelector('.small').textContent.trim()]));
 const LBL={food:'Food',transport:'Transport',stay:'Stay',activities:'Tickets & activities',shopping:'Shopping',gifts:'Gifts',sweets:'Sweets',health:'Health',other:'Other'};
 const expCats=Object.keys(E.cats).sort((a,b)=>E.cats[b]-E.cats[a]).map(c=>[LBL[c],fmt(E.cats[c],E.vc),Math.round(E.cats[c]/E.pTot*100)+'%']);
 ok(JSON.stringify(cats)===JSON.stringify(expCats),'categories (no flights)',JSON.stringify(cats)+' vs '+JSON.stringify(expCats));
 const pctSum=cats.reduce((a,c)=>a+parseInt(c[2]),0);ok(Math.abs(pctSum-100)<=cats.length,'category % add to ~100',pctSum);
 if(sel==='all'){const wr=await page.$$eval('.sp-where > div',e=>e.map(x=>[x.querySelector('span').textContent.trim(),x.querySelector('b').textContent.trim()]));
  const N={in:'India',lk:'Sri Lanka',home:'Australia (airports)',fl:'Flights',pre:'Before the trip'};
  const ew=['in','lk','home','fl','pre'].filter(x=>E.w[x]).map(x=>[N[x],fmt(E.w[x],'AUD')]);
  ok(JSON.stringify(wr)===JSON.stringify(ew),'where it went',JSON.stringify(wr)+' vs '+JSON.stringify(ew));
  const sumW=Object.values(E.w).reduce((a,b)=>a+b,0);ok(Math.abs(sumW-E.total)<0.01,'where-it-went adds up to the hero total');}
 else ok(!(await page.$('.sp-where'))&&!(await page.$('.sp-details .sp-note')),'no flights row in a country');
 const big=await page.$$eval('.sp-details .sp-list .top-row',e=>e.map(x=>x.querySelector('.top-text').childNodes[0].textContent.trim()+'='+x.querySelector('b').textContent.trim()));
 const eb=E.mine.filter(c=>!c.flight).sort((a,b)=>conv(b.amt,b.cur,'AUD')-conv(a.amt,a.cur,'AUD')).slice(0,5).map(c=>c.text+'='+fmtRaw(c.amt,c.cur));
 ok(JSON.stringify(big)===JSON.stringify(eb),'biggest spends (no flights)',big.join(', ')+' vs '+eb.join(', '));
 await page.click('.sp-dtabs [data-v=day]');await page.waitForTimeout(150);
}
console.log('Day page spend chip, 16 Dec (whole day, all currencies)');
await page.goto(BASE+'#/day/2026-12-16');await page.waitForSelector('.timeline');const chip=await txt('.spend-chip');console.log('   chip: '+chip);
console.log('Rates fallback (no network)');
await page.evaluate(()=>{for(const k of Object.keys(localStorage))if(/rate/i.test(k))localStorage.removeItem(k);});
await ctx.unroute(/open\.er-api\.com/);await ctx.route(/open\.er-api\.com/,r=>r.abort());
await page.goto(BASE+'#/spend');await page.reload();await page.waitForSelector('.spend-total');await page.click('.sp-tabs [data-v=all]');await page.waitForTimeout(300);
ok((await page.$$eval('.hero-foot span',e=>e[1].textContent)).includes('Approximate'),'says Approximate rates when offline');
ok(errs.length===0,'no page errors',errs.join(' | '));
console.log('\n'+passes+' passed, '+fails+' failed');await b.close();process.exit(fails?1:0);})();
