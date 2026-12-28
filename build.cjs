const fs=require('node:fs')
const path=require('node:path')
const output=path.join(__dirname,'dist')
fs.mkdirSync(output,{recursive:true})
// Ship only the browser files. Vercel bundles api/ separately.
const assets=['index.html','features.css','features.js','discovery.css','discovery.js','style.css','logo.svg','covers.webp','library.webp','skyline.webp','scenes.webp','anime.webp','app.js','calendar.js']
for(const asset of assets)fs.copyFileSync(path.join(__dirname,asset),path.join(output,asset))
// The source server runs without npm packages. Load analytics only in bundled builds.
const analyticsModule=path.join(__dirname,'node_modules','@vercel','analytics','dist','index.mjs')
if(fs.existsSync(analyticsModule)||process.env.VERCEL){
 fs.copyFileSync(analyticsModule,path.join(output,'vercel-analytics.mjs'))
 fs.copyFileSync(path.join(__dirname,'analytics.js'),path.join(output,'analytics.js'))
 const html=path.join(output,'index.html')
 fs.writeFileSync(html,fs.readFileSync(html,'utf8').replace('</head>','<script type="module" src="analytics.js"></script>\n</head>'))
}else console.warn('Building locally without Vercel Analytics. Run npm ci to include it.')
console.log('Built Jayi in dist')
