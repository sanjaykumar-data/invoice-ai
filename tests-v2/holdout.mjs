import fs from 'node:fs';
import {resolve} from 'node:path';
const dir=resolve(process.argv[2]||'web-v2');
const {extract}=await import(dir+'/engine.mjs');
const model=JSON.parse(fs.readFileSync(dir+'/model.json'));
let correct=0,total=0,exact=0,missing=0;
for(const {text,expected} of JSON.parse(fs.readFileSync('tests-v2/holdout.json'))){
 const result=extract(text,model);let good=true;
 for(const [k,v] of Object.entries(expected)){total++;if(result[k]===v)correct++;else{if(!result[k])missing++;good=false}}
 if(good)exact++;
}
console.log({correct,total,missing,exact});
