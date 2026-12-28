import {OAuth2Client} from 'google-auth-library';
import {neon} from '@neondatabase/serverless';
import {randomBytes} from 'node:crypto';
const audience='197875859898-lmgs44p8n6epe7nsahmt82m9jnqcal9k.apps.googleusercontent.com';
const google=new OAuth2Client(audience);
const cookie=(key,value,seconds)=>'__Host-'+key+'='+value+'; HttpOnly; Path=/; Secure; SameSite=Strict; Max-Age='+seconds;
const challengeName=nonce=>'challenge-'+nonce.slice(0,24);
const validNonce=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const origin='https://invoice-ai-v2-neon.vercel.app';
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');
 const reject=(status,code='request_failed')=>{
  if(code!=='request_failed')console.warn('Invoice auth',code);
  return res.status(status).json({error:true,code});
 };
 if(req.method!=='POST'||req.headers.origin!==origin||!req.headers['content-type']?.startsWith('application/json'))return reject(403);
 const {action,credential,account,cursor,id,revision,details}=req.body||{};
 const cookies=req.cookies||{};
 // Each open Google popup must retain its own browser-bound challenge.
 const pending=Object.keys(cookies).filter(k=>/^__Host-challenge-[a-f0-9]{24}$/.test(k));
 const clear=k=>cookie(k.slice(7),'',0);
 if(action==='logout'){
  res.setHeader('Set-Cookie',[cookie('invoice','',0),cookie('challenge','',0),...pending.map(clear)]);
  return res.json({ok:true});
 }
 if(action==='start'){
  const nonce=randomBytes(32).toString('hex');
  const expired=pending.slice(0,Math.max(0,pending.length-7)).map(clear);
  res.setHeader('Set-Cookie',[...expired,cookie(challengeName(nonce),nonce,900)]);
  return res.json({clientId:audience,nonce});
 }
 if(action==='check'){
  const {nonce}=req.body;
  if(!validNonce(nonce)||cookies['__Host-'+challengeName(nonce)]!==nonce)return reject(401,'cookie_unavailable');
  return res.json({ok:true});
 }
 const login=action==='login';
 const token=login?credential:cookies['__Host-invoice'];
 if(!token&&action==='session')return res.json({user:null});
 if(typeof token!=='string'||token.length>3800)return reject(401);
 let claims;
 try{claims=(await google.verifyIdToken({idToken:token,audience})).getPayload()}
 catch(err){
  if(err?.response?.status>=500||['ENOTFOUND','ETIMEDOUT','ECONNRESET','EAI_AGAIN'].includes(err?.code))return reject(503,'provider_unavailable');
  return action==='session'?res.json({user:null}):reject(401,'token_rejected');
 }
 if(!claims?.sub||claims.email_verified!==true||!claims.email||claims.exp<=Date.now()/1000)return reject(401);
 const user={id:'google:'+claims.sub,email:claims.email};
 if(login){
  if(!validNonce(claims.nonce))return reject(401,'challenge_expired');
  const name=challengeName(claims.nonce);
  if(cookies['__Host-'+name]!==claims.nonce)return reject(401,'challenge_expired');
  res.setHeader('Set-Cookie',[cookie('invoice',token,Math.floor(claims.exp-Date.now()/1000)),cookie(name,'',0)]);
  return res.json({user});
 }
 if(action==='session')return res.json({user});
 if(account!==user.id)return reject(403);
 try{
  const sql=neon(process.env.INVOICE_GOOGLE_DB);
  let query;
  if(action==='history'){
   query=sql`SELECT revision,saved_at,details FROM public.invoice_versions WHERE owner_id=${user.id} AND invoice_id=${id} ORDER BY revision DESC LIMIT 10`;
  }else if(action==='list'){
   query=sql`SELECT id,revision,updated_at,details FROM public.invoices WHERE owner_id=${user.id} AND id > ${cursor||'00000000-0000-0000-0000-000000000000'}::uuid ORDER BY id LIMIT 15`;
  }else{
   if(!id||typeof id!=='string')return reject(400);
   const data=JSON.stringify(details);
   if(action==='insert')query=sql`INSERT INTO public.invoices (owner_id,id,details) VALUES (${user.id},${id},${data}::jsonb) RETURNING revision`;
   else if(action==='update')query=sql`UPDATE public.invoices SET details=${data}::jsonb WHERE id=${id} AND owner_id=${user.id} AND revision=${revision} RETURNING revision`;
   else if(action==='delete')query=sql`DELETE FROM public.invoices WHERE id=${id} AND owner_id=${user.id} AND revision=${revision} RETURNING revision`;
   else return reject(400);
  }
  const [,rows]=await sql.transaction([sql`SELECT set_config('invoice.google_sub',${claims.sub},true)`,query]);
  if(action==='list'||action==='history')return res.json(rows);
  if(!rows.length)return reject(409);
  return res.json(rows[0]);
 }catch{return reject(503,'storage_unavailable')}
}
