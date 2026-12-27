import fs from 'node:fs';
import {resolve} from 'node:path';
const root=resolve(process.argv[2]||'web-v2');
const {extract}=await import(root+'/engine.mjs');
const model=JSON.parse(fs.readFileSync(root+'/model.json'));
const forms=[
 ['Merchant','Invoice Ref.','Issued on','Amount ex GST','GST charged','Total incl. GST'],
 ['Business name','Tax invoice #','Date of issue','Before tax','GST amount','Amount payable'],
 ['Sold by','Inv. No.','Invoice dt','Subtotal (INR)','Tax payable','Invoice amount'],
 ['Supplier','Bill ID','Bill dt.','Pre-tax amount','GST total','Balance payable'],
 ['Supplier name','Invoice number','Invoice date','Net amount','Total GST','Grand total'],
 ['Vendor','Document no.','Dated','Taxable value','Tax amount','Total due']
];
let hits=0,exact=0,fields=0,misses={};
for(let i=0;i<120;i++){
 const expected={supplier:'Fictional Paper '+i,number:'AP-'+(220+i),date:'2026-11-'+String(i%28+1).padStart(2,'0'),subtotal:String(1000+100*i),tax:String(180+i*18),total:String(1180+i*118)};
 const sep=[': ','  ',' = ',' — ','\n'][Math.floor(i/6)%5];
 const lines=Object.values(expected).map((v,j)=>forms[i%6][j]+sep+(j>2?'INR '+Number(v).toLocaleString('en-IN')+'.00':v));
 const actual=extract(['Customer: Other Company','Order ID: 111',...lines,'Amount paid: 0'].join('\n'),model);
 let good=true;
 for(const [k,v] of Object.entries(expected)){fields++;if(actual[k]===v)hits++;else{good=false;misses[k]=(misses[k]||0)+1}}
 if(good)exact++;
}
console.log({hits,fields,exact,invoices:120,misses});
