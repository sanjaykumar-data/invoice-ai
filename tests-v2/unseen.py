"""Out-of-template evaluation, created after the classifier and parser were frozen."""
from PIL import Image, ImageDraw, ImageFont,ImageFilter
from concurrent.futures import ThreadPoolExecutor
import io,os,json,subprocess
def trial(i):
 labels=[
 ['Supplier','Invoice No.','Date','Net Amount','Total GST','Invoice Total'],
 ['Seller name','Invoice serial number','Date of billing','Taxable base','GST levied','Total incl. taxes'],
 ['Vendor','Invoice ID','Issue date','Taxable Amount','Tax amount','Gross payable'],
 ['From','Bill No.','Bill Date','Net Value','Tax Total','Total Amount']
 ][i%4]
 values=['Oak Stationery','PR-'+str(2041+i),'2026-12-04',str(4500+50*i),str(810+9*i),str(5310+59*i)]
 im=Image.new('L',(1100,580),249)
 d=ImageDraw.Draw(im)
 font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',26+i%3)
 for n,(label,v) in enumerate(zip(labels,values)):
  d.text((42,42+80*n),label+[': ','   ',' - '][i//4]+v,font=font,fill=22)
 im=im.rotate((i%5-2)*.68,fillcolor=249).filter(ImageFilter.GaussianBlur((i%4)*.3))
 stream=io.BytesIO();im.save(stream,format='JPEG',quality=75)
 text=subprocess.check_output(['tesseract','stdin','stdout','--psm','6'],input=stream.getvalue(),env={**os.environ,'OMP_THREAD_LIMIT':'1'}).decode()
 return {'text':text,'expected':dict(zip(['supplier','number','date','subtotal','tax','total'],values))}
with ThreadPoolExecutor(3) as pool:print(json.dumps(list(pool.map(trial,range(12))),indent=2))
