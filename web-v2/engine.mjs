export const money = n => new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(n||0);
export function num(v){if(v===''||v==null)return null;const s=String(v).replace(/₹|INR|Rs\.?|,/gi,'').trim();return /^-?\d+(\.\d+)?$/.test(s)&&Number.isFinite(+s)?+s:null}
export const round=n=>Math.round((n+Number.EPSILON)*100)/100;
export const fields={supplier:'Supplier',email:'Supplier email',gstin:'GSTIN',number:'Invoice number',date:'Invoice date',due:'Due date',subtotal:'Subtotal',cgst:'CGST',sgst:'SGST',igst:'IGST',tax:'Tax total',total:'Grand total',place:'Place of supply',terms:'Payment terms',phone:'Supplier phone',address:'Supplier address'};
export const tokens=s=>s.toLowerCase().replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(Boolean);
export function features(s){const w=tokens(s);return [...w,...w.slice(1).map((x,i)=>w[i]+'_'+x),...w.flatMap(x=>Array.from({length:Math.max(0,x.length-2)},(_,i)=>'#'+x.slice(i,i+3)))];}
const compiled=new WeakMap();
export function classify(label,model){
 let cached=compiled.get(model);
 if(!cached){cached=new Map();compiled.set(model,cached)}
 if(cached.has(label))return cached.get(label);
 const f=features(label);const scores=Object.entries(model.classes).map(([k,c])=>[k,Math.log(c.n/model.n)+f.reduce((s,t)=>s+Math.log(((c.words[t]||0)+1)/(c.total+model.vocab)),0)]).sort((a,b)=>b[1]-a[1]);const best=scores[0]&&scores[0][1]-scores[1][1]>.65?scores[0][0]:null;if(cached.size<512)cached.set(label,best);return best}
