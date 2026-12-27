export const money = n => new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(n||0);
export function num(v){if(v===''||v==null)return null;const s=String(v).replace(/₹|INR|Rs\.?|,/gi,'').trim();return /^-?\d+(\.\d+)?$/.test(s)&&Number.isFinite(+s)?+s:null}
export const round=n=>Math.round((n+Number.EPSILON)*100)/100;
export const fields={supplier:'Supplier',email:'Supplier email',gstin:'GSTIN',number:'Invoice number',date:'Invoice date',due:'Due date',subtotal:'Subtotal',cgst:'CGST',sgst:'SGST',igst:'IGST',tax:'Tax total',total:'Grand total',place:'Place of supply',terms:'Payment terms',phone:'Supplier phone',address:'Supplier address'};
export const tokens=s=>s.toLowerCase().replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(Boolean);
export function features(s){const w=tokens(s);return [...w,...w.slice(1).map((x,i)=>w[i]+'_'+x),...w.flatMap(x=>Array.from({length:Math.max(0,x.length-2)},(_,i)=>'#'+x.slice(i,i+3)))];}
export function classify(label,model){const f=features(label);const scores=Object.entries(model.classes).map(([k,c])=>[k,Math.log(c.n/model.n)+f.reduce((s,t)=>s+Math.log(((c.words[t]||0)+1)/(c.total+model.vocab)),0)]).sort((a,b)=>b[1]-a[1]);return scores[0]&&scores[0][1]-scores[1][1]>.65?scores[0][0]:null}
export const blank=()=>({...Object.fromEntries(Object.keys(fields).map(k=>[k,''])),items:[],status:'Review',source:'Manual'});
export function extract(text,model){
 const out=blank();out.source='Extracted text';
 for(const raw of text.split(/\r?\n/)){const line=raw.trim();if(!line)continue;
  const item=line.match(/^(.+?)\s*\|\s*(\d+)\s*\|\s*([\d,.]+)\s*\|\s*([\d,.]+)(?:\s*\|\s*(\d+))?$/);
  if(item){out.items.push({name:item[1],qty:item[2],rate:item[3],amount:item[4],hsn:item[5]||''});continue}
  const pair=line.match(/^([A-Za-z][A-Za-z 0-9./#()-]{0,38})\s*[:=]\s*(.+)$/) || line.match(/^([A-Za-z][A-Za-z ./#()-]{1,35}?)\s{2,}(.+)$/) || line.match(/^((?:grand total|amount due|invoice total|sub total|subtotal|CGST|SGST|IGST|total tax|tax total))\s+(₹?\s*[\d,.]+)$/i);
  if(!pair)continue;
  const label=pair[1].toLowerCase(); const key=/gstin|gst registration/.test(label)?'gstin':/due.*date|date.*due|deadline|pay by/.test(label)?'due':/date/.test(label)?'date':classify(pair[1],model);if(!key||out[key]||key==='other')continue;
  const v=pair[2].trim();
  if(['subtotal','cgst','sgst','igst','tax','total'].includes(key)){const n=num(v);if(n!==null)out[key]=String(n)}
  else if(key==='gstin'){if(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/i.test(v))out[key]=v.toUpperCase()}
  else if(key==='email'){if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))out[key]=v}
  else out[key]=v;
 }
 return out;
}
export function audit(inv,others=[]){
 const a=[];const s=num(inv.subtotal),t=num(inv.tax),g=num(inv.total);
 for(const k of ['supplier','number','date','total'])if(!String(inv[k]??'').trim())a.push('Missing '+fields[k]);
 for(const k of ['subtotal','tax','total','cgst','sgst','igst'])if(inv[k]!==''&&(num(inv[k])===null||num(inv[k])<0))a.push('Invalid '+fields[k]);
 if(s!==null&&t!==null&&g!==null&&Math.abs(round(s+t-g))>.01)a.push('Subtotal + tax differs from grand total');
 if(t!==null&&['cgst','sgst','igst'].some(k=>inv[k]!=='' )&&Math.abs(round(['cgst','sgst','igst'].reduce((v,k)=>v+(num(inv[k])||0),0)-t))>.01)a.push('GST components differ from tax total');
 if(inv.gstin&&!/^\d{2}[A-Z]{5}\d{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/.test(inv.gstin))a.push('GSTIN format needs review');
 if(inv.number&&others.some(i=>i.id!==inv.id&&i.number.toLowerCase()===inv.number.toLowerCase()&&i.supplier.toLowerCase()===inv.supplier.toLowerCase()))a.push('Possible duplicate supplier invoice');
 for(const i of inv.items||[]){if([i.qty,i.rate,i.amount].some(v=>num(v)===null||num(v)<0)||Math.abs(round(num(i.qty)*num(i.rate)-num(i.amount)))>.01)a.push('Line item amount needs review: '+i.name)}
 return a;
}
export function gst(sub,rate,inter){if(!Number.isFinite(sub)||!Number.isFinite(rate)||sub<0||rate<0||rate>100)throw Error('Enter valid amount and rate');const tax=round(sub*rate/100),cgst=inter?0:round(tax/2),sgst=inter?0:round(tax-cgst);return {subtotal:String(sub),cgst:String(cgst),sgst:String(sgst),igst:String(inter?tax:0),tax:String(tax),total:String(round(sub+tax))}}
export function csv(rows){const quote=v=>'"'+String(v??'').replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"';const keys=[...Object.keys(fields),'status'];return [keys.map(k=>quote(fields[k]||k)).join(','),...rows.map(r=>keys.map(k=>quote(r[k])).join(','))].join('\r\n')}
export function stats(rows){const suppliers={},months={};let total=0,paid=0;for(const r of rows){const n=num(r.total)||0;total+=n;if(r.status==='Paid')paid+=n;suppliers[r.supplier||'Unknown']=(suppliers[r.supplier||'Unknown']||0)+n;const m=/^\d{4}-\d\d/.exec(r.date)?.[0]||'Undated';months[m]=(months[m]||0)+n}return{total,paid,due:total-paid,suppliers,months}}
