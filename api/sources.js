// Both the desktop server and Vercel call this endpoint. Only fixed JSON
// catalogs are allowed. Never take a destination URL from the browser.
const indexes=[
 'https://87d6a6ef6b58-webstreamrmbg.baby-beamup.club',
 'https://87d6a6ef6b58-webstreamrmbg-dev.baby-beamup.club'
]
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}

export async function GET(request){
 const params=new URL(request.url).searchParams
 const mirror=params.get('mirror'),path=params.get('path')
 const fail=status=>new Response(null,{status,headers})
 if(request.headers.get('x-jayi')!=='lookup')return fail(403)
 if(!/^[01]$/.test(mirror)||!/^(movie\/tt\d{5,12}|series\/tt\d{5,12}:\d{1,4}:\d{1,5})\.json$/.test(path))return fail(400)
 const abort=new AbortController()
 const cancel=()=>abort.abort()
 const timer=setTimeout(cancel,11000)
 request.signal.addEventListener('abort',cancel,{once:true})
 try{
  const response=await fetch(indexes[Number(mirror)]+'/stream/'+path,{
   redirect:'error',signal:abort.signal,headers:{Accept:'application/json'}
  })
  if(!response.ok||!response.headers.get('content-type')?.includes('application/json'))return fail(502)
  const chunks=[]
  let bytes=0
  for await(const chunk of response.body){
   bytes+=chunk.length
   if(bytes>3000000)return fail(502)
   chunks.push(chunk)
  }
  const {streams}=JSON.parse(Buffer.concat(chunks).toString())
  if(!Array.isArray(streams))return fail(502)
  return Response.json({streams:streams.slice(0,80)},{headers})
 }catch{return fail(502)}
 finally{
  clearTimeout(timer)
  request.signal.removeEventListener('abort',cancel)
 }
}
