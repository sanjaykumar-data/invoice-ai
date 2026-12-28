export async function googleRequest(action,params={}){
 const response=await fetch('/api/google',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...params}),cache:'no-store'});
 if(!response.ok){
  const {code}=await response.json().catch(()=>({}));
  const message={cookie_unavailable:'Allow cookies for Invoice AI in this browser, then try again.',
   challenge_expired:'This Google sign-in expired. Start a fresh sign-in below.',
   token_rejected:'Google could not verify this sign-in. Choose your account again.',
   provider_unavailable:'Google verification is temporarily unavailable. Try again shortly.',
   storage_unavailable:'Unable to load your saved invoices. Try again shortly.'}[code];
  throw Error(message||(response.status===409?'Invoice changed. Refresh before editing.':response.status===401?'Sign-in expired. Reload and sign in again.':'Unable to reach your Google workspace.'));
 }
 return response.json();
}
export function googleRecords(user){
 const request=(action,params)=>googleRequest(action,{...params,account:user.id});
 return {
  history:id=>request('history',{id}),
  async list(){
   const result=[];let cursor;
   for(;;){
    const page=await request('list',{cursor});
    result.push(...page);if(page.length<15)break;
    cursor=page.at(-1).id;
   }
   return result.sort((a,b)=>a.updated_at.localeCompare(b.updated_at)).map(({details,id,revision})=>({...details,id,revision}));
  },
  async write(row,remove){
   const {id,revision, ...details}=row;
   return (await request(remove?'delete':revision?'update':'insert',{id,revision,details:remove?undefined:details})).revision;
  }
 };
}
export async function renderGoogle(container,onCredential){
 const {clientId,nonce}=await googleRequest('start');
 await googleRequest('check',{nonce});
 await new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.src='https://accounts.google.com/gsi/client';
  script.onerror=reject;script.onload=resolve;
  document.head.append(script);
 });
 const googleId=window.google.accounts.id;
 googleId.initialize({client_id:clientId,nonce,auto_select:false,callback:({credential})=>onCredential(credential)});
 let width=0;
 function draw(){
  const next=Math.min(360,container.clientWidth);
  if(!next||width===next)return;
  width=next;
  container.replaceChildren();
  googleId.renderButton(container,{theme:'outline',shape:'rectangular',size:'large',text:'continue_with',width});
 }
 const observer=new ResizeObserver(draw);
 draw();
 observer.observe(container);
 // Never reload the page or interrupt someone typing an email code.
 setTimeout(()=>{
  observer.disconnect();
  const button=document.createElement('button');
  button.type='button';button.className='secondary';
  button.textContent='Restart Google sign-in';
  button.onclick=()=>location.reload();
  container.replaceChildren(button);
 }, 900000);
}
