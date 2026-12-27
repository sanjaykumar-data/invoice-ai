import {OAuth2Client} from 'google-auth-library';
import {neon} from '@neondatabase/serverless';
import {randomBytes} from 'node:crypto';
const audience='197875859898-lmgs44p8n6epe7nsahmt82m9jnqcal9k.apps.googleusercontent.com';
const google=new OAuth2Client(audience);
const cookie=(key,value,seconds)=>'__Host-'+key+'='+value+'; HttpOnly; Path=/; Secure; SameSite=Strict; Max-Age='+seconds;
const origin='https://invoice-ai-v2-neon.vercel.app';
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');
 const reject=status=>res.status(status).json({error:true});
 if(req.method!=='POST'||req.headers.origin!==origin||!req.headers['content-type']?.startsWith('application/json'))return reject(403);
 const {action,credential,account,cursor,id,revision,details}=req.body||{};
 const cookies=req.cookies||{};
 if(action==='logout'){
  res.setHeader('Set-Cookie',[cookie('invoice','',0),cookie('challenge','',0)]);
  return res.json({ok:true});
 }
 if(action==='start'){
  const nonce=randomBytes(32).toString('hex');
  res.setHeader('Set-Cookie',cookie('challenge',nonce,900));
  return res.json({clientId:audience,nonce});
 }
 const login=action==='login';
 const token=login?credential:cookies['__Host-invoice'];
 if(!token&&action==='session')return res.json({user:null});
 if(typeof token!=='string'||token.length>3800)return reject(401);
 let claims;
 try{claims=(await google.verifyIdToken({idToken:token,audience})).getPayload()}
 catch{return action==='session'?res.json({user:null}):reject(401)}
 if(!claims?.sub||claims.email_verified!==true||!claims.email||claims.exp<=Date.now()/1000)return reject(401);
 const user={id:'google:'+claims.sub,email:claims.email};
 if(login){
  if(!cookies['__Host-challenge']||claims.nonce!==cookies['__Host-challenge'])return reject(401);
  res.setHeader('Set-Cookie',[cookie('invoice',token,Math.floor(claims.exp-Date.now()/1000)),cookie('challenge','',0)]);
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
 }catch{return reject(503)}
}