export const blank=()=>({...Object.fromEntries(Object.keys(fields).map(k=>[k,''])),items:[],status:'Review',source:'Manual'});
const commonLabel=/^(supplier(?: name)?|vendor(?: name)?|seller(?: name)?|invoice (?:no\.?|number|id|#|date)|inv (?:no\.?|number)|bill (?:no\.?|number|date)|dated|due date|gstin|grand total|net payable|taxable (?:value|amount)|sub ?total|base amount|total (?:tax|gst|payable)|tax amount|gst total|[csi]gst|amount due|invoice total|central gst|state gst|integrated gst|total)$/i;
function normalizeLabel(s){
 return s.trim().toLowerCase().replace(/\s*\((?:inr|rs\.?|₹)\)$/,'').replace(/\./g,'').replace(/\s+/g,' ').replace(/^lnvoice/,'invoice').replace(/supp[i1]ier/,'supplier')
  .replace(/tota[i1]$/,'total').replace(/([a-z])0(?=[a-z])/g,'$1o')
  .replace(/\s*[(]?\s*@?\s*\d+(?:\.\d+)?\s*%\s*\)?$/,'').trim();
}
function readPair(line,next,model){
 let match=line.match(/^(.{1,50}?)\s*(?:[:=]|\s[-–—~]\s|\s{2,})\s*(.+)$/);
 if(match)return [normalizeLabel(match[1]),match[2].trim(),false];
 const label=normalizeLabel(line.replace(/:$/,''));
 if((commonLabel.test(label)||/^(?:merchant|trading name|store name|sold by|business name|invoice ref|tax invoice #|invoice dt|bill dt|bill id|document no|issued on|date of issue|gst amount|gst charged|tax payable|balance payable|invoice amount|amount payable|amount ex gst|total incl gst|before tax|pre-tax amount|total due|net amount)$/.test(label))&&next&&!commonLabel.test(normalizeLabel(next))&&!next.includes(':'))return [label,next,true];
 match=line.match(/^(.{1,40}?)\s+((?:₹|INR|Rs\.?)?\s*[\d,.]+)$/i);
 if(match&&commonLabel.test(normalizeLabel(match[1])))return [normalizeLabel(match[1]),match[2],false];
 match=line.match(/^((?:invoice|inv|bill)\s*(?:no\.?|number|#|id|date)|due date|gstin)\s+(.+)$/i);
 if(match)return [normalizeLabel(match[1]),match[2],false];
 // When OCR flattens a column gap, only split typed values with a compatible field.
 const typed=line.match(/^([A-Za-z][A-Za-z .#/-]{1,40}?)\s+((?:INR|Rs\.?|₹)?\s*\d[\d,.]*|\d{1,4}[-/]\d{1,2}[-/]\d{1,4})$/i);
 if(typed){
  const name=normalizeLabel(typed[1]), pred=classify(name,model);
  if(/^(?:date|dated)|\bdate\b/.test(name)||['total','tax','subtotal','cgst','sgst','igst','number','date','due'].includes(pred))return [name,typed[2],false];
 }
 const ref=line.match(/^((?:tax\s+)?(?:bill|invoice|document|inv\.?)\s+(?:serial\s+)?(?:number|no\.?|reference|ref\.?|id|#))\s+(\S+)$/i);
 if(ref)return ['invoice number',ref[2],false];
 const firm=line.replace(/name_+\s+/i,'name ').match(/^((?:supplier|vendor|seller|merchant|company|business)(?:\s*name)?|trading name|store name|legal name of supplier|issued by|sold by|from)\s+(.+)$/i);
 if(firm&&!/^(?:gst|tax|phone|address|email|code|registration)/i.test(firm[2]))return ['supplier',firm[2],false];
 return null;
}
export function extract(text,model){
 const out=blank();out.source='Extracted text';
 const lines=text.normalize('NFKC').replace(/[ \t]{2,}(?=(?:invoice date|invoice no\.?|date|due date|GSTIN|CGST|SGST|IGST|grand total)\s*[:=])/gi,'\n').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 let table=false;
 for(let idx=0;idx<lines.length;idx++){
  const line=lines[idx];
  if(/description.*qty.*(?:price|rate).*amount/i.test(line)){table=true;continue}
  const row=line.match(/^(.+?)\s*\|\s*([\d.]+)\s*\|\s*([\d,.]+)\s*\|\s*([\d,.]+)(?:\s*\|\s*(\d+))?$/)
   ||(table&&line.match(/^(.+?)\s+(\d+(?:\.\d+)?)\s+([\d,.]+)\s+([\d,.]+)$/));
  if(row){out.items.push({name:row[1],qty:row[2],rate:row[3],amount:row[4],hsn:row[5]||''});continue}
  const pair=readPair(line,lines[idx+1],model);if(!pair)continue;
  const [label,v,continued]=pair;
  if(/^(?:amount paid|round off|previous balance|reference date|account no|client|consignee|buyer|recipient|customer|bill to|ship to|po\b|order|delivery|purchase|discount|bank)/.test(label))continue;
  const key=/^(issued by|sold by|trading name|store name)$/.test(label)?'supplier':/gstin|gst registration/.test(label)?'gstin':/due.*date|date.*due|deadline|pay by/.test(label)?'due':/date|\bdt\b|issued on/.test(label)?'date':
   /^(?:tax invoice #|invoice ref|document no|bill id)$/.test(label)?'number':
   /(?:ex(?:cl)?\.?|excluding|before|pre[- ]?)\s*(?:gst|tax)$/.test(label)?'subtotal':
   /^(?:total incl gst|invoice amount|amount payable|balance payable)$/.test(label)?'total':
   /^(?:tax payable|gst charged|gst amount)$/.test(label)?'tax':
   /^(?:invoice|inv|bill)\s*(?:#|id|no\.?|number)$/.test(label)?'number':
   /^(?:cgst|sgst|igst)$/.test(label)?label:/^(?:net subtotal|net value|base amount|taxable amount|sub ?total|taxable value|amount before tax)$/.test(label)?'subtotal':
   /^(?:total tax(?: amount)?|tax amount|tax total|total gst|gst total)$/.test(label)?'tax':
   label==='total'?'total':classify(label,model);
  if(!key||key==='other'||out[key]&&!(key==='total'&&/grand total|invoice total/.test(label)))continue;
  if(continued)idx++;
  if(['subtotal','cgst','sgst','igst','tax','total'].includes(key)){
   const n=num(v.replace(/\/-$/,'').trim());if(n!==null)out[key]=String(n)
  }else if(key==='gstin'){if(/^\d{2}[A-Z]{5}\d{4}[A-Z]\wZ[A-Z0-9]$/i.test(v))out[key]=v.toUpperCase()}
  else if(key==='email'){if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))out[key]=v}
  else out[key]=v;
 }
 return out;
}
const clean=v=>String(v??'').trim().replace(/\s+/g,' ').toLowerCase();
function invoiceMonth(value){
 const iso=/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(value);
 const local=/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(value);
 if(!iso&&!local)return 'Undated';
 const [year,month,day]=(iso?iso.slice(1):local.slice(1).reverse()).map(Number);
 if(month<1||month>12||day<1||day>new Date(Date.UTC(year,month,0)).getUTCDate())return 'Undated';
 return year+'-'+String(month).padStart(2,'0');
}
export function audit(inv,others=[]){
 const a=[];const s=num(inv.subtotal),t=num(inv.tax),g=num(inv.total);
 for(const k of ['supplier','number','date','total'])if(!String(inv[k]??'').trim())a.push('Missing '+fields[k]);
 for(const k of ['subtotal','tax','total','cgst','sgst','igst'])if(inv[k]!==''&&(num(inv[k])===null||num(inv[k])<0))a.push('Invalid '+fields[k]);
 if(inv.source==='Extracted text'&&(s===null||t===null))a.push('Check the subtotal and tax against the source document');
 if(s!==null&&t!==null&&g!==null&&Math.abs(round(s+t-g))>.01)a.push('Subtotal + tax differs from grand total');
 if(t!==null&&['cgst','sgst','igst'].some(k=>inv[k]!=='' )&&Math.abs(round(['cgst','sgst','igst'].reduce((v,k)=>v+(num(inv[k])||0),0)-t))>.01)a.push('GST components differ from tax total');
 if(num(inv.igst)>0&&(num(inv.cgst)>0||num(inv.sgst)>0))a.push('Review mixed IGST and CGST/SGST entries');
 if(inv.gstin&&!/^\d{2}[A-Z]{5}\d{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/.test(inv.gstin))a.push('GSTIN format needs review');
 if(inv.number&&others.some(i=>(!inv.id||i.id!==inv.id)&&clean(i.number)===clean(inv.number)&&clean(i.supplier)===clean(inv.supplier)))a.push('Possible duplicate supplier invoice');
 for(const i of inv.items||[]){if([i.qty,i.rate,i.amount].some(v=>num(v)===null||num(v)<0)||Math.abs(round(num(i.qty)*num(i.rate)-num(i.amount)))>.01)a.push('Line item amount needs review: '+i.name)}
 return a;
}
export function gst(sub,rate,inter){if(!Number.isFinite(sub)||!Number.isFinite(rate)||sub<0||rate<0||rate>100)throw Error('Enter valid amount and rate');const tax=round(sub*rate/100),cgst=inter?0:round(tax/2),sgst=inter?0:round(tax-cgst);return {subtotal:String(sub),cgst:String(cgst),sgst:String(sgst),igst:String(inter?tax:0),tax:String(tax),total:String(round(sub+tax))}}
export function csv(rows){const quote=v=>'"'+String(v??'').replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"';const keys=[...Object.keys(fields),'status'];return [keys.map(k=>quote(fields[k]||k)).join(','),...rows.map(r=>keys.map(k=>quote(r[k])).join(','))].join('\r\n')}
export function stats(rows){const suppliers=Object.create(null),months={};let total=0,paid=0;for(const r of rows){const n=num(r.total)||0;total+=n;if(r.status==='Paid')paid+=n;suppliers[r.supplier||'Unknown']=(suppliers[r.supplier||'Unknown']||0)+n;const m=invoiceMonth(String(r.date||'').trim());months[m]=(months[m]||0)+n}return{total,paid,due:total-paid,suppliers,months}}
