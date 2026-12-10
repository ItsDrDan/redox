#!/usr/bin/env node
/* node tools/check-half3a.js : CHEM 3A half-reactions and the CHEM 3A gating (batch 3, 2026-12-09).
   Dr. Dan's 3A scope (Lecture 31–32 slides 20–23, Ch 17-16 KEY Q1, Q5c): simple single-replacement and combination reactions,
   "You will not need to balance anything with H2O, H+ or OH- ions". This check pulls the game code out of index.html and proves,
   for every HALF3A item, with calculations done here and not by the game:
   1. the overall equation with the original compounds (mol) is balanced, and splitting its ionic compounds into ions and
      cancelling the spectators gives exactly the game's net ionic answer (the "Add the two half-reactions" step);
   2. the oxidation states the game asks for match the ranked rule list (rankSolve), and the electrons transferred
      (game: multiplier × electrons) equal the total rise in oxidation state counted over the whole overall equation;
   3. the agents are whole reactant compounds that contain the element reduced (oxidizing agent) or oxidized (reducing agent);
   4. no half-reaction or answer uses H2O, OH⁻, or H⁺ as a balancing species;
   5. every built step's stored answers agree with the above, and single displacements follow the activity series;
   and for the 3A view: no average or fractional oxidation states, no BrF₄⁻ / VO₂⁺ / LiAlH₄ / MnO₄²⁻, no both-agents
   decompositions, no salt bridge or rechargeable-battery facts, and every added 3A fact has a why-not for every wrong choice.
   Usage: node tools/check-half3a.js */
const fs=require('fs'),vm=require('vm'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const ctx={Math,Number,String,Object,Array,JSON,console,Set,Map,Error,window:{},state:{course:'3A',mode:'half'}};vm.createContext(ctx);
const done=new Set();
function defOf(name){const re=new RegExp('(^|\\n)((?:async )?function '+name+'\\(|(?:const|let|var) (?:[^\\n]*?[,{ ])?'+name+'\\s*=)');const m=re.exec(src);if(!m)throw new Error('cannot find '+name);
 const start=m.index+m[1].length;if(done.has(start))return '';done.add(start);const end=src.slice(start).search(/\n(?=[^\s\]})\[])/);/* bank rows may start with [ */return src.slice(start,end<0?undefined:start+end)}
function load(names){for(const n of names)vm.runInContext(defOf(n),ctx)}
load(['subDigits','superDigits','esc','canon','atoms','charge','signed','plainSpecies','near','gcd','cloneEq','add','totals','conservation','simplify','scaleEq','balanceHalf','reaction','combineHalves','reorder',
 'chem','speciesHTML','equationHTML','cancellationTerm','cancellationHTML','alignedEquations','field','selectField','inputField','fieldsHTML','coeffFields','makeStage','skeletonStage','sideOpts','addStage',
 'OX_RULES','RANK_G1','rankRuleOf','RANK_IONS','rankSolve','rankFits','is3A','OX_NOT_3A','half3A','HALF3A','buildHalf3A','metalSeries3A','halogenSeries',
 'oxQuestions','chartQuestions','identificationMeta','identifyExample','ROLES_NOT_3A','rolesBank','CONCEPT_FACTS','FACTS_NOT_3A','FACT_WHY3A','CONCEPT_FACTS_3A','conceptFacts','OXSETS','modes','COURSES']);
