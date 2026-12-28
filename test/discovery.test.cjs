const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')
const root=path.join(__dirname,'..')

test('recommendations use distinct history and saved genres, skip hidden, future, seen and dropped titles',()=>{
 const title=(id,genre,year=2020)=>({id,genre,year,group:'movies'})
 const catalog=[title('old','Adventure'),title('a','Drama'),title('b','Adventure'),
  title('saved','Drama'),title('blocked','Adventure'),title('premiere','Adventure',2100),
  title('dropped','Adventure'),title('completed','History'),title('progress','Adventure'),title('finished','Adventure')]
 const ctx={
  window:{},document:{addEventListener(){}},catalog,yearNow:2026,today:'2026-10-01',
  groupOf:c=>c.group,find:id=>catalog.find(c=>c.id===id),popularShelf:()=>[],pos:c=>c.id==='progress',progressKey:c=>c.id+'-0',
  hub:{hidden:c=>c.id==='blocked',read:k=>({shelf:{dropped:'dropped',completed:'completed'},finished:{'finished-0':true}})[k]},
  saved:new Set(['saved','dropped','completed']),visits:[{id:'old'}]
 }
 vm.runInNewContext(fs.readFileSync(path.join(root,'discovery.js'),'utf8'),ctx)
 const picks=n=>Array.from(ctx.window.discovery.recommendations(n),c=>c.id)
 assert.deepEqual(picks(),['b','a'])
 ctx.visits=Array(30).fill({id:'old'})
 assert.deepEqual(picks(1),['b'])
 ctx.visits=[]
 assert.deepEqual(picks(1),['a'])
})

let playwright
try{playwright=require.resolve('playwright')}catch{}
const options={skip:playwright?false:'Requires Playwright and Edge or Chromium'}
let browser
test.after(async()=>{if(browser)await browser.close()})
async function openDiscover(t,{width=1280,height=800,anime,metas}={}){
 browser??=await require(playwright).chromium.launch({headless:true,channel:process.platform==='win32'?'msedge':undefined})
 const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'})
 const errors=[]
 p.on('pageerror',err=>errors.push(err.message))
 t.after(async()=>{await p.close();assert.deepEqual(errors,[])})
 p.setDefaultTimeout(7000)
 await p.route('**/*',route=>{
  const req=route.request(),u=new URL(req.url())
  if(u.origin==='http://jayi.test'&&/^\/(?:[a-z0-9-]+\.(?:js|css|svg|webp))?$/.test(u.pathname)){
   return route.fulfill({path:path.join(root,u.pathname==='/'?'index.html':u.pathname.slice(1))})
  }
  if(anime&&u.origin==='https://graphql.anilist.co'&&req.method()==='POST'&&req.postDataJSON().query.includes('relations')){
   return route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{data:{Page:{media:anime}}}})
  }
  if(metas&&u.origin==='https://v3-cinemeta.strem.io'&&u.pathname==='/catalog/movie/top.json'){
   return route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{metas}})
  }
  return route.abort()
 })
 await p.goto('http://jayi.test/#discover')
 await p.getByRole('heading',{name:'Discover',exact:true}).waitFor()
 return p
}

