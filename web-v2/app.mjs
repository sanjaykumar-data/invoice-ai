import {googleRecords,googleRequest,renderGoogle} from './google.mjs';
import {readPage,pdfText} from './ocr.mjs';
import {records} from './records.mjs';
import {fields,blank,extract,audit,gst,csv,stats,money,num,round} from './engine.mjs';
const $=s=>document.querySelector(s), content=$('#content'), vault=$('#vault'), store='invoice-ai-v2-vault';
const enc=new TextEncoder(),dec=new TextDecoder(),b64=x=>btoa(String.fromCharCode(...new Uint8Array(x))),unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let key=null,salt=null,rows=[],page='overview',draft=blank(),raw='',chat=[],model=null,busy=false,saveQueue=Promise.resolve(),session=0;
const labels={overview:'Overview',scan:'Scan invoice',invoices:'Invoices',audit:'Audit & alerts',analytics:'Analytics',assistant:'Assistant',settings:'Workspace'};
function notify(s){$('#notice').textContent=s}
async function derive(p,s){const base=await crypto.subtle.importKey('raw',enc.encode(p),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt:s,iterations:600000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function encrypt(k,s,data){const iv=crypto.getRandomValues(new Uint8Array(12));const bytes=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},k,enc.encode(JSON.stringify(data))));let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));return {v:1,salt:b64(s),iv:b64(iv),cipher:btoa(binary)}}
let client,account,db,writing=false;
// Send change signals only. Never put invoice details or credentials in browser messages.
const changes=typeof BroadcastChannel==='function'?new BroadcastChannel('invoice-ai-workspace'):null;
function clearWorkspace(){
 db=null;account=null;session++;key=null;salt=null;rows=[];draft=blank();raw='';chat=[];
 content.replaceChildren();notify('');$('.aside-bottom').textContent='';
}
async function checkWorkspace(){
 const remote=db;
 if(!remote)return;
 const current=googleUser?(await googleRequest('session')).user:(await client.auth.getSession()).data?.user;
 if(remote!==db)return;
 if(!current||current.id!==account.id){
  clearWorkspace();
  stalled('Your session ended or the account changed. Reopen your workspace to continue.');
  retry.textContent='Reopen workspace';
  throw Error('Session changed.');
 }
}
function onReturn(){
 if(!db||document.hidden)return;
 checkWorkspace().catch(()=>{if(db)notify('Unable to verify your session. Check your connection.')});
}
document.addEventListener('visibilitychange',onReturn);
window.addEventListener('pageshow',e=>{if(e.persisted)onReturn()});
if(changes)changes.onmessage=({data})=>{
 if(!db||data?.google!==googleUser)return;
 if(data.type==='signed-out'){
  clearWorkspace();
  stalled('Signed out in another tab. Reopen to sign in.');
  retry.textContent='Reopen workspace';
 }else if(data.type==='signed-in')onReturn();
 else if(data.type==='saved')notify('Invoices changed in another tab. Refresh to see the latest records.');
};
async function save(row,remove=false){
 if(!key)throw Error('Workspace locked');
 if(db){
  if(writing)throw Error('Save already in progress');
  writing=true;
  try{
   const remote=db;
   content.inert=true;
   notify(remove?'Deleting invoice…':'Saving invoice…');
   await checkWorkspace();
   if(remote!==db)throw Error('Session changed.');
   const rev=await remote.write(row,remove);
   if(remote!==db)throw Error('Session changed.');
   changes?.postMessage({type:'saved',google:googleUser});
   if(!remove)row.revision=rev;
  }finally{writing=false;content.inert=false}
  return;
 }
 const k=key,s=salt,data=structuredClone(rows);
 saveQueue=saveQueue.catch(()=>{}).then(async()=>localStorage.setItem(store,JSON.stringify(await encrypt(k,s,data))));
 await saveQueue;
}
const authError=message=>$('#vault-error').textContent=message;
function googleFailure(err){
 authError(err instanceof TypeError?'Connection interrupted. Check your network and try again.':err.message);
 const restart=$('#restart-google');
 restart.hidden=false;
 restart.onclick=()=>location.reload();
}
function stored(name){
 try{return localStorage.getItem(name)}catch{return null}
}
function showVault(){
 $('#password').value='';
 $('#local').inert=!client;$('#local').hidden=!stored(store);
 if(!vault.open)vault.showModal();
}
let googleUser=false;
const startup=$('#startup'), retry=$('#startup button');
retry.onclick=()=>location.reload();
let signing=false;
function loading(message){
 document.body.classList.add('checking');
 startup.querySelector('span').textContent=message;
 retry.hidden=true;
 if(vault.open)vault.close();
}
function stalled(message){
 loading(message);
 retry.hidden=false;
}
async function openWorkspace(user,isGoogle){
 const remote=isGoogle?googleRecords(user):records(client,user.id);
 const fetched=await remote.list();
 rows=fetched;db=remote;account=user;googleUser=isGoogle;
 key='cloud';session++;go('overview');
 document.body.classList.remove('checking');
}
async function connect(){
 let user;
 try{
  const identity=await googleRequest('session');
  user=identity?.user;
  if(user)return await openWorkspace(user,true);
  client=(await import('./cloud.mjs')).client;
  const {data,error}=await client.auth.getSession();
  if(error)throw error;
  if(data?.user?.emailVerified){
   user=data.user;
   return await openWorkspace(user,false);
  }
 }catch{
  if(user){stalled('Could not load your invoices. Check your connection.');return}
  authError('Could not check your session. Check your connection or sign in again.');
 }
 showVault();
 document.body.classList.remove('checking');
 submitEmail.disabled=false;$('#local').inert=false;
 const google=$('#google');
 renderGoogle(google,async credential=>{
  if(signing||key)return;
  setSigning(true);
  authError('Checking your Google account…');
  try{
   const result=await googleRequest('login',{credential});
   changes?.postMessage({type:'signed-in',google:true});
   loading('Opening workspace…');
   await openWorkspace(result.user,true);
  }catch(err){
   if(vault.open)googleFailure(err);
   else stalled('Signed in. '+err.message);
  }finally{setSigning(false)}
 }).catch(err=>{
  google.textContent='Google sign-in unavailable.';
  googleFailure(err instanceof Error?err:Error('Google could not load. Check your connection.'));
 });
}
function setSigning(active){
 signing=active;
 submitEmail.disabled=active;
 $('#different').disabled=active;
 $('#google').inert=active;
 $('#local').inert=active;
 mail.readOnly=active||!code.hidden;
 code.readOnly=active;
}
const mail=$('#account-email'), code=$('#otp-code'),submitEmail=$('#email-continue');
function resetEmail(){
 code.hidden=true;code.value='';mail.readOnly=false;
 submitEmail.textContent='Send sign-in code →';
 $('#different').hidden=true;authError('');
}
$('#different').onclick=resetEmail;
submitEmail.onclick=async()=>{
 if(!mail.reportValidity())return;
 if(!code.hidden&&!code.value.trim()){code.focus();return}
 if(signing||key)return;setSigning(true);authError('');
 try{
  if(!client)client=(await import('./cloud.mjs')).client;
  const email=mail.value.trim();
  if(code.hidden){
   const {error}=await client.auth.emailOtp.sendVerificationOtp({email,type:'sign-in'});
   if(error)throw error;
   code.hidden=false;code.readOnly=false;mail.readOnly=true;$('#different').hidden=false;
   submitEmail.textContent='Verify and sign in';code.focus();
   authError('Check your inbox for the code. Check spam if needed.');
  }else{
   const {error}=await client.auth.signIn.emailOtp({email,otp:code.value.trim()});
   if(error)throw error;
   changes?.postMessage({type:'signed-in',google:false});
   code.value='';loading('Opening workspace…');
   const {data}=await client.auth.getSession();
   if(!data?.user?.emailVerified)throw Error();
   await openWorkspace(data.user,false);
  }
 }catch(err){if(!vault.open){stalled('Reconnect to load your workspace.');return}authError(code.hidden?'Unable to send a code. Please retry later.':'Could not verify this code. Request a new one or try again.')}
 finally{setSigning(false)}
};
for(const el of [mail,code])el.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();submitEmail.click()}};

