import {randomBytes,createHash,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {query,cleanup,ownerKey} from '../lib/store.js'

const derive=promisify(scrypt)
const random=()=>randomBytes(24).toString('hex')
const digest=text=>createHash('sha256').update(text).digest('hex')
const day=86400000
const personal=new Set(['list','progress','history','picks-v3','auto','language','shelf','finished','minutes','players','spoilers','markers'])
const fail=(status,message)=>{throw Object.assign(Error(message),{status})}
function string(v,max=120,min=1){
 if(typeof v!=='string'||v.trim().length<min||v.length>max)fail(400,'Check the text and try again.')
 return v.trim()
}
function title(v){
 if(typeof v!=='string'||!/^(tt\d{4,12}|(?:ani|mal)-\d{1,10})$/.test(v))fail(400,'Choose a title from the catalog.')
 return v
}
function code(v){
 if(typeof v!=='string'||!/^[a-f0-9]{48}$/.test(v))fail(400,'Invalid link.')
 return v
}
function integer(v,max=100000){
 if(!Number.isSafeInteger(v)||v<0||v>max)fail(400,'Invalid number.')
 return v
}
const one=async(...args)=>(await query(...args))[0]
async function limit(bucket,max,span=60000){
 const now=Date.now()
 const row=await one(`INSERT INTO limits VALUES(?,?,1) ON CONFLICT(key) DO UPDATE SET
 hits=CASE WHEN until<? THEN 1 ELSE hits+1 END,until=CASE WHEN until<? THEN ? ELSE until END RETURNING hits`,
 bucket,now+span,now,now,now+span)
 if(row.hits>max)fail(429,'Too many requests. Try again later.')
}
async function count(kind,item='',label=''){
 const date=new Date().toISOString().slice(0,10)
 await query(`INSERT INTO totals VALUES(?,?,?,?,1) ON CONFLICT(day,kind,item) DO UPDATE SET hits=hits+1`,date,kind,item,label)
}
const site=async()=>JSON.parse((await one("SELECT body FROM settings WHERE id='site'"))?.body||'{}')
const trending=async()=>query("SELECT item,label,sum(hits) hits FROM totals WHERE kind='play' AND day>=date('now','-6 days') GROUP BY item ORDER BY hits DESC LIMIT 20")
const hashPassword=(password,salt)=>derive(password,salt,64,{N:131072,r:8,p:1,maxmem:180*1024*1024})
async function postComment(b,name,ip,now){
 const id=title(b.id)
 if(typeof b.body!=='string'||b.body.length>500)fail(400,'Use up to 500 characters.')
 const body=b.body.trim().replace(/\r\n?/g,'\n').replace(/\n{3,}/g,'\n\n')
 const text=body.normalize('NFKC').toLowerCase().replace(/[\p{Cf}\uFE00-\uFE0F]/gu,'')
 if(!/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(text))fail(400,'Write a comment before posting.')
 if(/(?:[a-z]+:\/\/|www\.|\b(?:[\w-]+\.)+(?:com|net|org|io|gg|me|co|tv|xyz|app|link|info|biz|site|ru|cc)\b)/i.test(text))
  fail(400,'Please leave links out of your comment.')
 const windowMs=10*60000
 await limit('comments:'+name,5,windowMs)
 if(ip!==digest('shared'))await limit('comments-ip:'+ip,40,windowMs)
 const fingerprint=digest(text.replace(/[\s\p{P}]+/gu,''))
 // Both guards are part of one write, including when two tabs submit together.
 const result=await one(
  'INSERT INTO comments(title,author,body,fingerprint,created) SELECT ?,?,?,?,? '+
  'WHERE NOT EXISTS (SELECT 1 FROM comments WHERE author=? AND fingerprint=? AND created>=?) '+
  'ON CONFLICT(title,author) DO NOTHING RETURNING id',
  id,name,body,fingerprint,now,name,fingerprint,now-windowMs)
 if(result)return {ok:true}
 if(await one('SELECT 1 FROM comments WHERE title=? AND author=?',id,name))
  fail(409,'You’ve already commented on this movie.')
 fail(429,'You recently posted the same comment. Write something different for this movie.')
}
async function dispatch(b,ctx){
 const a=b.action,now=Date.now(),ip=ctx.ip
 if(a==='signup'||a==='login'){
  await limit('auth:'+ip,20,600000)
  const name=string(b.name,28,3).toLowerCase()
  if(!/^[a-z0-9_]{3,28}$/.test(name))fail(400,'Use letters, numbers and underscores for your username.')
  if(typeof b.password!=='string'||b.password.length<12||b.password.length>128)fail(400,'Use a password with 12 to 128 characters.')
  const old=await one('SELECT * FROM members WHERE name=?',name)
  const salt=old?.salt||random()
  const secret=await hashPassword(b.password,salt)
  if(a==='signup'){
   const created=await one('INSERT OR IGNORE INTO members VALUES(?,?,?) RETURNING name',name,salt,secret.toString('hex'))
   if(!created)fail(409,'That username is taken.')
  }else if(!old||!timingSafeEqual(secret,Buffer.from(old.secret,'hex')))fail(401,'Check your username and password.')
  if(!await one('SELECT id FROM profiles WHERE owner=?',name))await query('INSERT OR IGNORE INTO profiles(id,owner,label) VALUES(?,?,?)',random(),name,name)
  const token=random()
  await query('INSERT INTO sessions(token,name,expires) VALUES(?,?,?)',digest(token),name,now+day*30)
  ctx.cookie(token)
  return {ok:true}
 }
 if(a==='event'){
  if(!['visit','play','error','success'].includes(b.kind))fail(400,'Unknown event.')
  await limit('events:'+ip,100)
  if(b.kind==='visit')await count('visit')
  else if(b.kind==='play')await count('play',title(b.id),string(b.label,250))
  else if(['anime','direct','stellar','hosted'].includes(b.mode))await count(b.kind,b.mode)
  else fail(400,'Invalid player.')
  return {ok:true}
 }
 if(a==='submit'){
  await limit('submit:'+ip,12,3600000)
  if(!['request','report'].includes(b.kind))fail(400,'Invalid submission.')
  await query('INSERT INTO queue(kind,title,detail,created) VALUES(?,?,?,?)',b.kind,string(b.title,300),string(b.detail,800,0),now)
  return {ok:true}
 }
 if(a==='readReviews')return {reviews:await query('SELECT author,rating,body,created FROM reviews WHERE title=? ORDER BY created DESC LIMIT 80',title(b.id))}
 const token=digest(ctx.token||'')
 const user=ctx.token?await one('SELECT name,admin FROM sessions WHERE token=? AND expires>?',token,now):null
 if(a==='readComments'){
  const id=title(b.id),viewer=user?.name||''
  const before=b.before===undefined?Number.MAX_SAFE_INTEGER:integer(b.before,Number.MAX_SAFE_INTEGER)
  const rows=await query('SELECT id,author,body,created FROM comments WHERE title=? AND body IS NOT NULL AND id<? ORDER BY id DESC LIMIT 21',id,before)
  const mine=viewer?await one('SELECT id,body IS NULL AS removed FROM comments WHERE title=? AND author=?',id,viewer):null
  return {viewer,admin:!!user?.admin,posted:!!mine,removed:!!mine?.removed,comments:rows.slice(0,20),more:rows.length>20}
 }
 if(a==='init'){
  if(Math.random()<.03)await cleanup(now)
  return {site:await site(),trending:await trending(),name:user?.name||'',admin:!!user?.admin,
   profiles:user?await query('SELECT id,label FROM profiles WHERE owner=? ORDER BY rowid',user.name):[]}
 }
 if(a==='logout'){
  await query('DELETE FROM sessions WHERE token=?',token)
  ctx.cookie('')
  return {ok:true}
 }
 if(!user)fail(401,'Sign in to use this feature.')
 const name=user.name
 if(a==='comment')return postComment(b,name,ip,now)
 if(a==='removeComment'){
  // Clear the public text and retain the account's one-comment slot.
  const removed=await one('UPDATE comments SET body=NULL WHERE id=? AND body IS NOT NULL AND (author=? OR ?=1) RETURNING id',
   integer(b.commentId,Number.MAX_SAFE_INTEGER),name,user.admin?1:0)
  if(!removed)fail(404,'Comment unavailable.')
  return {ok:true}
 }
 if(a==='profileCreate'){
  const row=await one(`INSERT OR IGNORE INTO profiles(id,owner,label) SELECT ?,?,? WHERE
   (SELECT count(*) FROM profiles WHERE owner=?)<8 RETURNING id,label`,random(),name,string(b.label,24),name)
  if(!row)fail(409,'Choose a unique name. Each account can have eight profiles.')
  return row
 }
 if(a==='profile'||a==='sync'){
  const id=code(b.id)
  const current=await one('SELECT data,rev FROM profiles WHERE owner=? AND id=?',name,id)
  if(!current)fail(404,'Profile not found.')
  const data=JSON.parse(current.data)
  if(a==='profile'){
   if(current.rev===b.rev)return {rev:current.rev}
   // Leave retired fields in storage without sending them to browsers.
   return {data:Object.fromEntries(Object.entries(data).filter(([key])=>personal.has(key))),rev:current.rev}
  }
  if(b.rev!==current.rev)fail(409,'Another device updated your profile. Sync again.')
  for(const [key,v] of Object.entries(b.patch||{})){
   if(!personal.has(key))fail(400,'Unknown profile field.')
   data[key]=v
  }
  const json=JSON.stringify(data)
  if(Buffer.byteLength(json)>1000000)fail(413,'Profile is full. Reduce the size of your library.')
  const updated=await one('UPDATE profiles SET data=?,rev=rev+1 WHERE id=? AND owner=? AND rev=? RETURNING rev',json,id,name,current.rev)
  if(!updated)fail(409,'Another device updated your profile. Sync again.')
  return updated
 }
 if(a==='review'){
  await limit('review:'+name,12)
  const id=title(b.id)
  if(!b.rating)await query('DELETE FROM reviews WHERE author=? AND title=?',name,id)
  else await query('INSERT OR REPLACE INTO reviews VALUES(?,?,?,?,?)',id,name,integer(b.rating,5),string(b.body,650,0),now)
  return {ok:true}
 }
 if(a==='elevate'){
  await limit('owner:'+ip,6,900000)
  const key=ownerKey()
  if(!key||!timingSafeEqual(Buffer.from(digest(key)),Buffer.from(digest(string(b.key,256)))))fail(403,'Check the owner key on the server.')
  await query('UPDATE sessions SET admin=1 WHERE token=?',token)
  return {ok:true}
 }
 if(!user.admin)fail(403,'Administrator access required.')
 if(a==='admin'){
  const totals=await query(`SELECT kind,item,sum(hits) hits FROM totals WHERE day>=date('now','-6 days') GROUP BY kind,item`)
  return {site:await site(),trending:await trending(),totals,
   members:(await one('SELECT count(*) amount FROM members')).amount,
   queue:await query('SELECT * FROM queue ORDER BY closed ASC,id DESC LIMIT 150'),
   reviews:await query('SELECT * FROM reviews ORDER BY created DESC LIMIT 80'),
   comments:await query('SELECT id,title,author,body,created FROM comments WHERE body IS NOT NULL ORDER BY id DESC LIMIT 80')}
 }
 if(a==='resolve')await query('UPDATE queue SET closed=? WHERE id=?',b.closed?1:0,integer(b.id,Number.MAX_SAFE_INTEGER))
 else if(a==='moderate')await query('DELETE FROM reviews WHERE author=? AND title=?',string(b.author),title(b.id))
 else if(a==='site'){
  const list=arr=>[...new Set(arr.slice(0,300).map(title))]
  const settings={maintenance:!!b.maintenance,announcement:string(b.announcement,360,0),featured:list(b.featured),hidden:list(b.hidden)}
  await query("INSERT OR REPLACE INTO settings VALUES('site',?)",JSON.stringify(settings))
 }else fail(400,'Invalid action.')
 return {ok:true}
}

export async function handle(request,peer){
 const headers=new Headers({'Cache-Control':'no-store'})
 const reply=(data,status=200)=>Response.json(data,{status,headers})
 try{
  const url=new URL(request.url)
  const origin=request.headers.get('origin')
  if(request.method!=='POST'||request.headers.get('x-jayi')!=='hub'||!request.headers.get('content-type')?.startsWith('application/json')||
     (origin&&origin!==url.origin))fail(403,'Use Jayi to make this request.')
  const reader=request.body?.getReader()
  if(!reader)fail(400,'Missing request.')
  let size=0
  const chunks=[]
  while(true){
   const {value,done}=await reader.read()
   if(done)break
   if((size+=value.length)>1100000){await reader.cancel();fail(413,'Request too large.')}
   chunks.push(value)
  }
  let body
  try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{fail(400,'Invalid request.')}
  if(!body?.action)fail(400,'Missing action.')
  const secure=url.protocol==='https:'
  const cookieName=secure?'__Host-jayi':'jayi_session'
  const ctx={
   ip:digest(peer||request.headers.get('x-vercel-forwarded-for')||'shared'),
   token:(request.headers.get('cookie')||'').split(/;\s*/).find(v=>v.startsWith(cookieName+'='))?.slice(cookieName.length+1),
   cookie:v=>headers.set('Set-Cookie',cookieName+'='+v+'; Max-Age='+(v?2592000:0)+'; Path=/; HttpOnly; SameSite=Strict'+(secure?'; Secure':''))
  }
  return reply(await dispatch(body,ctx))
 }catch(e){
  if(e.status)return reply({error:e.message},e.status)
  return reply({error:'Community storage is unavailable. Local browsing still works.'},503)
 }
}
export const POST=request=>handle(request)
