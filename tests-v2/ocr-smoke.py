from PIL import Image, ImageDraw, ImageFont
import subprocess, tempfile, pathlib, json
from random import Random
rng=Random(20261227)
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',28)
results=[]
with tempfile.TemporaryDirectory() as tmp:
 for i in range(12):
  sub=500+i*25
  expected={'supplier':'Synthetic Office Ltd','number':f'OCR-{100+i}','date':'2026-12-01','subtotal':str(sub),'tax':str(sub*.18).removesuffix('.0'),'total':str(round(sub*1.18,2)).removesuffix('.0')}
  # Keep expected monetary arithmetic consistent to cents.
  expected['tax']=str(round(sub*.18,2)).removesuffix('.0')
  lines=[f"Vendor name: {expected['supplier']}",f"Invoice ID: {expected['number']}",f"Billing date: {expected['date']}",f"Taxable value: {expected['subtotal']}",f"Total GST: {expected['tax']}",f"Amount due: {expected['total']}"]
  im=Image.new('RGB',(950,460),'white');d=ImageDraw.Draw(im)
  for j,line in enumerate(lines):d.text((40,40+j*59),line,font=font,fill='black')
  im=im.rotate(rng.uniform(-1.2,1.2),fillcolor='white');p=pathlib.Path(tmp)/'invoice.png';im.save(p)
  txt=subprocess.check_output(['tesseract',str(p),'stdout','--psm','6'],stderr=subprocess.DEVNULL,text=True)
  results.append({'text':txt,'expected':expected})
 print(json.dumps(results))