$('#refresh').onclick=async()=>{
 if(!db||writing)return;
 const remote=db,previous=rows;
 try{
  await checkWorkspace();
  if(remote!==db)return;
  const result=await remote.list();
  if(remote!==db||writing||previous!==rows)return;
  rows=result;render();
  const latest=draft.id&&rows.find(r=>r.id===draft.id);
  if(draft.id&&latest?.revision!==draft.revision){
   notify('This draft is out of date. Your changes are still here. Reopen the invoice from Invoices before editing the latest version.');
  }else notify('Invoices refreshed.');
 }
 catch(err){if(remote===db)notify(err.message)}
};
vault.addEventListener('cancel',e=>e.preventDefault());
$('#unlock-form').addEventListener('submit',async e=>{e.preventDefault();const btn=e.submitter;if(!btn||signing||key)return;setSigning(true);btn.disabled=true;try{const p=$('#password').value,existing=localStorage.getItem(store);if(!existing||db||!$('#password').value)return;if(existing){const v=JSON.parse(existing);const s=unb64(v.salt),k=await derive(p,s);const data=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(v.iv)},k,unb64(v.cipher))));if(!Array.isArray(data))throw Error();salt=s;key=k;rows=data}session++;$('#password').value='';vault.close();render()}catch{key=null;$('#vault-error').textContent='Could not unlock or create workspace. Check the passphrase and browser storage.'}finally{btn.disabled=false;setSigning(false)}});
$('#lock').onclick=async()=>{await saveQueue.catch(()=>{});if(writing)return;
 const remote=db;clearWorkspace();if(!remote){resetEmail();showVault();return}
 loading('Signing out…');retry.textContent='Retry sign-out';
 retry.onclick=async()=>{retry.hidden=true;try{const result=googleUser?await googleRequest('logout'):await client.auth.signOut();if(result.error)throw result.error;changes?.postMessage({type:'signed-out',google:googleUser});location.replace(location.origin+'/')}catch{stalled('Sign-out failed. Reconnect and retry before leaving this device.')}};await retry.onclick()};
