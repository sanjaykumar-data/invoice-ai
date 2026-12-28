import assert from 'node:assert/strict';
import {records} from '../web-v2/records.mjs';
let calls=[],result=[];
const table=new Proxy({}, {get(_,k){
 if(k==='then')return resolve=>resolve({data:result});
 return (...args)=>{calls.push([k,...args]);return table};
}});
const db=records({from:()=>table},'example');
result=[{id:'one',revision:1}];
assert.equal(await db.write({id:'one',supplier:'Example'}),1);
assert.deepEqual(calls[0],['insert',{id:'one',details:{supplier:'Example',_expectedOwner:'example'}}]);
calls=[];result=[];
await assert.rejects(db.write({id:'one',revision:2},true),/changed/);
assert.deepEqual(calls.slice(1,4),[['eq','owner_id','example'],['eq','id','one'],['eq','revision',2]]);
assert.deepEqual(await db.list(),[]);
console.log('Cloud query and stale revision checks passed');

await assert.rejects(db.write({id:'one'},true),/Refresh/);
calls=[];result=[{revision:3}];
assert.equal(await db.write({id:'one',revision:2,total:'250'}),3);
assert.deepEqual(calls.slice(1,4),[['eq','owner_id','example'],['eq','id','one'],['eq','revision',2]]);
