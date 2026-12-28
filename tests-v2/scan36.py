"""Additional evaluation, created after the classifier and parser were frozen."""
from PIL import Image, ImageDraw, ImageFont,ImageFilter
from concurrent.futures import ThreadPoolExecutor
import io,os,json,subprocess
def trial(i):
 labels=[
 ['Vendor Name','Invoice No','Dated','Taxable Value','GST Total','Gross Value'],
 ['Trading Name','Invoice ID','Bill Date','Net Value','Tax Total','Total Amount'],
 ['Sold by','Bill Number','Issued on','Taxable Amount','Tax Amount','Amount Due'],
 ['Store Name','Invoice Reference','Invoice Date','Subtotal','Total GST','Invoice value'],
 ['Supplier Name','Invoice Ref','Invoice Date','Base Amount','GST Amount','Net Payable'],
 ['Issued by','Document ID','Date issued','Before Tax','Total Tax','Grand Total'],
 ][i%6]
 values=['Northwind Print Works','PR-'+str(4036+i),'28-12-2026',str(4500+50*i),str(810+9*i),str(5310+59*i)]
 im=Image.new('L',(1100,580),249)
 d=ImageDraw.Draw(im)
 font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf',22+i%6)
 for n,(label,v) in enumerate(zip(labels,values)):
  d.text((42,42+80*n),label+[': ','   ',' - '][(i//6)%3]+v,font=font,fill=22)
 im=im.rotate((i%5-2)*1.15,fillcolor=249).filter(ImageFilter.GaussianBlur((i%4)*.3))
 stream=io.BytesIO();im.save(stream,format='JPEG',quality=65)
 text=subprocess.check_output(['tesseract','stdin','stdout','--psm','6'],input=stream.getvalue(),env={**os.environ,'OMP_THREAD_LIMIT':'1'}).decode()
 return {'text':text,'expected':dict(zip(['supplier','number','date','subtotal','tax','total'],values))}
with ThreadPoolExecutor(3) as pool:print(json.dumps(list(pool.map(trial,range(36))),indent=2))
