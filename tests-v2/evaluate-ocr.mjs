import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {extract} from '../web-v2/engine.mjs';
const data=JSON.parse(execFileSync('python',['tests-v2/ocr-smoke.py'],{encoding:'utf8'}));
const model=JSON.parse(fs.readFileSync('web-v2/model.json'));let correct=0,total=0,exact=0,errors=[];
for(const {text,expected} of data){const r=extract(text,model);let ok=true;for(const k of Object.keys(expected)){total++;if(r[k]===expected[k])correct++;else{errors.push({field:k,expected:expected[k],actual:r[k]});ok=false}}if(ok)exact++}
const result={images:data.length,correctFields:correct,totalFields:total,fieldAccuracy:correct/total,exactInvoices:exact,limitations:'Tesseract desktop OCR on synthetic printed images with small rotations; not browser OCR or independent real invoice data.',errors};console.log(result);fs.writeFileSync('tests-v2/ocr-results.json',JSON.stringify(result,null,2));
