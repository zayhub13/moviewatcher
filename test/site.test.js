import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Script} from 'node:vm'
import {GET} from '../api/sources.js'
import {GET as aniweebGET} from '../api/aniweeb.js'

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8')
test('public entry point loads calendar and library in order',()=>{
 const html=read('index.html')
 const scripts=[...html.matchAll(/<script defer src="([^"?]+)/g)].map(m=>m[1])
 assert.deepEqual(scripts,['calendar.js','features.js','discovery.js','app.js'])
 for(const file of scripts)new Script(read(file),{filename:file})
 assert.doesNotMatch(read('app.js'),/jayiAccount|\/auth\//)
})
function request(path,headers={'X-Jayi':'lookup'}){
 const params=new URLSearchParams({mirror:'0',path})
 return new Request('https://example.org/api/sources?'+params,{headers})
}
test('lookup validates the request before contacting a provider',async()=>{
 assert.equal((await GET(request('movie/tt0054215.json',{}))).status,403)
 assert.equal((await GET(request('movie/invalid.json'))).status,400)
})
test('Vercel and the local server share the same bounded JSON response',async t=>{
 const upstream=t.mock.method(globalThis,'fetch',async()=>Response.json({
  streams:Array.from({length:90},(_,n)=>({name:'Example '+n}))
 }))
 const response=await GET(request('series/tt4158110:1:2.json'))
 assert.equal(response.status,200)
 assert.equal((await response.json()).streams.length,80)
 assert.equal(upstream.mock.callCount(),1)
 assert.equal(new URL(upstream.mock.calls[0].arguments[0]).pathname,'/stream/series/tt4158110:1:2.json')
})
test('aniweeb proxy validates paths and rewrites VidCloud manifest URLs',async t=>{
 assert.equal((await aniweebGET(new Request('https://example.org/api/aniweeb?path=https://evil.example/x'))).status,400)
 assert.equal((await aniweebGET(new Request('https://example.org/api/aniweeb?path=/stream/other.mp4'))).status,400)
 const upstream=t.mock.method(globalThis,'fetch',async()=>new Response(
  '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1200\n/stream/manifest.m3u8?t=abc123\n',
  {status:200,headers:{'Content-Type':'application/vnd.apple.mpegurl'}}
 ))
 const res=await aniweebGET(new Request('https://example.org/api/aniweeb?path='+encodeURIComponent('/stream/manifest.m3u8?t=root')))
 assert.equal(res.status,200)
 assert.equal(upstream.mock.callCount(),1)
 assert.equal(upstream.mock.calls[0].arguments[0],'https://vidcloud.sbs/stream/manifest.m3u8?t=root')
 const text=await res.text()
 assert.match(text,/\/api\/aniweeb\?path=%2Fstream%2Fmanifest\.m3u8%3Ft%3Dabc123/)
})
test('aniweeb proxy serves the bounded VidCloud source lookup',async t=>{
 const upstream=t.mock.method(globalThis,'fetch',async()=>Response.json({sources:[{file:'https://media.example/video.m3u8'}]}))
 const path='/embed-2/v3/e-1/getSources?id=21-1-1-sub'
 const res=await aniweebGET(new Request('https://example.org/api/aniweeb?path='+encodeURIComponent(path)))
 assert.equal(res.status,200)
 assert.equal(upstream.mock.calls[0].arguments[0],'https://vidcloud.sbs'+path)
 assert.deepEqual(await res.json(),{sources:[{file:'https://media.example/video.m3u8'}]})
})
