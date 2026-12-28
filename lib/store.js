import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
import {join} from 'node:path'
import {homedir} from 'node:os'

const directory=process.env.JAYI_DATA_DIR||join(homedir(),'.jayi')
const remote=process.env.TURSO_DATABASE_URL?.replace(/^libsql:/,'https:').replace(/\/$/,'')
let db,initializing
const schema=[
 'CREATE TABLE IF NOT EXISTS members(name TEXT PRIMARY KEY,salt TEXT,secret TEXT)',
 'CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,name TEXT,expires INTEGER,admin INTEGER DEFAULT 0)',
 'CREATE TABLE IF NOT EXISTS profiles(id TEXT PRIMARY KEY,owner TEXT,label TEXT,data TEXT DEFAULT \'{}\',rev INTEGER DEFAULT 0,UNIQUE(owner,label))',
 'CREATE TABLE IF NOT EXISTS settings(id TEXT PRIMARY KEY,body TEXT)',
 'CREATE TABLE IF NOT EXISTS queue(id INTEGER PRIMARY KEY,kind TEXT,title TEXT,detail TEXT,created INTEGER,closed INTEGER DEFAULT 0)',
 'CREATE TABLE IF NOT EXISTS reviews(title TEXT,author TEXT,rating INTEGER,body TEXT,created INTEGER,PRIMARY KEY(title,author))',
 'CREATE TABLE IF NOT EXISTS comments(id INTEGER PRIMARY KEY,title TEXT NOT NULL,author TEXT NOT NULL,body TEXT,fingerprint TEXT NOT NULL,created INTEGER NOT NULL,UNIQUE(title,author))',
 'CREATE INDEX IF NOT EXISTS comments_movie ON comments(title,id) WHERE body IS NOT NULL',
 'CREATE INDEX IF NOT EXISTS comments_repeat ON comments(author,fingerprint,created)',
 'CREATE TABLE IF NOT EXISTS totals(day TEXT,kind TEXT,item TEXT,label TEXT,hits INTEGER,PRIMARY KEY(day,kind,item))',
 'CREATE TABLE IF NOT EXISTS limits(key TEXT PRIMARY KEY,until INTEGER,hits INTEGER)'
]
export function ownerKey(){
 if(process.env.JAYI_ADMIN_KEY)return process.env.JAYI_ADMIN_KEY
 if(remote||process.env.VERCEL)return ''
 const file=join(directory,'owner-key.txt')
 try{writeFileSync(file,randomBytes(32).toString('hex'),{flag:'wx',mode:0o600})}
 catch(e){if(e.code!=='EEXIST')throw e}
 return readFileSync(file,'utf8').trim()
}
// Use the same parameterized SQLite statements on a local server or Turso.
async function batch(queries){
 if(!remote)return queries.map(([text,values=[]])=>db.prepare(text).all(...values))
 if(!remote.startsWith('https://')||!process.env.TURSO_AUTH_TOKEN)throw Error('Database settings missing')
 const requests=queries.map(([sql,values=[]])=>({type:'execute',stmt:{sql,args:values.map(v=>({
  type:typeof v==='number'?'integer':'text',value:String(v)
 }))}}))
 requests.push({type:'close'})
 const res=await fetch(remote+'/v2/pipeline',{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
  headers:{Authorization:'Bearer '+process.env.TURSO_AUTH_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({requests})})
 if(!res.ok)throw Error('Database unavailable')
 const {results}=await res.json()
 return results.slice(0,-1).map(r=>{
  if(r.type!=='ok')throw Error('Database statement failed')
  const {rows,cols}=r.response.result
  return rows.map(row=>Object.fromEntries(row.map((v,i)=>[cols[i].name,v.type==='integer'?Number(v.value):v.value])))
 })
}
async function init(){
 if(!remote){
  if(process.env.VERCEL)throw Error('Configure hosted storage')
  const {DatabaseSync}=await import('node:sqlite')
  const memory=directory===':memory:'
  if(!memory)mkdirSync(directory,{recursive:true,mode:0o700})
  db=new DatabaseSync(memory?directory:join(directory,'library.sqlite'))
  db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;')
  if(!memory)ownerKey()
 }
 await batch(schema.map(q=>[q]))
}
export async function query(text,...values){
 initializing??=init().catch(e=>{initializing=null;throw e})
 await initializing
 return (await batch([[text,values]]))[0]
}
export async function cleanup(now){
 const statements=[
  ['DELETE FROM sessions WHERE expires<?',[now]],['DELETE FROM limits WHERE until<?',[now]],
  ['DELETE FROM totals WHERE day<?',[new Date(now-90*86400000).toISOString().slice(0,10)]]
 ]
 // Preserve the original expiry period for old installations without creating these tables.
 const legacy=await query("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('rooms','chat')")
 if(legacy.some(t=>t.name==='rooms'))statements.push(['DELETE FROM rooms WHERE expires<?',[now]])
 if(legacy.some(t=>t.name==='chat'))statements.push(['DELETE FROM chat WHERE created<?',[now-86400000]])
 await batch(statements)
}
