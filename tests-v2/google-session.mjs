// Node 22.15+. Substitute only the provider and database for offline route tests.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const mocks={
 'google-auth-library':`export class OAuth2Client {
   async verifyIdToken({idToken}){
    if(idToken==='invalid')throw Error();
    return {getPayload:()=>({sub:'synthetic',email:'a@example.org',email_verified:true,
      nonce:idToken,exp:Date.now()/1000+600})};
   }
 }`,
 '@neondatabase/serverless':'export function neon(){throw Error("Offline")}'
};
const hook=registerHooks({resolve(s,c,next){
 if(Object.hasOwn(mocks,s))return {shortCircuit:true,url:'data:text/javascript,'+encodeURIComponent(mocks[s])};
 return next(s,c);
}});
const {default:handler}=await import('../api/google.mjs');
hook.deregister();
const cookies={};
async function request(action,params={},origin='https://invoice-ai-v2-neon.vercel.app'){
 const res={statusCode:200,status(n){this.statusCode=n;return this},json(body){this.body=body},
 setHeader(name,values){
  if(name!=='Set-Cookie')return;
  for(const item of [values].flat()){
   const [key,val]=item.split(';')[0].split('=');
   if(val)cookies[key]=val;else delete cookies[key];
  }
 }};
 await handler({method:'POST',headers:{origin,'content-type':'application/json'},body:{action,...params},cookies:{...cookies}},res);
 return res;
}
const start=async()=> (await request('start')).body.nonce;
const a=await start(),b=await start();
assert.notEqual(a,b);
for(const nonce of [a,b])assert.equal((await request('check',{nonce})).body.ok,true);
assert.equal((await request('login',{credential:a})).body.user.id,'google:synthetic');
assert.equal((await request('session')).body.user.id,'google:synthetic');
assert.equal((await request('login',{credential:a})).body.code,'challenge_expired');
assert.equal((await request('login',{credential:b})).statusCode,200);
assert.equal((await request('login',{credential:'invalid'})).body.code,'token_rejected');
for(const action of ['list','insert','update','history','delete']){
 assert.equal((await request(action,{account:'google:different'})).statusCode,403);
}
const pending=await start();
await request('logout');
assert.equal((await request('session')).body.user,null);
assert.equal((await request('check',{nonce:pending})).body.code,'cookie_unavailable');
assert.equal((await request('login',{credential:pending})).statusCode,401);
assert.equal((await request('start',{},'https://example.org')).statusCode,403);
for(let i=0;i<12;i++)await start();
assert.equal(Object.keys(cookies).length,8);
console.log('Passed concurrent tabs, session, consumed/expired challenge, sign-out, provider failure, origin and cookie limit checks.');
