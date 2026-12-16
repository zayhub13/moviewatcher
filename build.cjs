const fs=require('node:fs')
const path=require('node:path')
const output=path.join(__dirname,'dist')
fs.mkdirSync(output,{recursive:true})
// Ship only the browser files. Vercel bundles api/ separately.
const assets=['index.html','style.css','logo.svg','app.js','calendar.js']
for(const asset of assets)fs.copyFileSync(path.join(__dirname,asset),path.join(output,asset))
console.log('Built Jayi in dist ('+assets.length+' assets)')