vm.runInContext(src.match(/\nidentifyExample\('[^\n]*/g).join('\n'),ctx);
const g=n=>vm.runInContext(n,ctx);
let fails=0,n=0;const bad=m=>{fails++;console.log('FAIL',m)};
const eqStr=e=>['L','R'].map(s=>Object.entries(e[s]).map(([k,v])=>v+' '+k).join(' + ')).join(' -> ');
const sameEq=(a,b)=>['L','R'].every(s=>{const ka=Object.keys(a[s]).filter(k=>a[s][k]),kb=Object.keys(b[s]).filter(k=>b[s][k]);return ka.length===kb.length&&ka.every(k=>a[s][k]===b[s][k])});

/* independent ion splitter: anion from this list, the cation's charge from neutrality */
const ANIONS=[['SO4',-2],['NO3',-1],['Cl',-1],['Br',-1],['I',-1],['O',-2]];
function parse(f){const out={};const re=/\(([A-Za-z0-9]+)\)(\d*)|([A-Z][a-z]?)(\d*)/g;let m;while((m=re.exec(f))){if(m[1]){const inner=parse(m[1]),k=+(m[2]||1);for(const [e,v] of Object.entries(inner))out[e]=(out[e]||0)+v*k}else out[m[3]]=(out[m[3]]||0)+(+(m[4]||1))}return out}
function ionsOf(f){const at=parse(f),els=Object.keys(at);if(els.length===1)return null;/* free element or diatomic: stays whole */
 if(f==='HCl')return {'H^+':1,'Cl^-':1};
 for(const [an,c] of ANIONS){const u=parse(an);for(let k=1;k<=4;k++){const rest={...at};let ok=true;for(const [e,v] of Object.entries(u)){rest[e]=(rest[e]||0)-v*k;if(rest[e]<0)ok=false;if(!rest[e])delete rest[e]}
  const re=Object.keys(rest);if(ok&&re.length===1){const cat=re[0],nc=rest[cat],z=-(c*k)/nc;if(!Number.isInteger(z)||z<=0)continue;const name=x=>x+(Math.abs(x===cat?z:c)===1?'':Math.abs(x===cat?z:c))+(x===cat?'+':'-');
   const anName=(an==='SO4'?'SO4^2-':an==='NO3'?'NO3^-':an==='O'?'O^2-':an+'^-');return {[cat+'^'+(z===1?'':z)+'+']:nc,[anName]:k}}}}
 throw new Error('cannot split '+f)}
function netIonic(mol){const e={L:{},R:{}};for(const s of ['L','R'])for(const [f,c] of Object.entries(mol[s])){const io=ionsOf(f);if(!io)e[s][f]=(e[s][f]||0)+c;else for(const [i,v] of Object.entries(io))e[s][i]=(e[s][i]||0)+v*c}
 for(const k of Object.keys(e.L))if(e.R[k]){const m=Math.min(e.L[k],e.R[k]);e.L[k]-=m;e.R[k]-=m}
 for(const s of ['L','R'])for(const k of Object.keys(e[s]))if(!e[s][k])delete e[s][k];
 const gg=(a,b)=>b?gg(b,a%b):a,d=[...Object.values(e.L),...Object.values(e.R)].reduce(gg);for(const s of ['L','R'])for(const k of Object.keys(e[s]))e[s][k]/=d;return e}
const canonIon=i=>i.replace(/\^1([+-])$/,'^$1');

const items=g('HALF3A');if(items.length<15)bad('HALF3A should have at least 15 items, has '+items.length);
const types=new Set(items.map(q=>q.type));for(const t of ['Single displacement','Combination'])if(!types.has(t))bad('HALF3A has no '+t+' items');
const series=g('metalSeries3A'),hal=g('halogenSeries').map(x=>x.replace('₂',''));
for(const q0 of items){n++;const q={...q0},tag=eqStr(q.mol);
 const c=g('conservation')(q.mol);if(!c.ok)bad(tag+': overall equation not balanced ('+c.element+')');
 const gg=(a,b)=>b?gg(b,a%b):a;if([...Object.values(q.mol.L),...Object.values(q.mol.R)].reduce(gg)!==1)bad(tag+': overall coefficients not smallest');
 let stages;try{stages=g('buildHalf3A')(q)}catch(e){bad(tag+': buildHalf3A throws '+e.message);continue}
 const game=q.acidFinal,mine=netIonic(q.mol),mineC={L:{},R:{}};for(const s of ['L','R'])for(const [k,v] of Object.entries(mine[s]))mineC[s][g('canon')(canonIon(k))]=v;
 if(!sameEq(game,mineC))bad(tag+': net ionic from splitting the compounds is '+eqStr(mineC)+' but the game answer is '+eqStr(game));
 /* oxidation states by the ranked list */
 for(const r of [q.ox,q.red])for(const [sp,v] of [[r.from,r.before],[r.to,r.after]]){const rs=g('rankSolve')(sp);if(!rs.ok||!g('near')(rs.states[r.el],v))bad(tag+': '+r.el+' in '+sp+' should be '+JSON.stringify(rs.states)+', game says '+v)}
 /* electrons transferred = total rise in oxidation state over the whole overall equation (ranked list on each compound) */
 let up=0,down=0;const tot={};for(const [s,sign] of [['L',-1],['R',1]])for(const [f,co] of Object.entries(q.mol[s])){const rs=g('rankSolve')(f);if(!rs.ok){bad(tag+': ranked list cannot solve '+f);continue}for(const [e,v] of Object.entries(rs.states))tot[e]=(tot[e]||0)+sign*v*rs.at[e]*co}
 for(const v of Object.values(tot)){if(v>0)up+=v;else down-=v}
 if(!(Math.abs(up-down)<1e-9))bad(tag+': electrons lost '+up+' ≠ gained '+down);
 if(q.eTotal!==up)bad(tag+': electrons transferred: game '+q.eTotal+', counted '+up);
 /* agents */
 const R=Object.keys(q.mol.L);if(!R.includes(q.oaMol)||!g('atoms')(q.oaMol)[q.red.el])bad(tag+': oxidizing agent '+q.oaMol+' is not the reactant holding the reduced '+q.red.el);
 if(!R.includes(q.raMol)||!g('atoms')(q.raMol)[q.ox.el])bad(tag+': reducing agent '+q.raMol+' is not the reactant holding the oxidized '+q.ox.el);
 /* no H2O / OH- / added H+ */
 for(const h of [q.oxHalf,q.redHalf])if(h.water.n||h.hydrogen.n)bad(tag+': half-reaction adds H2O or H+');
 for(const e of [game,q.mol])for(const s of ['L','R'])for(const k of Object.keys(e[s]))if(/^(H2O|OH\^-)$/.test(k))bad(tag+': answer contains '+k);
 /* built steps agree */
 const ans=id=>{for(const st of stages)for(const f of st.fields)if(f.id===id)return f.answer};
 if(stages.length!==9)bad(tag+': expected 9 steps, got '+stages.length);
 if(ans('e-total')!==up)bad(tag+': e-total step answer '+ans('e-total'));
 if(ans('oa')!==q.oaMol||ans('ra')!==q.raMol||ans('oxidized')!==q.ox.el||ans('reduced')!==q.red.el)bad(tag+': roles step answers wrong');
 const last=stages[stages.length-1];if(last.equation!==q.mol||last.fields.map(f=>f.answer).join()!==[...Object.values(q.mol.L),...Object.values(q.mol.R)].join())bad(tag+': last step does not ask for the overall equation');
 const addSt=stages[stages.length-2];if(addSt.equation!==q.acidFinal)bad(tag+': add step does not use the net ionic equation');
 for(const st of stages){const t=st.title+st.body+st.hint+st.result+st.diagnostic;if(/undefined|NaN/.test(t))bad(tag+': step text has undefined/NaN in '+st.title)}
 /* activity series: the free element that is oxidized must be higher than the one reduced */
 if(q.type==='Single displacement'){const a=q.ox.el,b=q.red.el==='H'?'H₂':q.red.el;if(series.includes(a)&&series.includes(b)){if(series.indexOf(a)>=series.indexOf(b))bad(tag+': '+a+' is not above '+b+' in the 3A activity series')}else if(hal.includes(q.red.el)&&hal.includes(q.ox.el)){if(hal.indexOf(q.red.el)>=hal.indexOf(q.ox.el))bad(tag+': halogen order wrong')}else bad(tag+': metals not in the 3A list')}
}

/* 3A gating */
ctx.state.course='3A';ctx.state.mode='ox';
const ox3A=[...g('oxQuestions'),...g('chartQuestions')].filter(g('rankFits')).filter(q=>!g('OX_NOT_3A').includes(g('canon')(q.f)));
for(const q of ox3A){n++;if(/average/i.test(q.target||'')||q.f==='Na2S2O3')bad('3A ox item with an average state: '+q.f);
 const r=g('rankSolve')(q.f);for(const v of Object.values(r.states))if(!Number.isInteger(v))bad('3A ox item with a fractional state: '+q.f);
 if(['BrF4^-','VO2^+','LiAlH4','MnO4^2-'].includes(g('canon')(q.f)))bad('above-3A species in the 3A view: '+q.f)}
for(const name of ['Na₂S₂O₃','C₂H₆','C₆H₁₂O₆','BrF₄⁻','VO₂⁺','LiAlH₄','MnO₄²⁻'])if(!g('OX_NOT_3A').includes(g('canon')(name)))bad('OX_NOT_3A is missing '+name);
const roles3A=g('rolesBank')();if(!roles3A.length)bad('3A Identify REDOX bank is empty');
for(const q of roles3A){n++;if(q.type==='Decomposition')bad('3A has a both-agents decomposition: '+q.reactants.join('+'));if(q.ox.from===q.red.from)bad('3A item where one reactant is both agents: '+q.ox.from);
 for(const r of [q.ox,q.red])for(const v of [r.before,r.after])if(!Number.isInteger(v))bad('3A Identify REDOX has a fractional state: '+r.from)}
const facts3A=g('conceptFacts')();
for(const f of facts3A){n++;if(/salt bridge|rechargeable/i.test(f[0]+f[3]))bad('3A fact beyond class: '+f[0])}
for(const f of g('CONCEPT_FACTS_3A')){if(!f[4])bad('3A fact has no why-nots: '+f[0]);else for(const w of f[2])if(!f[4][w])bad('3A fact '+f[0]+' has no why-not for "'+w+'"');if(f[2].includes(f[1]))bad('answer listed as a wrong choice: '+f[0])}
for(const stem of Object.keys(g('FACT_WHY3A')))if(!g('CONCEPT_FACTS').some(f=>f[0]===stem))bad('FACT_WHY3A stem not found: '+stem);
for(const stem of g('FACTS_NOT_3A'))if(!g('CONCEPT_FACTS').some(f=>f[0]===stem))bad('FACTS_NOT_3A stem not found: '+stem);
ctx.state.course='1A';if(g('conceptFacts')().length!==g('CONCEPT_FACTS').length)bad('CHEM 1A concept facts changed');if(g('rolesBank')().length!==g('identificationMeta').length)bad('CHEM 1A Identify REDOX bank changed');
const half=g('modes').find(m=>m.id==='half');if(!half||!half.courses.includes('3A'))bad('Half-Reactions mode is not open to 3A');
for(const id of ['acid','base','cells']){const m=g('modes').find(x=>x.id===id);if(m.courses.includes('3A'))bad(id+' mode should stay out of 3A')}
if(!g('COURSES')['3A'].plan.includes('half'))bad('3A Skill Check Prep has no half-reaction question');
console.log(fails?`${fails} failure(s)`:`OK: ${items.length} CHEM 3A half-reaction items match an independent ion split, ranked oxidation states and electron count; ${ox3A.length} ox, ${roles3A.length} roles and ${facts3A.length} concept items in the 3A view are within 3A`);
process.exit(fails?1:0);
