const test=require('node:test')
const assert=require('node:assert/strict')
const path=require('node:path')

let playwright
try{playwright=require.resolve('playwright')}catch{}
test('Aniweeb uses media links without running external player pages',{
 skip:playwright?false:'Requires Playwright and Edge or Chromium'
},async t=>{
 const browser=await require(playwright).chromium.launch({
  headless:true,channel:process.platform==='win32'?'msedge':undefined
 })
 t.after(()=>browser.close())
 const page=await browser.newPage({viewport:{width:375,height:812}})
 page.setDefaultTimeout(6000)
 const watch='http://jayi.test/#watch/mal-21/0'
 const headers={'Access-Control-Allow-Origin':'*'}
 const externalPlayers=[]
 let triedDirect=false
 await page.context().route('**/*',route=>{
  const request=route.request()
  const url=new URL(request.url())
  if(url.origin==='http://jayi.test'){
   if(url.pathname==='/api/aniweeb')return route.fulfill({json:{sources:[]}})
   if(['/','/app.js','/calendar.js','/features.css','/features.js','/discovery.css','/discovery.js','/style.css'].includes(url.pathname)){
    return route.fulfill({path:path.join(__dirname,'..',url.pathname==='/'?'index.html':url.pathname.slice(1))})
   }
  }
  if(request.isNavigationRequest()&&url.origin!=='https://bingeapi.st')externalPlayers.push(url.href)
  if(url.origin==='https://api.aniweeb.net'){
   if(url.pathname==='/embed/ani/21/1'){
    const body=url.searchParams.get('server')==='2'
     ?'<script>window.__ANIWEEB_PLAYER={"mp4":"https://fixture.test/native.mp4"};</script>'
     :'<iframe src="https://fixture.test/ads"></iframe><script>open("https://fixture.test/popup")</script>'
    return route.fulfill({headers,contentType:'text/html',body})
   }
   if(url.pathname==='/servers/ani/21/1')return route.fulfill({headers,json:{
    anilistId:21,episode:1,track:'sub',servers:[{server:1},{server:2}]
   }})
   if(url.pathname==='/episodes/21')return route.fulfill({headers,json:{anilistId:21,episodes:[]}})
  }
  // Fail the direct video too, so the test exercises the original backup path.
  if(url.href==='https://fixture.test/native.mp4')triedDirect=true
  return route.abort()
 })
 await page.goto(watch)
 await page.locator('#surface iframe[title$="Nova"]').waitFor()
 await page.getByRole('button',{name:'Luna',exact:true}).waitFor()
 await page.getByRole('button',{name:'Nova',exact:true}).waitFor()
 assert.doesNotMatch(await page.locator('body').innerText(),/aniweeb|bingeapi/i)
 assert.equal(triedDirect,true)
 assert.deepEqual(externalPlayers,[])
 assert.equal(page.url(),watch)
 assert.equal(page.context().pages().length,1)
 const policy=await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')
 assert.doesNotMatch(policy,/aniweeb\.net/)
 assert.equal(await page.locator('#play-aniweeb').count(),0)
})