function syncTheme(){
 const dark=document.body.classList.contains('dark');
 const label=dark?'Switch to light mode':'Switch to dark mode';
 $('#theme').title=label;
 $('#theme').setAttribute('aria-label',label);
 $('#theme').textContent=dark?'☀':'☾';
 document.querySelector('meta[name="theme-color"]').content=dark?'#080808':'#f5f5f5';
}
$('#theme').onclick=()=>{document.body.classList.toggle('dark');syncTheme();try{localStorage.setItem('invoice-ai-theme',document.body.classList.contains('dark')?'dark':'light')}catch{notify('Theme changed for this visit only.')}};
document.body.classList.toggle('dark',stored('invoice-ai-theme')!=='light');syncTheme();
document.addEventListener('click',e=>{const nav=e.target.closest('[data-page]');if(nav&&key&&!writing){if(nav.dataset.page==='scan'&&(nav.closest('header')||nav.closest('#content'))&&(draft.id||raw||draft.items.length||Object.keys(fields).some(k=>draft[k]))){if(!confirm('Start a new invoice and discard this draft?'))return;draft=blank();raw=''}page=nav.dataset.page;notify('');render()}});
function go(p){page=p;render();window.scrollTo(0,0)}
const button=(txt,attrs='',cls='secondary')=>'<button class="'+cls+'" '+attrs+'>'+txt+'</button>';
const empty=(title,sub)=>'<div class="empty"><strong>'+esc(title)+'</strong>'+esc(sub)+'</div>';
function table(data){return data.length?'<div class="table-wrap"><table><thead><tr><th>Invoice</th><th>Supplier</th><th>Date</th><th>Total</th><th>Status</th><th></th></tr></thead><tbody>'+data.map(r=>'<tr><td><strong>'+esc(r.number||'Untitled')+'</strong></td><td>'+esc(r.supplier||'—')+'</td><td>'+esc(r.date||'—')+'</td><td>'+money(num(r.total))+'</td><td><span class="pill '+(r.status==='Review'?'review':'')+'">'+esc(r.status)+'</span></td><td>'+button('Open','data-edit="'+esc(r.id)+'"')+'</td></tr>').join('')+'</tbody></table></div>':empty('No invoices yet','Scan or enter an invoice to get started.')}
function bars(data){const e=Object.entries(data).sort((a,b)=>a[0].localeCompare(b[0]));const max=Math.max(1,...e.map(x=>x[1]));return e.length?e.map(([k,v])=>'<div class="bar-row"><div class="bar-label"><span>'+esc(k)+'</span><strong>'+money(v)+'</strong></div><div class="bar-track"><div class="bar" style="width:'+Math.max(0,v/max*100)+'%"></div></div></div>').join(''):empty('No spending data','Saved invoices will appear here.')}
function overview(){const s=stats(rows),alerts=rows.filter(r=>audit(r,rows).length).length;content.innerHTML='<div class="stats">'+[['Total invoices',rows.length,'Saved records'],['Total spend',money(s.total),'Across all invoices'],['Outstanding',money(s.due),'Unpaid and review'],['Flagged',alerts,'Validation issues']].map(([a,b,c])=>'<button type="button" data-page="'+(a==='Flagged'?'audit':a==='Total spend'?'analytics':'invoices')+'" class="card"><span class="muted">'+a+'</span><strong class="metric">'+b+'</strong><small>'+c+'</small></button>').join('')+'</div><div class="cols"><section class="card"><div class="row"><h2>Monthly spending</h2><span class="muted">INR</span></div>'+bars(s.months)+'</section><section class="card"><div class="row"><h2>Supplier spend</h2></div>'+bars(s.suppliers)+'</section></div><section class="card"><div class="row"><h2>Recent invoices</h2>'+button('View all','data-page="invoices"')+'</div>'+table(rows.slice(-6).reverse())+'</section>'}
function editForm(){const warnings=audit(draft,rows);return '<section class="card"><div class="row"><div><h2>Review invoice details</h2><p class="muted">Confirm extracted values against the original document.</p></div><span class="pill">'+esc(draft.source)+'</span></div>'+(db&&draft.revision>1?'<details id="history"><summary>Version history · Revision '+draft.revision+'</summary><div id="versions"></div></details>':'')+'<form id="invoice-form"><div class="field-grid">'+Object.entries(fields).map(([k,label])=>'<div><label for="f-'+k+'">'+label+'</label><input id="f-'+k+'" data-field="'+k+'" class="'+(draft.source==='Extracted text'&&!draft[k]&&['supplier','number','date','subtotal','tax','total'].includes(k)?'missing':'')+'" value="'+esc(draft[k])+'" maxlength="300"></div>').join('')+'<div><label for="status">Status</label><select id="status" data-field="status">'+['Review','Unpaid','Paid'].map(x=>'<option '+(draft.status===x?'selected':'')+'>'+x+'</option>').join('')+'</select></div></div><div class="row spaced"><h3>Line items</h3>'+button('＋ Add item','id="add-item" type="button"')+'</div><div id="items">'+draft.items.map((i,j)=>'<div class="item-grid">'+[['name','Description'],['qty','Qty'],['rate','Unit price'],['amount','Amount'],['hsn','HSN']].map(([k,l])=>'<input aria-label="'+l+'" placeholder="'+l+'" data-item="'+j+'" data-key="'+k+'" value="'+esc(i[k])+'">').join('')+button('×','type="button" aria-label="Remove item" data-remove="'+j+'"','danger')+'</div>').join('')+'</div><div class="spaced"><h3>Validation checks</h3><div id="warnings">'+(warnings.length?warnings.map(w=>'<div class="alert">'+esc(w)+'</div>').join(''):'<p class="muted">No issues found by the current checks.</p>')+'</div></div><div class="actions"><button class="primary" type="submit">Save invoice</button>'+button('Clear form','id="clear-draft" type="button"')+(draft.id?button('Delete invoice','id="delete" type="button"','danger'):'')+button('Print / PDF','id="print" type="button"')+'</div></form></section>'}
function scan(){content.innerHTML='<div class="cols"><section class="card"><h2>Import a document</h2><p class="muted">PDF, JPG, PNG, WEBP, or plain text. Max 12 MB / 10 PDF pages.</p><div class="drop" id="drop"><strong>Drop your invoice here</strong><div class="pickers"><label for="file">Browse files</label><label for="camera">Use camera</label></div><input type="file" id="file" accept="image/jpeg,image/png,image/webp,application/pdf,text/plain,.txt"><input type="file" id="camera" accept="image/*" capture="environment" aria-label="Capture invoice photo"></div><p class="muted">Images and PDFs are read on your device. Only the invoice details you save go to your account.</p><label for="raw" class="spaced">Recognized or pasted text</label><textarea id="raw" placeholder="Supplier: Example supplier&#10;Invoice number: INV-100&#10;Grand total: 1180">'+esc(raw)+'</textarea><div class="actions spaced">'+button('Extract fields','id="extract"','primary')+'</div><p id="ocr-status" class="muted" role="status"></p></section><section class="card"><h2>GST calculator</h2><p class="muted">Enter the applicable rate yourself. This performs arithmetic, not tax eligibility advice.</p><div class="spaced"><label for="base">Taxable value (₹)</label><input id="base" type="number" min="0" step=".01" value="'+esc(draft.subtotal)+'"></div><div class="spaced"><label for="rate">GST rate (%)</label><input id="rate" type="number" min="0" max="100" step=".01" placeholder="18"></div><div class="spaced"><label for="mode">Tax split</label><select id="mode"><option value="intra">CGST + SGST</option><option value="inter">IGST</option></select></div>'+button('Calculate & apply','id="calculate"','primary')+'</section></div>'+editForm();bindScan()}
function bindScan(){
 const history=$('#history');
 if(history)history.ontoggle=async()=>{
  if(!history.open)return;
  const panel=history.querySelector('#versions');
  panel.textContent='Loading previous edits…';
  try{
   const versions=await db.history(draft.id);
   if(!panel.isConnected)return;
   panel.textContent=versions.length?'Choose a version to review before saving.':'No previous edits available.';
   for(const v of versions){
    const b=document.createElement('button');b.className='secondary';
    b.textContent='Revision '+v.revision+' · '+new Date(v.saved_at).toLocaleString()+' · '+money(num(v.details.total));
    b.onclick=()=>{
     if(writing||!confirm('Replace this draft with the selected revision? Save to confirm changes.'))return;
     draft={...v.details,id:draft.id,revision:draft.revision};raw='';render();notify('Previous version loaded. Review and save to restore.');
    };panel.append(b);
   }
  }catch{panel.textContent='History unavailable. Refresh and try again.'}
 };
 const update=()=>{$('#warnings').innerHTML=audit(draft,rows).map(w=>'<div class="alert">'+esc(w)+'</div>').join('')||'<p class="muted">No issues found by the current checks.</p>'};$('#raw').oninput=e=>raw=e.target.value;$('#invoice-form').oninput=e=>{const d=e.target.dataset;if(d.field){draft[d.field]=e.target.value;if(e.target.value)e.target.classList.remove('missing')}if(d.item!==undefined)draft.items[+d.item][d.key]=e.target.value;update()};$('#add-item').onclick=()=>{draft.items.push({name:'',qty:'',rate:'',amount:'',hsn:''});render()};content.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{draft.items.splice(+b.dataset.remove,1);render()});$('#clear-draft').onclick=()=>{draft=blank();raw='';render()};$('#print').onclick=()=>window.print();$('#invoice-form').onsubmit=async e=>{e.preventDefault();if(writing)return;if(!draft.number.trim()||!draft.supplier.trim()||num(draft.total)===null||num(draft.total)<0){notify('Enter supplier, invoice number and a valid total before saving.');return}const attempt=session,previous=rows;const item={...structuredClone(draft),id:draft.id||crypto.randomUUID()};rows=[...rows.filter(r=>r.id!==item.id),item];try{await save(item);draft=blank();raw='';go('invoices');notify(db?'Invoice saved to your account.':'Invoice saved on this device.')}catch(err){if(attempt!==session)return;rows=previous;notify('Invoice not saved. '+err.message)}};if($('#delete'))$('#delete').onclick=async()=>{if(writing)return;if(!confirm('Delete this invoice and its saved versions?'))return;const attempt=session,previous=rows;rows=rows.filter(r=>r.id!==draft.id);try{await save(draft,true);draft=blank();raw='';go('invoices');notify('Invoice deleted.')}catch(err){if(attempt!==session)return;rows=previous;notify('Delete failed. '+err.message)}};$('#calculate').onclick=()=>{try{if($('#base').value===''||$('#rate').value==='')throw Error('Enter taxable value and rate');Object.assign(draft,gst(+$ ('#base').value,+$('#rate').value,$('#mode').value==='inter'));render();notify('GST calculation applied. Review the source invoice before saving.')}catch(e){notify(e.message)}};$('#extract').onclick=async()=>{const current=session;try{model??=await fetch('./model.json').then(r=>{if(!r.ok)throw Error('Model unavailable');return r.json()});if(current!==session||!key)return;if(!raw.trim()){notify('Paste invoice text first.');return}const result=extract(raw,model);
 if((draft.items.length||Object.keys(fields).some(k=>draft[k]))&&!confirm('Replace the fields in this draft with the new extraction?'))return;
 draft={...result,status:draft.status,id:draft.id,revision:draft.revision};render();notify('Extracted '+Object.keys(fields).filter(k=>draft[k]).length+' of '+Object.keys(fields).length+' fields. Check totals and highlighted fields before saving.')}catch(e){notify('Extraction unavailable: '+e.message)}};for(const id of ['file','camera'])$('#'+id).onchange=e=>{const f=e.target.files[0];if(f)recognize(f)};const drop=$('#drop');drop.ondragover=e=>e.preventDefault();drop.ondrop=e=>{e.preventDefault();if(e.dataTransfer.files[0])recognize(e.dataTransfer.files[0])}}
