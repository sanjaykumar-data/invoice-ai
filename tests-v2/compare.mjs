import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
const folder=process.argv[2]||'web-v2';
const {extract}=await import(pathToFileURL(folder+'/engine.mjs'));
const model=JSON.parse(fs.readFileSync(folder+'/model.json'));
let correct=0,total=0,exact=0;
const misses={};
for(let i=0;i<48;i++){
 const expected={supplier:'Example Paper '+i,number:'X/'+(310+i),date:'12/06/2026',subtotal:'12500',tax:'2250',total:'14750',cgst:'1125',sgst:'1125'};
 const labels=[
 ['Vendor Name','Invoice No.','Invoice Date','Taxable Value','GST Total','Grand Total','CGST @ 9%','SGST @ 9%'],
 ['Seller','Inv No','Bill Date','Sub Total','Tax Amount','Total Payable','CGST','SGST'],
 ['SuppIier','lnvoice No','lnvoice Date','SubtotaI','Total Tax','Grand TotaI','CGST (9%)','SGST (9%)'],
 ['Supplier','Invoice #','Dated','Taxable Amount','Total GST','Net Payable','Central GST','State GST']
 ][i%4];
 const sep=[': ',' - ','  ','\n'][Math.floor(i/4)%4];
 const input=['Bill to: Example Customer','PO Number: PO-58',...Object.entries(expected).map(([k,v],j)=>labels[j]+sep+(j>2?'₹ '+Number(v).toLocaleString('en-IN')+'.00':v))].join('\n');
 const got=extract(input,model);let pass=true;
 for(const [k,v] of Object.entries(expected)){total++;if(got[k]===v)correct++;else{pass=false;misses[k]=(misses[k]||0)+1}}
 if(pass)exact++;
}
console.log(JSON.stringify({correct,total,exact,invoices:48,misses}));
