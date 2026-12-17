#!/usr/bin/env node
// Run node secrets_test.js locally. Add --live for an opt-in relay smoke test
// with synthetic names only (requires ws, installed with jsdom).
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var JSDOM = require(path.join(process.cwd(), 'node_modules/jsdom')).JSDOM;

var failures = [];
function check(label, cond, extra) { console.log((cond ? 'ok   ' : 'FAIL ') + label + (cond ? '' : (extra ? '  -> ' + extra : ''))); if (!cond) failures.push(label); }

var html = fs.readFileSync(__dirname + '/index.html', 'utf8');
var dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true });
var w = dom.window, d = w.document, store = {};
Object.defineProperty(w, 'localStorage', { value: { getItem: function (k) { return k in store ? store[k] : null; }, setItem: function (k, v) { store[k] = String(v); }, removeItem: function (k) { delete store[k]; } } });
w.matchMedia = function () { return { matches: false, addListener: function () {}, removeListener: function () {} }; };
w.requestAnimationFrame = function (fn) { return setTimeout(fn, 0); };
w.scrollTo = function () {}; w.alert = function (m) { throw new Error('alert: ' + m); }; w.confirm = function () { return true; };
w.HTMLMediaElement.prototype.play = function () { return Promise.resolve(); }; w.HTMLMediaElement.prototype.pause = function () {};
w.ORB_AI_ENDPOINT = '';

var ctx = dom.getInternalVMContext();
['prompts_v2.js', 'couples_prompts_v2.js', 'couples_prompts_early.js', 'translations_es.js', 'orb-voice.js', 'orb-data.js', 'orb-templates.js',
 'orb-state.js', 'orb-memory.js', 'orb-engine.js', 'orb-observer.js', 'orb-story.js', 'ai_orb.js', 'orb-music.js', 'orb-ui.js'].forEach(function (f) {
  try { vm.runInContext(fs.readFileSync(__dirname + '/' + f, 'utf8'), ctx, { filename: f }); }
  catch (e) { failures.push('LOAD ERROR ' + f + ': ' + e.message); }
});
vm.runInContext('globalThis.__gs = gameState;', ctx);
function vis(id) { return !d.getElementById(id).classList.contains('is-hidden'); }
function q(sel) { return d.querySelector(sel); }
function qa(sel) { return Array.prototype.slice.call(d.querySelectorAll(sel)); }

