// Contour lines, drawn only when the sign-in panel changes size.
const canvas=document.querySelector('#wave');
function paint(){
 const w=canvas.clientWidth,h=canvas.clientHeight;
 if(!w||!h)return;
 const scale=Math.min(2,devicePixelRatio);
 canvas.width=w*scale;canvas.height=h*scale;
 const ctx=canvas.getContext('2d');ctx.scale(scale,scale);
 for(let i=0;i<126;i++){
  const t=i/125;
  ctx.beginPath();
  for(let x=-1;x<=w+2;x+=2){
   const u=x/w;
   const bend=Math.sin(u*5.6+t*3.3-1.4)*.18+Math.sin(u*8.2-t*2.1)*.07;
   const y=h*(.32+.64*t+bend-.30*u+.13*Math.cos(t*4.2+u*3));
   ctx.lineTo(x,y);
  }
  ctx.strokeStyle='rgba(255,255,255,'+(.12+.72*Math.pow(1-t,2))+')';
  ctx.lineWidth=.75;ctx.stroke();
 }
}
new ResizeObserver(paint).observe(canvas);
