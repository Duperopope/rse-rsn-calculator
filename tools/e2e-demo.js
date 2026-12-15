'use strict';
const assert = require('node:assert/strict');
const {spawn} = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const puppeteer = require('puppeteer-core');
const axe = require('axe-core');
const base='http://127.0.0.1:3101';
const output=process.env.FIMO_DEMO_ARTIFACTS || fs.mkdtempSync(path.join(os.tmpdir(),'fimo-demo-'));
fs.mkdirSync(output,{recursive:true});
const server=spawn(process.execPath,['server.js'],{cwd:path.join(__dirname,'..'),env:{...process.env,PORT:'3101',NODE_ENV:'test'},stdio:'ignore'});
let browser;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function button(page,text){await page.evaluate(text=>{const target=[...document.querySelectorAll('button')].find(el=>el.offsetParent!==null&&el.textContent.trim()===text);if(!target)throw Error('Missing button '+text);target.click();},text);}
async function snapshot(page){return page.evaluate(()=>({local:{...localStorage},session:{...sessionStorage}}));}
async function a11y(page){await page.evaluate(axe.source);const report=await page.evaluate(()=>axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}}));assert.deepEqual(report.violations.filter(v=>['serious','critical'].includes(v.impact)).map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})),[]);}
async function main(){
 for(let i=0;i<80;i++){try{if((await fetch(base+'/api/health')).ok)break;}catch{}await wait(100);}
 const chrome=process.env.PUPPETEER_EXECUTABLE_PATH||['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(fs.existsSync);
 browser=await puppeteer.launch({executablePath:chrome,headless:true,args:['--no-sandbox','--disable-setuid-sandbox']});
 for(const width of [320,390,1440]){
  const context=await browser.createBrowserContext(),page=await context.newPage();await page.setViewport({width,height:1000});await page.setBypassCSP(true);
  const errors=[],posts=[];page.on('pageerror',error=>errors.push(error.message));page.on('request',req=>{if(req.method()==='POST')posts.push({url:req.url(),body:req.postData()});});
  await page.goto(base,{waitUntil:'networkidle0'});
  await page.evaluate(()=>{
   localStorage.setItem('rse_jours',JSON.stringify([{date:'2026-02-02',activites:[{debut:'08:00',fin:'09:00',type:'C'}]}]));
   localStorage.setItem('rse_jours2',JSON.stringify([{date:'2026-02-03',activites:[]}]));
   localStorage.setItem('rse_rsn_historique',JSON.stringify([{date:'2026-02-02T12:00:00Z',nom:'PRIVATE_SENTINEL',score:77,infractions:0}]));
   sessionStorage.setItem('fimo_resultat',JSON.stringify({score:77,infractions:[],details_jours:[]}));
  });
  await page.reload({waitUntil:'networkidle0'});
  await page.click('[aria-label="Modifier les paramètres"]');await button(page,'CSV');
  await page.type('textarea','PRIVATE_UNSAVED_CSV');
  const before=await snapshot(page);
  await page.$eval('a[href="#demo"]',el=>el.focus());await page.keyboard.press('Enter');
  await page.waitForSelector('input[name="demo-pause"]');
  assert.equal(posts.length,0,'No calculation before visitor action');assert.deepEqual(await snapshot(page),before);
  assert.equal(await page.evaluate(()=>document.activeElement.tagName),'H1');
  assert.equal(await page.$('[role="dialog"]'),null);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await a11y(page);
  const first=page.waitForResponse(response=>response.url().endsWith('/api/analyze')&&response.request().method()==='POST');
  await button(page,'Calculer cet exemple');const firstData=await (await first).json();
  await page.waitForFunction(()=>document.querySelector('#demo-step2')?.textContent.includes('a calculé'));
  assert.equal(firstData.details_jours[0].conduite_min,450);assert.equal(firstData.details_jours[0].pause_min,30);assert(firstData.infractions.length>0);
  assert(await page.evaluate(()=>document.body.innerText.includes('7 h 30')&&document.body.innerText.includes('30 min')));
  await page.screenshot({path:path.join(output,`essai-${width}-30.png`),fullPage:true});
  await button(page,'Essayer avec 45 minutes');const second=page.waitForResponse(response=>response.url().endsWith('/api/analyze')&&response.request().method()==='POST');
  await button(page,'Calculer cet exemple');const secondData=await (await second).json();
  await page.waitForFunction(()=>document.querySelector('#demo-step2')?.textContent.includes('a calculé'));
  assert.equal(secondData.details_jours[0].conduite_min,450);assert.equal(secondData.details_jours[0].pause_min,45);assert.equal(secondData.infractions.length,0);
  assert.equal(posts.length,2);for(const post of posts){const payload=JSON.parse(post.body);assert.equal(payload.typeService,'MARCHANDISES');assert.equal(payload.pays,'FR');assert.equal(payload.equipage,'solo');assert(!post.body.includes('PRIVATE'));assert(payload.csv.startsWith('2026-01-12;'));}
  assert.deepEqual(await snapshot(page),before,'Real drafts, history and last result preserved');
  await a11y(page);await page.screenshot({path:path.join(output,`essai-${width}-45.png`),fullPage:true});
  await button(page,'Comprendre le bilan détaillé');await page.waitForSelector('#demo-details');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await a11y(page);
  await button(page,'Recommencer l’essai');assert.equal(await page.$eval('input[value="30"]',el=>el.checked),true);assert.equal(await page.$('#demo-details'),null);
  await page.evaluate(()=>[...document.querySelectorAll('a[href="#saisie"]')].find(el=>el.offsetParent!==null).click());await page.waitForSelector('textarea',{visible:true});assert.equal(await page.$eval('textarea',el=>el.value),'PRIVATE_UNSAVED_CSV');assert.deepEqual(await snapshot(page),before);
  await page.goto(base+'/#demo',{waitUntil:'networkidle0'});assert.equal(posts.length,2,'Shared URL never starts a calculation');assert.deepEqual(await snapshot(page),before);
  if(width===390){
   await page.setRequestInterception(true);const fail=req=>req.url().endsWith('/api/analyze')?req.respond({status:503,contentType:'application/json',body:JSON.stringify({error:'Serveur momentanément indisponible.'})}):req.continue();page.on('request',fail);
   await button(page,'Calculer cet exemple');await page.waitForSelector('[role="alert"]');assert(await page.evaluate(()=>document.body.innerText.includes('réessayer')));assert.deepEqual(await snapshot(page),before);page.off('request',fail);await page.setRequestInterception(false);
  }
  assert.deepEqual(errors,[]);await context.close();console.log(`✓ Essai guidé ${width}px : calcul réel 30/45, isolation, clavier, accessibilité, retour et URL directe`);
 }
 console.log('Preuves : '+output);
}
const watchdog=setTimeout(()=>{server.kill();process.exit(2);},120000);
main().catch(error=>{console.error(error);process.exitCode=1;}).finally(async()=>{clearTimeout(watchdog);await browser?.close();server.kill();});
