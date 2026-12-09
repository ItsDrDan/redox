#!/usr/bin/env node
/* node tools/check-mathfmt.js : the OpenStax-style equation pass for Galvanic Cells (shared games/brand/mathfmt.v1.js,
   MF in index.html) changes the look only. It runs the cells generator and the Cell Bench in Node (each needed
   definition is pulled out of index.html on demand), applies the same transforms the page applies (MF.ts on the prompt,
   data sheet, labels, hints and Cell Bench prompts; MF.disp on the worked answer; MF.steps on the Cell Bench answer steps)
   and fails if ddMath.verify finds changed wording or broken tags, a centered line is empty or nested, or a letter that is
   not a variable here (E, n, F, Q, K and the G of ΔG°) is italic, or an element symbol / state label / unit is italic.
   Usage: node tools/check-mathfmt.js */
const fs=require('fs'),vm=require('vm'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const M=require('../../games/brand/mathfmt.v1.js');
const ctx={Math,Number,String,Object,Array,JSON,console,Set,Map,window:{ddMath:M}};vm.createContext(ctx);
const done=new Set();
function defOf(name){const re=new RegExp('(^|\\n)((?:async )?function '+name+'\\(|(?:const|let|var) (?:[^\\n]*?[,{ ])?'+name+'\\s*=)');const m=re.exec(src);if(!m)throw new Error('cannot find '+name);
 const start=m.index+m[1].length;if(done.has(start))throw new Error('loop on '+name);done.add(start);const end=src.slice(start).search(/\n(?=\S)/);return src.slice(start,end<0?undefined:start+end)}
function run(code){for(let i=0;i<200;i++){try{return vm.runInContext(code,ctx)}catch(e){const m=/^(\w+) is not defined/.exec(e.message);if(!(e instanceof ReferenceError||e.name==='ReferenceError')||!m)throw e;vm.runInContext(defOf(m[1]),ctx)}}throw new Error('too many definitions')}
run('state={mode:"cells",course:"1B",quiz:null};');
vm.runInContext(/\nif\(window\.ddMath\)window\.ddMath\.config\([^\n]*/.exec(src)[0],ctx);/* the game's ddMath.config line */
run('esc;MF;MFC;genCell;genCellBench;cellBenchSpec;potTable;cellField;cellSelect;field;sigTol;concText;cIon;cellLcm;r2;cellKind;cellPick;cellWantBench');
const MF=run('MF'),esc=run('esc');
let n=0,fails=0,eqs=0,frs=0,its=0;const bad=m=>{if(fails++<30)console.log('FAIL',m)};
function look(before,after,where){n++;
 const v=M.verify(before,after);if(v.length)bad(where+': '+v.join('; ')+' :: '+String(before).slice(0,160));
 if(/<span class="dd-eq">(?:<span class="dd-nw">)?\s*<\/span>/.test(after))bad(where+': empty centered line');
 {const stack=[];let max=0;for(const t of after.match(/<span\b[^>]*>|<\/span>/g)||[]){if(t[1]==='/')stack.pop();else{stack.push(t.includes('dd-eq'));max=Math.max(max,stack.filter(Boolean).length)}}if(max>1)bad(where+': centered line inside a centered line')}
 if(/<(?:option|select)[^>]*>[^<]*<i class="dd-v"/.test(after))bad(where+': markup inside an option');
 for(const m of after.matchAll(/<i class="dd-v">([^<]*)<\/i>(.?)/g)){its++;if(!['E','n','F','Q','K','G'].includes(m[1]))bad(where+': italic "'+m[1]+'"');if(/[a-z₀-₉⁰-⁹⁺⁻]/.test(m[2]))bad(where+': italic letter inside a symbol: '+after.slice(m.index-10,m.index+40))}
 if(/Δ<i class="dd-v">G<\/i>/.test(after)===false&&/ΔG/.test(before)&&/dd-v/.test(after))bad(where+': ΔG° without italic G');
 eqs+=(after.match(/class="dd-eq"/g)||[]).length;frs+=(after.match(/class="dd-fr"/g)||[]).length}
const DS1='<p class="datasheet"><b>Data sheet:</b> E°cell = E°cathode − E°anode &nbsp;·&nbsp; ΔG° = −nFE° &nbsp;·&nbsp; log K = nE°/0.0592 &nbsp;·&nbsp; E = E° − (0.0592/n) log Q</p>';
look(DS1,MF.ts(DS1),'data sheet');
const PT=(/cells:'(Use the reduction potentials exactly[^']*)'/.exec(src)||[])[1];if(PT)look(PT,MF.ts(PT),'professor tip');else bad('professor tip not found');
for(let i=0;i<4000;i++){const q=run('genCell()');
 look(q.html,MF.ts(q.html),q.kind+' prompt');look(esc(q.hint),MF.ts(esc(q.hint)),q.kind+' hint');
 if(q.why)look(esc(q.why),MF.disp(esc(q.why)),q.kind+' why');
 (q.fields||[]).forEach(f=>{if(f.cell!=='sel')look(f.label,MF.ts(f.label),q.kind+' label')})}
for(let i=0;i<1500;i++){const q=run('genCellBench()'),s=q.bench;
 look(s.apply.prompt,MF.ts(s.apply.prompt),'bench apply prompt');look(s.apply.label,MF.ts(s.apply.label),'bench label');
 const st=s.apply.steps.join(' '),o=MF.steps(s.apply.steps);look(st,o,'bench steps');if(!/dd-eq/.test(o))bad('bench steps: no centered line: '+st);
 s.apply.traps.forEach(t=>look(t.msg,MF.ts(t.msg),'bench trap'));if(q.hint)look(q.hint,MF.ts(q.hint),'bench hint')}
console.log(fails?`❌ ${fails} of ${n} mathfmt checks failed`:`✅ mathfmt: ${n} texts checked (${eqs} centered lines, ${frs} fractions, ${its} italic variables), wording unchanged`);
process.exit(fails?1:0);
