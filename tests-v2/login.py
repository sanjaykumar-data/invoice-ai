"""Run with Python Playwright and Chromium. All network requests intercepted."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import shutil
root=Path(__file__).resolve().parents[1]/'web-v2'
cloud="""let user=null;
export const client={auth:{
getSession:async()=>({data:{user}}),
emailOtp:{sendVerificationOtp:async()=>({})},
signIn:{emailOtp:async({otp})=>otp==='123456'?{user:user={id:'email',email:'a@example.org',emailVerified:true}}:{error:true}},
signOut:async()=>({})},from:()=>({select(){return this},eq(){return this},order(){return this},limit(){return {data:[]}}})}"""
google="""let callback;window.google={accounts:{id:{
 initialize(o){callback=o.callback},
 renderButton(el,o){let b=document.createElement('button');b.id='mock';b.textContent='Test';b.style.width=o.width+'px';b.onclick=()=>callback({credential:'test'});el.append(b)}
}}}"""
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=shutil.which('chromium'))
 for width in [320,390,768,820,1440]:
  errors=[]
  state={'user':None,'rows':[]}
  def handle(r):
   name=r.request.url.split('/')[-1] or 'index.html'
   if name=='google':
    body=r.request.post_data_json
    action=body['action']
    if action=='login' and state.pop('expired',False):
     return r.fulfill(status=401,json={'code':'challenge_expired'})
    if action=='login': state['user']={'id':'g','email':'test@example.org'}
    if action=='logout': state['user']=None
    if action=='list':return r.fulfill(json=state['rows'])
    if action=='insert':
     state['rows'].append(dict(body,revision=1,updated_at='2026-01-01'))
     return r.fulfill(json={'revision':1})
    if action=='update':
     existing=state['rows'][0]
     if body['revision']!=existing['revision']:return r.fulfill(status=409,json={'error':True})
     existing.update(details=body['details'],revision=existing['revision']+1)
     return r.fulfill(json={'revision':existing['revision']})
    if action=='delete':
     state['rows'].clear()
     return r.fulfill(json={'revision':1})
    return r.fulfill(json={'user':state['user']})
   if name in ('cloud.mjs','client'):return r.fulfill(body=cloud if name=='cloud.mjs' else google,content_type='text/javascript')
   if (root/name).is_file():return r.fulfill(path=root/name)
   r.abort()
  ctx=browser.new_context(viewport=dict(width=width,height=720))
  p=ctx.new_page()
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('dialog',lambda d:d.accept())
  p.set_default_timeout(3500)
  p.route('**/*',handle)
  p.add_init_script("""window.views=[]; new MutationObserver(()=>{let v=document.querySelector('#vault');if(v?.open)views.push('login');if(document.querySelector('main')?.offsetWidth)views.push('app')}).observe(document,{childList:true,subtree:true,attributes:true})""")
  p.goto('http://localhost/')
  p.wait_for_selector('#mock')
  assert p.title()=='Invoice AI' and not p.evaluate("views.includes('app')")
  assert p.evaluate("document.querySelector('#vault').scrollWidth<=innerWidth")
  assert p.evaluate("document.activeElement.id!=='account-email'")
  p.fill('#account-email','a@example.org')
  p.press('#account-email','Enter')
  p.fill('#otp-code','000000')
  p.click('#email-continue')
  p.get_by_text('Could not verify',exact=False).wait_for()
  p.fill('#otp-code','123456')
  p.press('#otp-code','Enter')
  p.wait_for_selector('.stats')
  p.click('#lock')
  state['expired']=True
  p.click('#mock')
  p.get_by_text('This Google sign-in expired.',exact=False).wait_for()
  p.click('#restart-google')
  p.click('#mock')
  p.wait_for_selector('.stats')
  p.reload()
  p.wait_for_selector('.stats')
  assert not p.evaluate("views.includes('login')")
  p.click('#theme')
  assert p.get_attribute('#theme','aria-label')=='Switch to dark mode'
  p.reload()
  p.wait_for_selector('.stats')
  assert not p.evaluate("document.body.classList.contains('dark')")
  p.click('#theme')
  assert p.get_attribute('#theme','aria-label')=='Switch to light mode'
  for page in ['invoices','assistant','analytics','audit','settings','scan']:
   p.click('nav [data-page='+page+']')
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,page)
  p.set_input_files('#file',dict(name='test.txt',mimeType='text/plain',buffer=b'Supplier: Fictional Co\nInvoice no: A-2\nGrand total: 1180'))
  p.wait_for_function("document.querySelector('#f-number').value==='A-2'")
  p.fill('#base','1000')
  p.fill('#rate','18')
  p.click('#calculate')
  assert p.input_value('#f-total')=='1180'
  p.click('#invoice-form [type=submit]')
  p.fill('#search','Fictional')
  with p.expect_download():p.click('#export')
  p.click('[data-edit]')
  other=p.context.new_page()
  other.set_default_timeout(4500)
  other.route('**/*',handle)
  other.goto('http://localhost/')
  other.click('[data-edit]')
  other.fill('#f-total','1250')
  other.click('#invoice-form [type=submit]')
  other.wait_for_selector('#search')
  p.get_by_text('Invoices changed in another tab.',exact=False).wait_for()
  p.fill('#f-total','1300')
  p.click('#invoice-form [type=submit]')
  p.get_by_text('Invoice changed.',exact=False).wait_for()
  assert state['rows'][0]['details']['total']=='1250'
  p.click('#refresh')
  p.get_by_text('This draft is out of date.',exact=False).wait_for()
  assert p.input_value('#f-total')=='1300'
  p.click('nav [data-page=invoices]')
  p.click('[data-edit]')
  assert p.input_value('#f-total')=='1250'
  p.click('#delete')
  p.wait_for_selector('#search')
  assert not state['rows']
  p.click('#lock')
  p.wait_for_selector('#mock')
  other.get_by_text('Signed out in another tab.',exact=False).wait_for()
  assert other.locator('#content').inner_text()==''
  other.close()
  assert not errors,errors
  print(width,'passed',flush=True)
  ctx.close()
 browser.close()
