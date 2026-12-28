export function records(client,user){
 const table=()=>client.from('invoices');
 const unwrap=({data,error})=>{if(error||!data)throw Error('Unable to sync. Check your connection and sign in again.');return data};
 const unpack=({id,revision,details})=>({...details,id,revision});
 return {
  async history(id){
   return unwrap(await client.from('invoice_versions').select('revision,saved_at,details').eq('owner_id',user).eq('invoice_id',id).order('revision',{ascending:false}).limit(10));
  },
  async list(){
   const all=[];let cursor;
   for(;;){
    let query=table().select('id,revision,details,updated_at').eq('owner_id',user).order('id').limit(200);
    if(cursor)query=query.gt('id',cursor);
    const batch=unwrap(await query);all.push(...batch);
    if(!batch.length)break;
    cursor=batch.at(-1).id;
    if(batch.length<200)break;
   }
   return all.sort((a,b)=>a.updated_at.localeCompare(b.updated_at)).map(unpack);
  },
  async write(row,remove=false){
   const {id,revision,...details}=row;
   if(remove&&!revision)throw Error('Refresh before deleting an invoice.');
   const query=revision?(remove?table().delete():table().update({details})).eq('owner_id',user).eq('id',id).eq('revision',revision):table().insert({id,details:{...details,_expectedOwner:user}});
   const result=unwrap(await query.select('id,revision'));
   if(result.length!==1)throw Error('This invoice changed on another device. Refresh before editing.');
   return result[0].revision;
  }
 };
}
