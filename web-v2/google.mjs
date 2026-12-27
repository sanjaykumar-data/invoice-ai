export async function googleRequest(action,params={}){
 const response=await fetch('/api/google',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...params}),cache:'no-store'});
 if(!response.ok)throw Error(response.status===409?'Invoice changed. Refresh before editing.':response.status===401?'Sign-in expired. Reload and sign in again.':'Unable to reach your Google workspace.');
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
export async function renderGoogle(container,report){
 const {clientId,nonce}=await googleRequest('start');
 const script=document.createElement('script');
 script.src='https://accounts.google.com/gsi/client';
 script.onerror=()=>report('Google could not load. You can use an email code instead.');
 script.onload=()=>{
  const googleId=window.google.accounts.id;
  googleId.initialize({client_id:clientId,nonce,auto_select:false,callback:async({credential})=>{
   try{report('Checking your Google account…');await googleRequest('login',{credential});location.replace('/')}
   catch{report('Google sign-in failed. Reload this page and try again.')}
  }});
  googleId.renderButton(container,{theme:'outline',shape:'rectangular',size:'large',text:'continue_with',width:Math.min(360,container.clientWidth)});
 };
 document.head.append(script);
}
