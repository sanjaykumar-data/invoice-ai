// Read one page at a time. Retry low-confidence scans with higher contrast.
export async function readPage(worker,input){
 const bitmap=input instanceof Blob?await createImageBitmap(input):input;
 const {width,height}=bitmap;
 const scale=Math.min(2.5,Math.max(1,1900/width),Math.sqrt(7000000/(width*height)));
 const page=document.createElement('canvas');
 page.width=Math.round(width*scale);page.height=Math.round(height*scale);
 const ctx=page.getContext('2d');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,page.width,page.height);
 ctx.drawImage(bitmap,0,0,page.width,page.height);bitmap.close?.();
 await worker.setParameters({tessedit_pageseg_mode:'6',preserve_interword_spaces:'1'});
 const first=(await worker.recognize(page,{rotateAuto:true})).data;
 const score=r=>r.confidence+Math.min(25,(r.text.match(/invoice|gst|total|date|supplier|vendor|amount/gi)||[]).length*5);
 if(first.confidence>=85&&score(first)>=100)return first.text;
 const alt=document.createElement('canvas');alt.width=page.width;alt.height=page.height;
 const ac=alt.getContext('2d');ac.filter='grayscale(1) contrast(155%)';ac.drawImage(page,0,0);
 await worker.setParameters({tessedit_pageseg_mode:'3'});
 const second=(await worker.recognize(alt,{rotateAuto:true})).data;
 return score(second)>score(first)&&second.text.trim()?second.text:first.text;
}
export function pdfText(items){
 let lastY,previousEnd=0,result='';
 for(const item of items){
  if(!item.str)continue;
  const x=item.transform[4],y=item.transform[5];
  if(lastY!==undefined&&Math.abs(y-lastY)>Math.max(3,item.height*.55))result+='\n';
  else if(result&&!result.endsWith('\n'))result+=x-previousEnd>item.height?'  ':' ';
  result+=item.str;
  previousEnd=x+item.width;lastY=y;
  if(item.hasEOL){result+='\n';lastY=undefined}
 }
 return result;
}
