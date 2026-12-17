const fs=require('node:fs')
const path=require('node:path')
const output=path.join(__dirname,'dist')
fs.mkdirSync(output,{recursive:true})
// Ship only the browser files. Vercel bundles api/ separately.
const assets=['index.html','style.css','logo.svg','app.js','calendar.js','analytics.js']
for(const asset of assets)fs.copyFileSync(path.join(__dirname,asset),path.join(output,asset))
// Copy Vercel Analytics module
const analyticsModule=path.join(__dirname,'node_modules','@vercel','analytics','dist','index.mjs')
fs.copyFileSync(analyticsModule,path.join(output,'vercel-analytics.mjs'))
console.log('Built Jayi in dist ('+assets.length+' assets + analytics module)')
