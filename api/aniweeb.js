// Both the desktop server and Vercel call this endpoint to read VidCloud HLS
// playlists and VTT subtitles without CORS blocks. Video segments stay on the
// open CDN. Never take an arbitrary destination URL from the browser.
const upstream='https://vidcloud.sbs'
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}
const ua='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

function allowedPath(value){
 if(typeof value!=='string'||!value||value.length>4096||/[\r\n\\@]/.test(value))return ''
 try{
  const u=new URL(value,upstream)
  if(u.origin!==upstream)return ''
  const path=u.pathname+u.search
  if(u.pathname==='/embed-2/v3/e-1/getSources'&&/^\d{1,10}-\d{1,5}-[134]-(?:sub|dub)$/.test(u.searchParams.get('id')||''))return path
  if(u.pathname==='/stream/manifest.m3u8'&&u.searchParams.has('t'))return path
  if(u.pathname==='/stream/subs.vtt'&&u.searchParams.has('t'))return path
  if(u.pathname==='/api/hls/manifest'){
   const inner=u.searchParams.get('url')
   if(inner&&/^https:\/\/media\.settlar\.io\//.test(inner))return path
  }
 }catch{}
 return ''
}

function rewriteManifest(text){
 return text.replace(/^(?!#)(https:\/\/vidcloud\.sbs)?(\/(?:stream\/manifest\.m3u8|api\/hls\/manifest)\?[^\r\n]+)$/gm,(_,__,p)=>{
  const safe=allowedPath(p)
  return safe?'/api/aniweeb?path='+encodeURIComponent(safe):_
 }).replace(/URI="(https:\/\/vidcloud\.sbs)?(\/(?:stream\/manifest\.m3u8|api\/hls\/manifest|stream\/subs\.vtt)\?[^"]+)"/g,(m,_,p)=>{
  const safe=allowedPath(p)
  return safe?'URI="/api/aniweeb?path='+encodeURIComponent(safe)+'"':m
 })
}

export async function GET(request){
 const path=allowedPath(new URL(request.url).searchParams.get('path'))
 const fail=status=>new Response(null,{status,headers})
 if(!path)return fail(400)
 const abort=new AbortController()
 const cancel=()=>abort.abort()
 const timer=setTimeout(cancel,11000)
 request.signal.addEventListener('abort',cancel,{once:true})
 try{
  const response=await fetch(upstream+path,{
   redirect:'error',
   signal:abort.signal,
   headers:{Referer:upstream+'/',Origin:upstream,'User-Agent':ua,Accept:'*/*'}
  })
  if(!response.ok)return fail(502)
  const chunks=[]
  let bytes=0
  for await(const chunk of response.body){
   bytes+=chunk.length
   if(bytes>3000000)return fail(502)
   chunks.push(chunk)
  }
  const body=Buffer.concat(chunks).toString('utf8')
  const isJson=path.startsWith('/embed-2/')
  const isVtt=path.startsWith('/stream/subs.vtt')
  const out=isJson||isVtt?body:rewriteManifest(body)
  return new Response(out,{
   status:200,
   headers:{
    ...headers,
    'Content-Type':(isJson?'application/json':isVtt?'text/vtt':'application/vnd.apple.mpegurl')+'; charset=utf-8'
   }
  })
 }catch{return fail(502)}
 finally{
  clearTimeout(timer)
  request.signal.removeEventListener('abort',cancel)
 }
}