test('combining advanced filters, empty results, reset, pagination and watchlist updates',options,async t=>{
 // Deliberately similar records exercise each comparison and missing data.
 const base={type:'movie',year:1991,name:'Matched title',genres:['Drama'],runtime:'1h 30m',language:'French',country:'France, Canada',imdbRating:'8.0'}
 const metas=[{}, {runtime:'91 min'}, {runtime:null}, {year:1992}, {imdbRating:'7.8'}, {country:'Spain'}, {language:'English'}, {genres:['Comedy']}]
  .map((item,i)=>({...base,...item,id:'tt9100000'+i}))
 const p=await openDiscover(t,{metas})
 const view=p.locator('.discover-page')
 await view.locator('select[name=country] option[value=Canada]').waitFor({state:'attached'})
 const select=(label,value)=>view.getByRole('combobox',{name:label,exact:true}).selectOption(value)
 await view.getByRole('button',{name:'Movies',exact:true}).click()
 await view.getByRole('button',{name:'Filters',exact:true}).click()
 for(const [label,value] of [['Genre','Drama'],['Release year','1991'],['Minimum rating','8'],['Runtime','90'],
  ['Country','Canada'],['Language','French'],['Release status','finished'],['Watch status','unseen']])await select(label,value)
 const cards=view.locator('[data-open]')
 assert.deepEqual(await cards.evaluateAll(nodes=>nodes.map(n=>n.dataset.open)),['tt91000000'])
 await select('Runtime','60')
 await view.getByRole('heading',{name:'No matching titles'}).waitFor()
 await select('Runtime','90')
 await cards.first().click({position:{x:12,y:12}})
 await p.locator('#panel [data-shelf]').selectOption('completed')
 await p.getByRole('button',{name:'Close',exact:true}).click()
 await view.getByRole('heading',{name:'No matching titles'}).waitFor()
 await select('Watch status','completed')
 assert.equal(await cards.count(),1)
 await view.getByRole('button',{name:'Clear filters'}).click()
 const before=await cards.count()
 await view.getByRole('button',{name:'Show more'}).click()
 assert.ok(await cards.count()>before)
 assert.equal(await cards.nth(before).evaluate(b=>b===document.activeElement),true)
 await p.reload()
 await view.getByRole('button',{name:'Filters',exact:true}).click()
 await select('Watch status','completed')
 await view.locator('[data-open="tt91000000"]').waitFor()
 assert.equal(await cards.count(),1)
})

test('phone picker recovers from no matches, respects time and mood, and opens details',options,async t=>{
 const p=await openDiscover(t,{width:320,height:640})
 await p.locator('#discover-expand').click()
 await p.locator('#discover-shuffle').click()
 const dialog=p.getByRole('dialog')
 const roll=dialog.locator('#discover-pick')
 await dialog.getByLabel('Time available').selectOption('15')
 await dialog.getByLabel('Mood').selectOption('Scary')
 await roll.click()
 await dialog.getByText(/No matches/).waitFor()
 await dialog.getByLabel('Mood').selectOption('Lighthearted')
 await roll.click()
 const result=dialog.locator('.discover-choice h3')
 assert.equal(await result.textContent(),'Big Buck Bunny')
 await dialog.getByLabel('Mood').selectOption('')
 await roll.click()
 assert.equal(await result.textContent(),'Sintel')
 await roll.click()
 assert.equal(await result.textContent(),'Big Buck Bunny')
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth),true)
 await dialog.getByRole('button',{name:'View details'}).click()
 assert.equal(await p.locator('#panel-title').textContent(),'Big Buck Bunny')
})

test('watch order combines known seasons with released films, OVAs and specials without modifying season numbers',options,async t=>{
 const related=(idMal,format,year,extra={})=>({relationType:'SIDE_STORY',node:{idMal,id:idMal,type:'ANIME',format,
  status:'FINISHED',startDate:{year},title:{english:format+' <'+idMal+'>'},episodes:1,genres:['Action'],...extra}})
 const edges=[related(90001,'MOVIE',2021),related(90002,'OVA',2022),related(90003,'SPECIAL',2024),
  related(90004,'SPECIAL',2021,{isAdult:true}),related(90005,'MOVIE',2100),related(90001,'MOVIE',2021)]
 const p=await openDiscover(t,{anime:[{idMal:40748,startDate:{year:2020},relations:{edges}}]})
 await p.locator('.discover-tabs [data-type=anime]').click()
 await p.locator('[data-open="mal-40748"]').click({position:{x:15,y:15}})
 const guide=p.locator('.discover-order')
 await guide.locator('summary').click()
 await guide.getByText('MOVIE <90001>',{exact:true}).waitFor()
 assert.deepEqual(await guide.locator('button').evaluateAll(buttons=>buttons.map(b=>b.dataset.open)),
  ['mal-90001','mal-90002','mal-51009','mal-90003','mal-57658'])
 assert.equal(await p.locator('#panel button[data-season]').count(),3)
 await guide.getByRole('button',{name:/OVA <90002>/}).click()
 assert.equal(await p.locator('#panel-title').textContent(),'OVA <90002>')
})
