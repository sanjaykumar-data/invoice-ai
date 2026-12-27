import fs from 'node:fs';
import {features,extract,fields} from '../web-v2/engine.mjs';
const aliases={
 supplier:['supplier details','merchant','sold by','business name','invoiced by','company','vendor details','merchant name','issued by','company name','service provider','supplier','supplier name','vendor','vendor name','seller','seller name','from company','billed by'],
 email:['email','supplier email','vendor email','email address','seller email'],
 gstin:['gstin','supplier gstin','gst number','gst registration number','vendor gstin'],
 number:['invoice reference','billing number','invoice serial','bill id','invoice code number','document no','tax invoice number','invoice serial no','inv ref','bill reference','document id','inv number','invoice code','inv no','tax invoice no','invoice number','invoice no','invoice ref','invoice id','bill number','bill no','document number'],
 date:['issued on','invoice dt','bill dt','dated on','issued date','invoice date','billing date','bill date','issue date','date issued','date of invoice'],
 due:['due date','payment due date','pay by','due on','payment deadline'],
 subtotal:['amount excluding GST','net before tax','subtotal before gst','price excluding tax','pre tax total','amount before tax','pre tax amount','taxable subtotal','subtotal','sub total','net amount','taxable value','taxable amount','net total'],
 cgst:['cgst','central gst','central tax','cgst amount','central goods tax'],
 sgst:['sgst','state gst','state tax','sgst amount','state goods tax'],
 igst:['igst','integrated gst','integrated tax','igst amount','integrated goods tax'],
 tax:['gst charges','tax payable','applicable GST','gst amount','tax charged','gst value','gst payable','combined gst','taxes','goods and services tax','tax total','total tax','total gst','gst total','tax amount','combined tax'],
 total:['invoice amount','amount including gst','full amount payable','gross total','balance payable','total including gst','gross invoice amount','amount payable','grand amount','total incl tax','final payable','net payable','total due','bill total','grand total','invoice total','total payable','amount due','balance due','total amount','final total'],
 place:['place of supply','supply location','supply state','destination state','place supply'],
 terms:['payment terms','credit terms','terms of payment','payment conditions','terms'],
 phone:['phone','telephone','supplier phone','contact number','vendor telephone'],
 address:['address','supplier address','vendor address','registered address','seller address'],
 other:['reference date','transaction id','client name','customer name','due amount paid','previous due','account holder','delivery charges','amount paid','previous balance','round off','discount amount','account no','payment reference','packing charge','freight','shipping cost','order id','po number','order number','bill to','buyer gstin','delivery date','description','quantity','rate','discount','purchase order','customer','buyer','ship to','bank account','currency','reference']
};
const model={classes:{},n:0,vocab:0},vocab=new Set();
for(const [key,labels] of Object.entries(aliases)){let c={n:0,total:0,words:{}};model.classes[key]=c;for(const label of labels){for(const variant of new Set([label,label.replaceAll(' ',''),label.replaceAll('o','0'),label.replaceAll('i','1'),label.replaceAll('l','1'),label.replaceAll('s','5'),label.replaceAll('e','3'),label.replaceAll('a','4'),label.replaceAll('t','7'),label.replaceAll('n','m')])){c.n++;model.n++;for(const t of features(variant)){c.words[t]=(c.words[t]||0)+1;c.total++;vocab.add(t)}}}}model.vocab=vocab.size;
fs.writeFileSync(new URL('../web-v2/model.json',import.meta.url),JSON.stringify(model));
const holdout={supplier:'supplier company',email:'vendor email address',gstin:'seller gstin',number:'invoice reference',date:'invoice issued date',due:'invoice due date',subtotal:'net subtotal',cgst:'central gst amount',sgst:'state gst amount',igst:'integrated gst amount',tax:'total tax amount',total:'grand total amount',place:'state of supply',terms:'invoice payment terms',phone:'supplier telephone',address:'supplier registered address'};
let match=0,all=0,exact=0,per={};
for(let i=0;i<120;i++){const sub=500+i*17,tax=+(sub*.18).toFixed(2),half=+(tax/2).toFixed(2);const expected={supplier:'Fictional Supplier '+i,email:'test'+i+'@example.test',gstin:'33ABCDE1234F1Z5',number:'SYN-'+i,date:'2026-11-01',due:'2026-12-01',subtotal:String(sub),cgst:String(half),sgst:String(+(tax-half).toFixed(2)),igst:'0',tax:String(tax),total:String(+(sub+tax).toFixed(2)),place:'Tamil Nadu',terms:'Net 30',phone:'0000000000',address:'Fictional Road '+i};const input=Object.keys(expected).reverse().map(k=>holdout[k]+': '+expected[k]).join('\n');const actual=extract(input,model);let ok=true;for(const k of Object.keys(expected)){all++;per[k]??={correct:0,total:0};per[k].total++;if(actual[k]===expected[k]){match++;per[k].correct++}else ok=false}if(ok)exact++}
const report={trainingExamples:model.n,testInvoices:120,distinctHeldOutLabelForms:Object.keys(holdout).length,correctFields:match,totalFields:all,fieldAccuracy:match/all,exactInvoiceAccuracy:exact/120,perField:per,limitations:'Synthetic clean text only; repeated held-out label forms, not representative real invoice OCR, no production accuracy claim.'};fs.writeFileSync(new URL('../web-v2/benchmark.json',import.meta.url),JSON.stringify(report,null,2));console.log(report)