let ocrLib;
function loadOCR(){return ocrLib??=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='/ocr/tesseract.min.js';s.onload=()=>resolve(window.Tesseract);s.onerror=()=>{ocrLib=null;reject(Error('OCR library could not load'))};document.head.append(s)})}
async function recognize(file){if(busy)return;if(file.size>12*1024*1024){notify('File exceeds 12 MB.');return}busy=true;const current=session,original=draft;const status=s=>{if(current===session&&$('#ocr-status'))$('#ocr-status').textContent=s};let worker;try{status('Reading document…');let text='';const recognizeImage=async img=>{if(!worker){const T=await loadOCR();worker=await T.createWorker('eng',1,{workerPath:location.origin+'/ocr/worker.min.js',corePath:location.origin+'/ocr',langPath:location.origin+'/ocr',logger:m=>status('OCR: '+m.status+' '+Math.round((m.progress||0)*100)+'%')})}return readPage(worker,img)};if(file.type==='text/plain'||/\.txt$/i.test(file.name))text=await file.text();else if(file.type==='application/pdf'||/\.pdf$/i.test(file.name)){const pdfjs=await import('/ocr/pdf.mjs');pdfjs.GlobalWorkerOptions.workerSrc='/ocr/pdf.worker.mjs';const doc=await pdfjs.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise;try{if(doc.numPages>10)throw Error('PDF exceeds 10 pages');for(let i=1;i<=doc.numPages;i++){status('Reading PDF page '+i+' of '+doc.numPages);const p=await doc.getPage(i),t=await p.getTextContent();let part=pdfText(t.items);if(part.trim().length<25||(!/total|invoice|GST|amount/i.test(part)&&part.length<180)){const canvas=document.createElement('canvas'),v=p.getViewport({scale:1.7});if(v.width*v.height>20000000)throw Error('PDF page too large');canvas.width=v.width;canvas.height=v.height;await p.render({canvasContext:canvas.getContext('2d'),viewport:v}).promise;part=await recognizeImage(canvas)}text+=part+'\n'}}finally{await doc.destroy()}}else if(/^image\/(jpeg|png|webp)$/.test(file.type))text=await recognizeImage(file);else throw Error('Unsupported document type');if(current!==session||!key)return;if(!text.trim())throw Error('No readable text detected');
 if(draft!==original){notify('Draft changed. Import the document again.');return}raw=text;if(page==='scan'){
 const canAuto=!draft.id&&!draft.items.length&&!Object.keys(fields).some(k=>draft[k]);
 render();
 if(canAuto)$('#extract').click();
 else notify('Document read. Select Extract fields to replace this draft.');
 }}catch(e){if(current===session)notify('Document could not be read: '+e.message+'. You can paste text or enter details manually.')}finally{if(worker)await worker.terminate();busy=false}}
