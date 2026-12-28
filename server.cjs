const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')

const {pipeline} = require('node:stream')
const root = __dirname
const port = process.argv.includes('--wifi') ? 4391 : process.argv.includes('--desktop') ? 4392 : 4390
const lan = process.argv.includes('--wifi')
const sourceHandler=import('./api/sources.js')
const aniweebHandler=import('./api/aniweeb.js')
async function runHub(req,res){
 try{
  const host=req.headers.host||''
  const allowed=['127.0.0.1','localhost']
  if(lan)for(const item of Object.values(os.networkInterfaces()).flat())allowed.push(item.address)
  if(!allowed.some(ip=>host===ip+':'+port))return res.writeHead(403).end()
  const request=new Request('http://'+host+'/api/hub',{method:'POST',headers:req.headers,body:req,duplex:'half'})
  const reply=await (await import('./api/hub.js')).handle(request,req.socket.remoteAddress)
  res.writeHead(reply.status,Object.fromEntries(reply.headers)).end(Buffer.from(await reply.arrayBuffer()))
 }catch{if(!res.headersSent)res.writeHead(503).end()}
}
const types = {html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',jpg:'image/jpeg',webp:'image/webp',svg:'image/svg+xml'}
async function runApi(handler,req,res){
 const controller=new AbortController()
 res.once('close',()=>controller.abort())
 try{
  const request=new Request('http://localhost'+req.url,{
   headers:{'X-Jayi':req.headers['x-jayi']||''},signal:controller.signal
  })
  const result=await (await handler).GET(request)
  const data=Buffer.from(await result.arrayBuffer())
  if(!res.destroyed)res.writeHead(result.status,Object.fromEntries(result.headers)).end(data)
 }catch{if(!res.destroyed)res.writeHead(502).end()}
}
const server=http.createServer((req,res)=>{
  const fail=code=>res.writeHead(code).end()
  try {
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('X-Frame-Options','DENY')
    res.setHeader('Content-Security-Policy',"frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    const url=req.url.split('?')[0]
    if(url==='/api/hub')return req.method==='POST'?runHub(req,res):fail(405)
    if(!['GET','HEAD'].includes(req.method))return fail(405)
    if(url==='/api/sources')return req.method==='GET'?runApi(sourceHandler,req,res):fail(405)
    if(url==='/api/aniweeb')return req.method==='GET'?runApi(aniweebHandler,req,res):fail(405)
    const asset=['/index.html','/app.js','/calendar.js','/features.css','/features.js','/discovery.css','/discovery.js','/style.css','/logo.svg','/covers.webp','/library.webp','/skyline.webp','/scenes.webp','/anime.webp'].includes(url)
    const file=url==='/'?path.join(root,'index.html'):asset?path.join(root,url):null
    if(!file || !fs.existsSync(file)) return fail(404)
    const {size}=fs.statSync(file)
    const headers={'Content-Type':types[path.extname(file).slice(1).toLowerCase()],'Accept-Ranges':'bytes'}
    let start=0,end=size-1
    const range=req.headers.range
    if(range){
      const m=/^bytes=(\d*)-(\d*)$/.exec(range)
      if(!m || (!m[1]&&!m[2]))return fail(416)
      if (!m[1]) start=Math.max(0,size-Number(m[2]))
      else {
        start=Number(m[1])
        if(m[2]) end=Math.min(end,Number(m[2]))
      }
      if(start>end) return res.writeHead(416,{'Content-Range':'bytes */'+size}).end()
      headers['Content-Range']='bytes '+start+'-'+end+'/'+size
    }
    headers['Content-Length']=end-start+1
    res.writeHead(range?206:200,headers)
    if(req.method==='HEAD'||!size) return res.end()
    pipeline(fs.createReadStream(file,{start,end}),res,()=>{})
  } catch {if(!res.headersSent)fail(500);else res.destroy()}
})
server.on('error',e=>console.error(e.code==='EADDRINUSE'?'jayi is already running or port '+port+' is busy.':e.message))
server.listen(port,lan?'0.0.0.0':'127.0.0.1',()=>{
  console.log('jayi   http://127.0.0.1:'+port+'\nKeep this window open while watching. Press Ctrl+C to stop.')
  if(lan){
    console.log('Network mode shares the site with devices that can reach this PC.')
    for(const [name,list] of Object.entries(os.networkInterfaces()))
      for(const item of list) if(item.family==='IPv4'&&!item.internal) console.log(name+'  http://'+item.address+':'+port)
  }
})