// ── 1. Theme selectable, checklist renders grouped, flags persist ──
d.getElementById('splashEnterBtn').click();
check('invitation requires adult confirmation', d.getElementById('introContinueBtn').disabled);
d.getElementById('ageConfirmInput').click();
d.getElementById('introContinueBtn').click();
check('prep opens directly after invitation', vis('storyOverlay'));
q('#storyOverlay [data-world=""]').click();
check('Classic skips the prep list', !q('#storyOverlay .story-checklist') && !q('#storyOverlay .story-prop-list'));
const assert=require("node:assert/strict"),live=process.argv.includes("--live");
const sockets=new Map();
class LocalSocket {
  constructor(url) {
    this.readyState=1;
    this.room=url.slice(0,-1);
    var peer=sockets.get(this.room);
    if (!peer) sockets.set(this.room,this);
    else {
      this.peer=peer;peer.peer=this;
      setImmediate(()=>{peer.onmessage({data:"online"});this.onmessage({data:"online"});});
    }
  }
  send(data) {
    if(data==="ping") this.onmessage({data:"pong"});
    else if(this.peer) setImmediate(()=>this.peer.onmessage({data:data}));
  }
  close(){this.readyState=3;}
}
const ws=live?require("ws"):LocalSocket;
function load(win,file){win.eval(fs.readFileSync(file,"utf8"))}
function prepare(win){
  win.TextEncoder=TextEncoder;
  Object.defineProperty(win.crypto,"subtle",{value:crypto.subtle});
  win.WebSocket=live ? class extends ws {constructor(url,protocol){super(url,protocol,{origin:'https://lyrasorb.com'});this.on("error",console.error)}} : LocalSocket;
  win.confirm=()=>true;
  load(win,'night-channel.js');
}
dom.reconfigure({url:'https://lyrasorb.com/play/'});
prepare(w);
for(const f of ['qr.js','orb-threads.js','hold.js','orb-secrets.js'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx)
var last,original=w.qrcode;
w.qrcode=(...args)=>{var o=original(...args),add=o.addData;o.addData=x=>{last=x;add(x)};return o}
async function wait(fn){for(let i=0;i<200;i++){if(fn())return;await new Promise(r=>setTimeout(r,80))}throw Error("Timeout "+fn)}
function click(win,str){let b=Array.from(win.document.querySelectorAll('button')).find(b=>b.textContent===str);assert(b,str);b.click()}
(async()=>{
const sample={line:"Aha",note:"Keeps tickets",truth:"Which ticket would you frame?",dare:"Announce a train departure."};
const owner={};
assert(ctx.OrbThreads.author(owner,sample,1));
assert(!ctx.OrbThreads.author(owner,sample,2));
assert(!ctx.OrbThreads.author(owner,{...sample,truth:"<invalid>?"},2));
assert.deepEqual(Array.from(ctx.OrbThreads.notes(owner)),["Keeps tickets"]);
assert.equal(ctx.OrbThreads.notes({}).length,0);
const trivia=vm.runInContext('MINIGAME_PROMPTS.find(p=>p.minigame==="trivia")',ctx);
assert(trivia.text.includes("?"));
ctx.showFeedbackPanel(trivia);
click(w,"Reveal answer");assert(q("#feedbackPanel").textContent.includes("Uranus"));
ctx.hideFeedbackPanel();
const guest={};
const answer="I thought I knew exactly what I wanted when I walked into the room tonight, but confidence and a mischievous smile.";
assert(ctx.OrbThreads.remember(guest,answer,1));
assert.equal(guest.clues[0].answer,answer);
assert.equal(guest.clues[0].key,"smile");
assert(guest.clues[0].quote.includes("mischievous smile"));
q('[data-world=secret_banquet]').click();q('#storyOverlay .story-footer button').click();
for(let n of ['Alice','Betty','Chris']){q('#playerNameInput').value=n;q('#addPlayerBtn').click()}
const pair=q('.guest-partner');
pair.value='2';pair.onchange();
assert.equal(ctx.__gs.players[1].partner,'Alice');
assert.equal(qa('.guest-partner')[2].options.length,1);
q('.guest-partner').value='';q('.guest-partner').onchange();
assert.equal(ctx.__gs.players[1].partner,null);
assert.equal(q('#hostRole').value,'random');
q('#startGameBtn').click();qa('.arrival-guest').forEach(b=>b.click());q('.arrival-actions .rules-enter-btn').click();
let phones=[];
for(let i=0;i<3;i++){
 last=null;click(w,'Open privately');q('[data-tag=rather_not_say]').click();q('[data-dress-done]').click();
 await wait(()=>last);assert(q('.night-qr svg'));
 let phone=new JSDOM(fs.readFileSync("secret.html","utf8"),{url:last,runScripts:"outside-only",pretendToBeVisual:true}).window;
 prepare(phone);phone.scrollTo=()=>{};
 phone.SpeechRecognition=class {
   start(){phone.capturing=this;}
   stop(){this.onend();}
   abort(){phone.capturing=null;}
 };
 load(phone,'hold.js');load(phone,'answer-phone.js');load(phone,'secret.js');phones.push(phone);
 await wait(()=>q('.night-qr').hidden);
 ctx.nextTurn();assert.equal(ctx.__gs.turnCount,0);assert(q('#feedbackPanel').classList.contains('is-hidden'));
 click(w,'Seal my letter');
}
await wait(()=>phones.every(p=>p.document.title.includes("Lyra") && p.document.querySelector("#letter h1")));
assert.equal(phones[1].document.title,"Betty · Lyra");
assert.equal(new Set(phones.map(p=>p.document.querySelector("#letter h1").textContent)).size,3);
console.log("3 paired with named missions")
const offers=()=>phones.filter(p=>p.document.body.textContent.includes("I accept"));
await wait(()=>offers().length===1);
let first=offers()[0];click(first,'Choose someone else');
await wait(()=>offers().length===1 && offers()[0]!==first);
let boss=offers()[0];click(boss,'I accept');await wait(()=>boss.document.querySelector('select'));
assert.equal(ctx.__gs.players.filter(x=>x.isSeducer).length,1)
console.log("private redraw OK");
assert(!first.document.querySelector('select'));
if (!live) {
  // A non-director cannot take control even if they know a valid round number.
  let idx=phones.indexOf(first);
  let socket=[...sockets.values()][idx];
  for(let n=0;n<12;n++) socket.onmessage({data:JSON.stringify({round:n,action:"truth",actor:"3"})});
  assert.equal(ctx.OrbSecrets.take(),null);
}
q('#toastDismissBtn').click();
boss.document.querySelector('select').value='2';click(boss,'Truth');
await wait(()=>boss.document.body.textContent.includes("Queued"));
ctx.nextTurn();
assert.equal(ctx.__gs.currentPlayer,'Betty');assert.equal(ctx.__gs.lastPrompt.promptType,'truth');
console.log('manual truth OK')
const betty=phones[1];
if(process.env.CHOICE){
  const gs=ctx.__gs;
  ctx.OrbSecrets.closeAnswer();
  gs.turnCount++;
  const obs=ctx.OrbObserver.pick("Betty").prompt;
  gs.lastPrompt=obs;
  ctx.OrbSecrets.listen(obs,"Betty","Choose");
  await wait(()=>betty.document.querySelectorAll("#answer button").length===3);
  assert(!q("#tableTalk .holdMic"));
  betty.document.querySelector("#answer button").click();
  await wait(()=>gs.narrative.observer.people.Betty.answers.style);
  assert.equal(gs.narrative.observer.people.Betty.answers.style,obs._options[0].response.slice(8));
  console.log("one tap saved");process.exit(0);
}
await wait(()=>betty.document.querySelector('#answer textarea'));
assert(phones[0].document.querySelector('#answer').hidden && phones[2].document.querySelector('#answer').hidden);
if(process.env.HOLD){
  const desk=process.env.HOLD==="desk",device=desk?w:betty;
  const calls=[],spoken=[];
  w.fetch=async(url,opts)=>{calls.push(JSON.parse(opts.body));return {ok:true,json:async()=>({line:"Delightful.",note:"Enjoys dancing",truth:"Which rhythm takes you home?",dare:"Conduct a silent tango."})}};
  w.speechSynthesis={getVoices:()=>[],speak:u=>{spoken.push(u.text);setTimeout(()=>u.onend(),10)},cancel:()=>{}};
  w.SpeechSynthesisUtterance=class{constructor(text){this.text=text;}};
  device.SpeechRecognition=class{start(){device.capturing=this}stop(){this.onend()}abort(){}};
  if(desk){
    ctx.OrbSecrets.reset();
    ctx.OrbSecrets.listen(ctx.__gs.lastPrompt,"Betty","What makes you smile?");
  }
  const pointer=type=>device.document.querySelector('.holdMic').dispatchEvent(new device.MouseEvent(type,{button:0}));
  pointer("pointerdown");
  device.capturing.onerror({error:"not-allowed"});
  assert(device.document.querySelector(".holdMic").parentNode.querySelector("details").open);
  assert(device.document.querySelector("[role=alert]").textContent.includes("Allow microphone"));
  pointer("pointerdown");
  device.capturing.onresult({results:[[{transcript:"noise"}]]});
  device.dispatchEvent(new device.Event("blur"));pointer("pointerup");
  assert.equal(calls.length,0);
  pointer("pointerdown");device.capturing.onresult({results:[[{transcript:"I love dancing"}]]});
  assert.equal(calls.length,0);pointer("pointerup");
  await wait(()=>spoken.length);
  assert.equal(calls.length,1);assert.equal(calls[0].answer,"I love dancing");
  assert.equal(spoken[0],"Betty, Delightful.");
  const before=ctx.__gs.turnCount;
  ctx.__gs.turnCount+=3;
  assert(!ctx.OrbSecrets.callback("Alice"));
  assert(calls[0].author && calls[0].notes.length===0);
  const written=ctx.OrbSecrets.callback("Betty").prompt;
  assert.equal(written.text,"{actor}, Which rhythm takes you home?");
  assert(!written._options);
  assert.equal(ctx.OrbSecrets.settle(written,"Betty","answered"),"answered");
  ctx.__gs.turnCount+=4;
  const dare=ctx.OrbSecrets.callback("Betty").prompt;
  assert.equal(dare.text,"{actor}, Conduct a silent tango.");
  assert.equal(ctx.OrbSecrets.settle(dare,"Betty","pass"),"pass");
  ctx.__gs.turnCount=before;
  if(!ctx.__gs.lastPrompt._options)await wait(()=>!ctx.__gs.awaitingResolution||ctx.__gs.turnCount!==before);
  console.log("hold OK",process.env.HOLD);process.exit(0);
}
if(!live){
  const fraud=[...sockets.values()][0];
  for(let n=0;n<12;n++) fraud.onmessage({data:JSON.stringify({round:n,action:"spoken",turn:1,line:"spoof"})});
  assert(!q('#voiceReaction').textContent.includes('spoof'));
}
click(betty,'🎙 Speak');
betty.capturing.onresult({results:[[{transcript:'I love dancing'}]]});
betty.capturing.onend();
assert.equal(betty.document.querySelector('textarea').value,'I love dancing');
click(betty,'Discard');assert.equal(betty.document.querySelector('textarea').value,'');
click(betty,'🎙 Speak');
betty.capturing.onresult({results:[[{transcript:'I love dancing'}]]});
betty.capturing.onend();
assert(!betty.document.querySelector('#letter').textContent.includes('Forget my story'));
const detail=betty.document.querySelector('#answer input[maxlength="72"]');
assert.equal(detail.value,'I love dancing');
detail.value='Dancing under the stars';
click(betty,'Remember tonight');
await wait(()=>betty.document.getElementById('answer').textContent.includes("Clue saved"));
assert(!q('#voiceReaction').textContent.includes('under the stars'));
click(betty,'Simple reply · on this phone');
assert(!q('#voiceReaction').textContent.includes("music"));
var spoken=[];
w.speechSynthesis={getVoices:()=>[{lang:'en-US',localService:true}],speak:u=>spoken.push(u.text),cancel:()=>{}};
w.SpeechSynthesisUtterance=class{constructor(text){this.text=text;}};
click(betty,'Share Lyra’s reply aloud');
await wait(()=>q('#voiceReaction').textContent.includes('Betty, Does the music'));
await wait(()=>betty.document.querySelector('#answer').hidden);
assert.equal(spoken.length,1);
assert(!JSON.stringify(ctx.OrbAI.buildContext('Betty',null)).includes('I love dancing'));
console.log('active phone only, reviewed speech, discard, private preview and table voice OK');
boss.document.querySelector('select').value='2';
click(boss,'Dare');await wait(()=>boss.document.body.textContent.includes('Queued'));
ctx.__gs.followThroughQueue={actor:'Alice'};assert.equal(ctx.OrbSecrets.take(),null);ctx.__gs.followThroughQueue=null;
ctx.__gs.awaitingResolution=false;ctx.nextTurn();assert.equal(ctx.__gs.lastPrompt.promptType,'dare');
if(ctx.__gs.lastPrompt.type!=="group" && !ctx.isSpinnerPrompt(ctx.__gs.lastPrompt)){
  assert(!q("#tableTalk .holdMic"));
  assert(!betty.document.querySelector("#answer .holdMic"));
}
click(boss,'Plot twist');await wait(()=>boss.document.body.textContent.includes('Give someone else'));boss.document.querySelector('select').value='1';
click(boss,'Plot twist');await wait(()=>boss.document.body.textContent.includes('Queued'));
click(boss,'Lyra decides · clear choice');await wait(()=>boss.document.querySelector('#notice').textContent==='Lyra decides.');
assert.equal(ctx.OrbSecrets.take(),null);console.log('dare, priority and cancel OK');
// Trigger a free turn after three completed turns. No participant has to answer.
ctx.__gs.turnCount=3;
ctx.__gs.awaitingResolution=false;
ctx.__gs.followThroughQueue={actor:"Alice"};
assert.equal(ctx.OrbSecrets.pause(),false);
ctx.__gs.followThroughQueue=null;
ctx.nextTurn();
assert(q("#phoneBreak"));
assert.equal(ctx.__gs.turnCount,3);
await wait(()=>phones.every(p=>p.document.querySelectorAll("fieldset").length===3));
let initial=phones.map(p=>p.document.querySelector("#letter p").textContent);
for(let i=0;i<3;i++){
  const p=phones[i], fields=p.document.querySelectorAll("fieldset");
  fields[0].querySelector("button").click();
  fields[1].querySelectorAll("button")[i===2?0:1].click();
  fields[2].querySelectorAll("button")[0].click();
  click(p,"Send & open my mission");
}
await wait(()=>phones.every(p=>!p.document.querySelector("fieldset")));
assert(phones.every((p,i)=>p.document.querySelector("#letter p").textContent!==initial[i]));
assert(phones.every(p=>p.document.body.textContent.includes("Missions completed · 1")));
assert(!q("#phoneBreak").textContent.includes("Betty"));
assert(phones[0].document.body.textContent.includes("purely for research"));
q("#phoneBreak button").click();
assert.equal(ctx.__gs.turnCount,4);
assert.equal(ctx.__gs.lastPrompt.promptType,"truth");
assert.equal(ctx.OrbSecrets.tablePreference(),"truth");
assert.equal(ctx.OrbAI.buildContext("Betty",null).tablePrefers,"truth");
console.log("simultaneous letters, personalized missions, group vote and context OK");
// Isolate the callback scheduler from automatic turn animations.
ctx.__gs.turnCount=8;
ctx.__gs.followThroughQueue=null;ctx.__gs.postChainBridge=null;ctx.__gs.activeChains={};
assert.equal(ctx.OrbSecrets.callback("Alice"),null);
let branch=ctx.OrbSecrets.callback("Betty");
assert(branch && branch.prompt._options);
assert(ctx.injectPromptText(branch.prompt,"Betty",null).includes('Dancing under the stars'));
assert.equal(ctx.OrbSecrets.settle(branch.prompt,'Betty','observe_right'),'answered');
ctx.__gs.turnCount=9;
assert.equal(ctx.OrbSecrets.callback("Betty"),null);
ctx.__gs.turnCount=12;
let payoff=ctx.OrbSecrets.callback("Betty");
assert(payoff.prompt.text.includes("audience"));
assert.equal(ctx.OrbSecrets.settle(payoff.prompt,"Betty","pass"),"pass");
ctx.__gs.turnCount=16;
assert.equal(ctx.OrbSecrets.callback("Betty"),null);
assert(!JSON.stringify(ctx.OrbAI.buildContext("Betty",null)).includes("under the stars"));
console.log("approved clue, player ownership, branch, delayed payoff and pass OK");
ctx.__gs.chapterIndex=6;ctx.OrbSecrets.stage();
await wait(()=>boss.document.body.textContent.includes('The Last Experiment'));
click(boss,'The Last Experiment');await wait(()=>boss.document.body.textContent.includes('Queued'));
ctx.__gs.awaitingResolution=false;ctx.nextTurn();assert(ctx.__gs.lastPrompt._secretFinal);ctx.recordFeedback("pass");
await wait(()=>phones.every(p=>p.document.body.textContent.includes("night has ended")));
console.log('finale pass & revoke OK');assert.equal(failures.length,0);process.exit(0)
})().catch(e=>{console.error(e);console.log(q('#arrivalOverlay').textContent.slice(0,200));process.exit(1)})