content.addEventListener('click', e=>{
 const edit=e.target.closest('[data-edit]');
 if(!edit||!key)return;
 const r=rows.find(row=>row.id===edit.dataset.edit);
 if(r){draft=structuredClone(r);raw='';notify('');go('scan')}
});
function invoices(){content.innerHTML='<section class="card"><div class="row"><h2>Invoice library</h2><div class="actions">'+button('Export CSV','id="export"')+button('New invoice','data-page="scan"','primary')+'</div></div><div class="row"><input class="search" id="search" aria-label="Search invoices" placeholder="Search supplier, number or GSTIN"><select id="filter" aria-label="Filter by status" style="max-width:180px"><option value="">All statuses</option><option>Review</option><option>Unpaid</option><option>Paid</option></select></div><div id="results">'+table(rows.slice().reverse())+'</div></section>';const filter=()=>{$('#results').innerHTML=table(rows.filter(r=>(!$('#filter').value||r.status===$('#filter').value)&&[r.supplier,r.number,r.gstin].join(' ').toLowerCase().includes($('#search').value.toLowerCase())).reverse());if(!$('#results table')&&rows.length)$('#results').innerHTML=empty('No matches','Try a different status or search term.')};$('#search').oninput=filter;$('#filter').onchange=filter;$('#export').onclick=()=>download('invoices.csv',csv(rows),'text/csv')}
function audits(){const flagged=rows.flatMap(r=>audit(r,rows).map(w=>({r,w})));content.innerHTML='<section class="card"><div class="row"><h2>Review queue</h2><span class="pill review">'+flagged.length+' flags</span></div><p class="muted">Flags indicate potential discrepancies, not proof of fraud. No automatic emails are sent.</p>'+ (flagged.length?flagged.map(({r,w})=>'<div class="alert"><strong>'+esc(r.number)+' · '+esc(r.supplier)+'</strong><p>'+esc(w)+'</p>'+button('Review','data-edit="'+esc(r.id)+'"')+'</div>').join(''):empty('Nothing to review','Validation flags from saved invoices appear here.'))+'</section>'}
function analytics(){const s=stats(rows);content.innerHTML='<div class="cols"><section class="card"><h2>Monthly spending</h2>'+bars(s.months)+'</section><section class="card"><h2>Supplier spending</h2>'+bars(s.suppliers)+'</section></div><section class="card"><h2>Compare supplier prices</h2><p class="muted">Compare recorded item unit prices, not live quotations.</p><input id="product" placeholder="Enter product description" class="spaced"><div id="comparison"></div></section>';$('#product').oninput=()=>{const q=$('#product').value.trim().toLowerCase();const list=rows.flatMap(r=>r.items.filter(i=>q&&i.name.toLowerCase().includes(q)&&num(i.rate)!==null).map(i=>[r.supplier,i.name,num(i.rate)])).sort((a,b)=>a[2]-b[2]);$('#comparison').innerHTML=list.length?'<div class="table-wrap"><table><tr><th>Supplier</th><th>Item</th><th>Unit price</th></tr>'+list.map(x=>'<tr><td>'+esc(x[0])+'</td><td>'+esc(x[1])+'</td><td>'+money(x[2])+'</td></tr>').join('')+'</table></div>':empty('No matching items','Search line-item descriptions.')}}
function assistant(){content.innerHTML='<section class="card"><h2>Invoice assistant</h2><p class="muted">Local question answering from saved records. Ask about spend, payment status, invoice count, top supplier or audit flags.</p><div class="chat spaced">'+(chat.length?chat.map(m=>'<div class="message '+m.role+'">'+esc(m.text)+'</div>').join(''):empty('Ask about your invoices','Example: Who is my top supplier?'))+'</div><form id="ask" class="actions"><input id="question" required placeholder="Ask about your invoices" style="flex:1;min-width:160px"><button class="primary">Ask</button></form></section>';$('#ask').onsubmit=e=>{e.preventDefault();const q=$('#question').value.trim(),s=stats(rows),l=q.toLowerCase();let a='I can answer questions about total spend, outstanding amounts, paid amounts, invoice count, top supplier and audit flags.';if(/top|largest|highest/.test(l)&&/supplier|vendor/.test(l)){const top=Object.entries(s.suppliers).sort((a,b)=>b[1]-a[1])[0];a=top?top[0]+' leads with '+money(top[1])+'.':'No suppliers yet.'}else if(/unpaid|outstanding|due/.test(l))a='Outstanding recorded amount: '+money(s.due);else if(/paid/.test(l))a='Paid recorded amount: '+money(s.paid);else if(/spend|total amount/.test(l))a='Total recorded spend: '+money(s.total);else if(/count|how many/.test(l))a=rows.length+' saved invoices.';else if(/audit|flag|alert/.test(l))a=rows.reduce((n,r)=>n+audit(r,rows).length,0)+' validation flags.';chat.push({role:'user',text:q},{role:'answer',text:a});render()}}
function download(name,data,type){const url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function settings(){if(db){content.innerHTML='<section class="card"><h2>Cloud workspace</h2><p class="spaced">'+esc(account.email)+'</p><p>Saved invoices sync to this '+(googleUser?'Google':'email')+' account. Use Refresh to load edits from other devices. Exported files contain unencrypted invoice details.</p><div class="actions spaced">'+button('Export all CSV','id="allcsv"')+'</div></section>';$('#allcsv').onclick=()=>download('invoices.csv',csv(rows),'text/csv');return}content.innerHTML='<section class="card"><h2>Private workspace</h2><p class="muted">Encrypted local storage uses AES-GCM and a passphrase-derived key. This is not a shared cloud account. Clearing browser data deletes local records; encrypted backups can be restored with the original passphrase.</p><div class="actions spaced">'+button('Download encrypted backup','id="backup"','primary')+'</div><label for="restore">Restore encrypted backup</label><input id="restore" type="file" accept="application/json,.json"><p class="muted spaced">Restore replaces the current workspace after you unlock the backup. Export your current backup first.</p></section><section class="card"><h2>Extraction model</h2><p id="bench" class="muted">Loading benchmark…</p></section>';$('#backup').onclick=()=>download('invoice-ai-encrypted-backup.json',localStorage.getItem(store),'application/json');$('#restore').onchange=async e=>{try{const f=e.target.files[0];if(!f||f.size>15*1024*1024)throw Error('Invalid backup');const v=JSON.parse(await f.text());if(v.v!==1||typeof v.cipher!=='string'||unb64(v.salt).length!==16||unb64(v.iv).length!==12)throw Error('Invalid backup format');const p=prompt('Enter the backup passphrase to verify it before replacement');if(p===null)return;const k=await derive(p,unb64(v.salt));const data=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(v.iv)},k,unb64(v.cipher))));if(!Array.isArray(data)||!data.every(r=>r&&Object.keys(fields).every(k=>typeof r[k]==='string')&&Array.isArray(r.items)&&typeof r.id==='string'))throw Error('Invalid backup records');if(!confirm('Replace this device’s workspace with the verified backup?'))return;await saveQueue;localStorage.setItem(store,JSON.stringify(v));$('#lock').click()}catch{notify('Backup was not restored. Check the file and passphrase.')}};fetch('./benchmark.json').then(r=>r.json()).then(b=>{if($('#bench'))$('#bench').textContent=Math.round(b.fieldAccuracy*100)+'% field match on '+b.testInvoices+' synthetic clean-text invoices. '+b.limitations}).catch(()=>{})}
function render(){if(!key)return;document.body.dataset.view=page;
$('#lock').textContent=db?'Sign out':'Lock';$('#refresh').hidden=!db;
$('.aside-bottom').textContent=db?account.email:'Private device workspace';
$('#page-title').textContent=labels[page];document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===page));({overview,scan,invoices,audit:audits,analytics,assistant,settings}[page]||overview)();}
const slow=setTimeout(()=>{if(document.body.classList.contains('checking'))retry.hidden=false},12000);
connect().finally(()=>clearTimeout(slow));
