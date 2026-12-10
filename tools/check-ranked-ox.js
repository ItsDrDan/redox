#!/usr/bin/env node
/* node tools/check-ranked-ox.js : CHEM 3A oxidation numbers follow Dr. Dan's ranked rule list
   (Lecture 31–32, slide 13: "Follow the first applicable rule and ignore later conflicting rules").
   rankSolve() in index.html walks that list. This check pulls it out of index.html and proves:
   1. every Oxidation Numbers item (single atom and full chart) gets its stored answer from the ranked list,
      except LiAlH₄, the only item the list cannot solve, which the 3A filter (rankFits) must drop;
   2. every species in Identify REDOX and every REDOX Concepts oxidation-number set matches too;
   3. each worked answer (rankWhy) ends on the stored value, and its Rule 3 arithmetic adds up;
   4. the 3A rules card, hints and mistake catchers never name "peroxide" or "hydride" exceptions.
   Usage: node tools/check-ranked-ox.js */
const fs=require('fs'),vm=require('vm'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const ctx={Math,Number,String,Object,Array,JSON,console,Set,Map,window:{}};vm.createContext(ctx);
const done=new Set();
function defOf(name){const re=new RegExp('(^|\\n)((?:async )?function '+name+'\\(|(?:const|let|var) (?:[^\\n]*?[,{ ])?'+name+'\\s*=)');const m=re.exec(src);if(!m)throw new Error('cannot find '+name);
 const start=m.index+m[1].length;if(done.has(start))return '';done.add(start);const end=src.slice(start).search(/\n(?=[^\s\]})])/);return src.slice(start,end<0?undefined:start+end)}
function load(names){for(const n of names)vm.runInContext(defOf(n),ctx)}
load(['subDigits','superDigits','esc','canon','atoms','charge','signed','plainSpecies','near','gcd','OX_RULES','RANK_G1','rankRuleOf','RANK_IONS','rankSolve','rankFits','rankNum','rankStepText','rankWhy','rankHint','rankChartHint','RANK_SHORT','SLIPS3A','PROF_TIPS3A','oxQuestions','chartQuestions','identificationMeta','identifyExample','reaction','identificationStates','OXSETS']);
vm.runInContext(src.match(/\nidentifyExample\('[^\n]*/g).join('\n'),ctx);
const g=n=>vm.runInContext(n,ctx);
let fails=0,n=0;const bad=m=>{fails++;console.log('FAIL',m)};
const NOT_3A=['LiAlH₄','LiAlH4'];
for(const q of [...g('oxQuestions'),...g('chartQuestions')]){n++;const fits=g('rankFits')(q);
 if(NOT_3A.includes(q.f)){if(fits)bad(q.f+' should not fit the ranked list');continue}
 if(!fits){bad(q.f+(q.target?' '+q.target:'')+': ranked list does not give the stored answer');continue}
 const r=g('rankSolve')(q.f),why=g('rankWhy')(q.f);
 for(const s of r.steps)if(s.rule===3){let sum=0;for(const k of r.els)sum+=r.states[k]*r.at[k];if(Math.abs(sum-r.ch)>1e-9)bad(q.f+': Rule 3 arithmetic does not add up')}
 const want=q.states?Object.entries(q.states):[[String(q.target).split(' ')[0],Number(q.ans)]];
 for(const [el,v] of want){const re=new RegExp('\\b'+el+' = '+g('signed')(v).replace('+','\\+')+'\\b');if(!re.test(why))bad(q.f+': worked answer never says '+el+' = '+g('signed')(v)+' :: '+why)}
 const h=q.states?g('rankChartHint')(q.f):g('rankHint')(q.f,String(q.target).split(' ')[0]);if(!h||/undefined|NaN/.test(h+why))bad(q.f+': bad hint/why text')}
const idm=g('identificationMeta'),ids=g('identificationStates');
for(const q of idm)for(const sp of new Set([...q.reactants,...q.products])){n++;const want=ids(sp,q),r=g('rankSolve')(sp);if(!r.ok||Object.entries(want).some(([e,v])=>!g('near')(r.states[e],v)))bad('Identify REDOX '+sp+': ranked list gives '+JSON.stringify(r.states)+', game uses '+JSON.stringify(want))}
for(const [el,list] of Object.entries(g('OXSETS')))for(const [f,v] of list){n++;const r=g('rankSolve')(f);if(!r.ok||!g('near')(r.states[el],v))bad('Concepts '+f+': ranked list gives '+JSON.stringify(r.states)+', game uses '+el+' = '+v)}
const kept=[...g('oxQuestions'),...g('chartQuestions')].filter(g('rankFits')).length,all=g('oxQuestions').length+g('chartQuestions').length;
if(all-kept!==2)bad('3A filter should drop exactly the two LiAlH₄ items; it drops '+(all-kept));
const card=/if\(state\.mode==='ox'&&is3A\(\)\)return `([^\n]*)/.exec(src);if(!card)bad('3A rules card not found');
const texts=[Object.values(g('SLIPS3A')).join(' '),Object.values(g('PROF_TIPS3A')).join(' '),g('RANK_SHORT'),card?card[1]:'',g('OX_RULES').flat().join(' ')];
for(const t of texts)if(/peroxide|hydride/i.test(t))bad('3A text names a peroxide/hydride exception: '+t.slice(0,120));
if(g('OX_RULES').length!==8)bad('the ranked list should have 8 rules');
console.log(fails?`${fails} failure(s)`:`OK: ${n} species/items follow the ranked rule list (LiAlH₄ kept out of 3A); 3A text has no peroxide/hydride exceptions`);
process.exit(fails?1:0);
