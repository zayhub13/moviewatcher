import assert from 'node:assert/strict'
import test from 'node:test'
import {randomBytes} from 'node:crypto'

process.env.JAYI_DATA_DIR=':memory:'
process.env.JAYI_ADMIN_KEY=randomBytes(30).toString('hex')
delete process.env.TURSO_DATABASE_URL
delete process.env.VERCEL
const {POST}=await import('../api/hub.js')
const password=randomBytes(20).toString('hex')
function browser(){
 let cookie=''
 return async(action,data={},expected=200)=>{
  const res=await POST(new Request('https://jayi.test/api/hub',{method:'POST',headers:{
   'content-type':'application/json','x-jayi':'hub',origin:'https://jayi.test',cookie
  },body:JSON.stringify({action,...data})}))
  const value=await res.json()
  assert.ok([expected].flat().includes(res.status),action+' '+res.status+' '+(value.error||''))
  if(res.headers.has('set-cookie')){
   const header=res.headers.get('set-cookie')
   assert.match(header,/HttpOnly; SameSite=Strict; Secure/)
   cookie=header.split(';')[0]
  }
  return value
 }
}
test('profiles sync between browsers, reject stale writes, and stay private',async()=>{
 const a=browser(),b=browser(),other=browser()
 await a('signup',{name:'reader',password})
 await b('login',{name:'reader',password:'incorrect-password'},401)
 await b('login',{name:'reader',password})
 await other('signup',{name:'other',password})
 const {profiles:[{id}]}=await a('init')
 const list=['tt0816692']
 await a('sync',{id,rev:0,patch:{list,spoilers:true}})
 assert.deepEqual((await b('profile',{id})).data,{list,spoilers:true})
 await b('sync',{id,rev:0,patch:{list:[]}},409)
 const second=await a('profileCreate',{label:'Different profile'})
 assert.deepEqual((await b('profile',{id:second.id})).data,{})
 await other('profile',{id},404)
 await other('sync',{id,rev:1,patch:{list:[]}},404)
 await other('admin',{},403)
 await a('logout')
 await a('profile',{id},401)
 assert.deepEqual((await b('profile',{id})).data.list,list)
})
test('administration, reports, reviews and aggregated activity',async()=>{
 const guest=browser(),admin=browser()
 await admin('signup',{name:'owner',password})
 await guest('submit',{kind:'request',title:'Example',detail:'A film'})
 await guest('submit',{kind:'report',title:'Example',detail:'Episode 2'})
 await guest('event',{kind:'visit'})
 await guest('event',{kind:'play',id:'tt0816692',label:'Interstellar'})
 await guest('event',{kind:'error',mode:'hosted'})
 await guest('event',{kind:'error',mode:'unknown'},400)
 await guest('review',{id:'tt0816692',rating:4,body:'Test'},401)
 await admin('review',{id:'tt0816692',rating:4,body:'Test'})
 assert.equal((await guest('readReviews',{id:'tt0816692'})).reviews.length,1)
 await admin('elevate',{key:'wrong-key'},403)
 await admin('site',{announcement:'Hidden'},403)
 await admin('elevate',{key:process.env.JAYI_ADMIN_KEY})
 const settings={announcement:'Back soon',maintenance:true,featured:['tt0816692'],hidden:['tt1877830']}
 await admin('site',settings)
 assert.deepEqual((await guest('init')).site,settings)
 const report=await admin('admin')
 assert.equal(report.queue.length,2)
 assert.equal(report.trending[0].hits,1)
 assert.equal(report.totals.find(r=>r.kind==='error').item,'hosted')
 await admin('resolve',{id:report.queue[0].id,closed:true})
 await admin('moderate',{id:'tt0816692',author:'owner'})
 assert.equal((await guest('readReviews',{id:'tt0816692'})).reviews.length,0)
 assert.equal((await admin('admin')).queue.filter(x=>x.closed).length,1)
 await admin('site',{...settings,maintenance:false})
})
test('older profiles keep saved titles without syncing retired fields or publishing old links',async()=>{
 const a=browser()
 await a('signup',{name:'legacy',password})
 const {profiles:[{id}]}=await a('init')
 const {query}=await import('../lib/store.js')
 const list=['tt0816692']
 const legacy={sets:{old:{items:list}},follows:{'tt4158110':{}},inbox:[]}
 await query('UPDATE profiles SET data=? WHERE id=?',JSON.stringify({list,...legacy}),id)
 assert.deepEqual((await a('profile',{id})).data,{list})
 await a('sync',{id,rev:0,patch:{spoilers:true}})
 assert.deepEqual((await a('profile',{id})).data,{list,spoilers:true})
 assert.deepEqual(JSON.parse((await query('SELECT data FROM profiles WHERE id=?',id))[0].data),{list,...legacy,spoilers:true})
 await browser()('shared',{code:'example'},401)
 await a('share',{label:'Space',items:[{id:list[0],title:'Interstellar'}]},403)
})
test('movie comments require sign-in and allow one post across sessions and profiles',async()=>{
 const a=browser(),second=browser(),guest=browser(),b=browser()
 const id='tt0816692',body='Loved the ending!'
 await guest('comment',{id,body},401)
 await guest('removeComment',{commentId:1},401)
 await a('signup',{name:'viewer',password})
 await second('login',{name:'viewer',password})
 await b('signup',{name:'another',password})
 const profile=await a('profileCreate',{label:'Second viewer'})
 const post=client=>client('comment',{id,body,author:'other',profile:profile.id},[200,409])
 const attempts=await Promise.all([post(a),post(second)])
 assert.equal(attempts.filter(t=>t.ok).length,1)
 assert.match(attempts.find(t=>t.error).error,/already commented/)
 await second('comment',{id,body:'Another thought'},409)
 const {comments,viewer,posted}=await guest('readComments',{id})
 assert.equal(viewer,'')
 assert.equal(posted,false)
 assert.equal(comments.length,1)
 assert.equal(comments[0].author,'viewer')
 assert.equal(comments[0].body,body)
 assert.equal((await second('readComments',{id})).posted,true)
 await b('removeComment',{commentId:comments[0].id},404)
 await b('comment',{id,body:'Great soundtrack.'})
 await a('removeComment',{commentId:comments[0].id})
 await a('comment',{id,body:'Trying again'},409)
 const result=await a('readComments',{id})
 assert.equal(result.removed,true)
 assert.deepEqual(result.comments.map(c=>c.author),['another'])
 await a('elevate',{key:process.env.JAYI_ADMIN_KEY})
 const report=await a('admin')
 assert.equal(report.comments.length,1)
 await a('removeComment',{commentId:report.comments[0].id})
 assert.deepEqual((await guest('readComments',{id})).comments,[])
 await b('comment',{id,body:'Again'},409)
})
test('comments reject spam and rate-limit posting across movies',async()=>{
 const a=browser(),id='tt15239678'
 await a('signup',{name:'moviegoer',password})
 for(const body of ['   ','\u200b\u200c','X'.repeat(501),'Visit HTTPS://example.com','www.example.net','spam.link']){
  await a('comment',{id,body},400)
 }
 await a('comment',{id,body:'I liked the score.'})
 await a('comment',{id:'tt0000123',body:' I LIKED   the score! '},429)
 for(let i=0;i<3;i++)await a('comment',{id:'tt000010'+i,body:'Scene '+i})
 await a('comment',{id:'tt0000125',body:'Too many posts'},429)
 assert.equal((await a('readComments',{id:'tt0000125'})).comments.length,0)
 await a('roomCreate',{id,index:0},403)
})
test('comments paginate without reopening a composer for an older post',async()=>{
 const {query}=await import('../lib/store.js')
 const a=browser(),id='tt1375666'
 await a('signup',{name:'original',password})
 await a('comment',{id,body:'First impression'})
 for(let i=0;i<20;i++)await query('INSERT INTO comments (title,author,body,fingerprint,created) VALUES(?,?,?,?,?)',id,'user'+i,'Comment '+i,'sample',Date.now())
 const page=await a('readComments',{id})
 assert.equal(page.posted,true)
 assert.equal(page.comments.length,20)
 assert.equal(page.more,true)
 const older=await a('readComments',{id,before:page.comments.at(-1).id})
 assert.equal(older.more,false)
 assert.deepEqual(older.comments.map(c=>c.author),['original'])
})
