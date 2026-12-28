'use strict'
// Loaded before app.js. Read the current profile and catalog afresh for every view.
window.discovery=(()=>{
 const types={movies:'Movies',series:'Series',anime:'Anime'}
 const states={unseen:'Unwatched',planned:'Plan to watch',watching:'Watching',completed:'Completed',paused:'On hold',dropped:'Dropped'}
 const moods={
  'Lighthearted':['Comedy','Family','Slice of Life'],
  'Adventurous':['Adventure','Fantasy','Sci-Fi'],
  'Thrilling':['Thriller','Mystery','Crime'],
  'Scary':['Horror','Supernatural'],
  'Romantic':['Romance'],
  'Action-packed':['Action','Sport','Sports'],
  'Thoughtful':['Drama','History','Documentary','Psychological']
 }
 const limits=[15,30,45,60,90,120,150].map(n=>[String(n),n+' min or less'])
 // Offline short film runtimes from https://archive.blender.org/www/features-gallery/movies/index.html
 const shorts={tt1254207:10,tt1727587:15}
 const visible=c=>c&&!hub.hidden(c)&&(!c.date||c.date<=today)&&(!c.year||c.year<=yearNow)
 const available=()=>catalog.filter(visible)
 const textList=v=>String(v||'').split(/[,/|]/).map(s=>s.trim()).filter(Boolean)
 const countries=c=>textList(c.country).map(code=>{
  if(!/^[A-Z]{2}$/.test(code))return code
  try{return new Intl.DisplayNames(['en'],{type:'region'}).of(code)||code}catch{return code}
 })
 const unique=values=>Array.from(new Set(values)).sort((a,b)=>a.localeCompare(b))
 const genres=c=>textList(c.genre).map(s=>s==='Science Fiction'?'Sci-Fi':s)
 function duration(c){
  return c.minutes>0?Math.ceil(c.minutes):shorts[c.id]||runtimeMinutes(c.time)
 }
 function facts(c){
  const minutes=duration(c)
  return [c.score>0&&Number(c.score).toFixed(1)+'/10',
   minutes&&(minutes+' min'+(groupOf(c)==='movies'||c.format==='MOVIE'?'':' per episode'))].filter(Boolean).join(' · ')
 }
 function lifecycle(c){
  const status=String(c.status||'').toLowerCase().replace(/_/g,' ')
  if(['returning series','ongoing','releasing','airing','running','continuing','currently airing'].includes(status)||c.airing)return 'ongoing'
  if(['completed','finished','ended','cancelled','canceled','finished airing','released'].includes(status)||groupOf(c)==='movies'||c.format==='MOVIE')return 'finished'
  return ''
 }
 // Parse the profile once per pass. Reading the full episode map for each card
 // gets expensive for viewers with hundreds of completed episodes.
 function viewing(){
  const shelf=hub.read('shelf',{})
  const finished={...hub.read('finished',{})}
  const history=new Set()
  for(const v of visits||[]){
   history.add(v.id)
   if(v.status==='Finished'&&v.key)finished[v.key]=true
  }
  function state(c){
   if(shelf[c.id])return shelf[c.id]
   const episodes=c.eps||[c]
   if(episodes.length&&episodes.every((_,i)=>finished[progressKey(c,i)])&&!c.unknownCount)return 'completed'
   if(history.has(c.id)||episodes.some((_,i)=>finished[progressKey(c,i)]||pos(c,i)))return 'watching'
   return saved.has(c.id)?'planned':''
  }
  return {state,history}
 }
 const released=c=>seasonDates.get(c.id)||Number(c.year)*10000||Infinity
 const byRelease=(a,b)=>released(a)-released(b)
 function laterSeason(c){
  if(groupOf(c)!=='anime')return false
  const first=seasonMembers(c).filter(visible).sort(byRelease)[0]
  return first&&first!==c
 }

 // One vote per title, even after a long run of episodes. Avoid ranking a new
 // profile by raw catalog frequency (the offline library has many horror titles).
 function ranking(){
  const weights=new Map(),{history,state}=viewing()
  const add=(key,value)=>weights.set(key,(weights.get(key)||0)+value)
  function learn(c,value){
   if(!visible(c)||state(c)==='dropped')return
   add(groupOf(c),value*.4)
   for(const g of genres(c))add(g,value)
  }
  let index=0
  for(const id of history)learn(find(id),3/Math.sqrt(++index))
  for(const id of saved)learn(find(id),1.5)
  const charts=new Map()
  for(const group of Object.keys(types)){
   popularShelf(group).forEach((c,i)=>charts.set(c.id,1/(1+i)))
  }
  const value=c=>{
   const g=genres(c)
   const affinity=g.reduce((n,k)=>n+(weights.get(k)||0),0)/Math.sqrt(g.length||1)
   return affinity+(weights.get(groupOf(c))||0)+(charts.get(c.id)||0)+(+c.score||0)/100
  }
  const sort=items=>items.map(c=>({c,score:value(c)})).sort((a,b)=>b.score-a.score).map(item=>item.c)
  return {sort,state}
 }
 function recommendations(limit=12){
  const rank=ranking()
  const choices=available().filter(c=>!rank.state(c)&&!laterSeason(c))
  return rank.sort(choices).slice(0,limit)
 }

 const select=(name,label,options,first='Any',value='')=>{
  const choices=first?['',...options]:options
  if(value&&!options.some(x=>(Array.isArray(x)?x[0]:x)===value))choices.push(value)
  const unavailable=!options.length&&!value
  if(unavailable)first='Unavailable'
  return '<label class="discover-field"><span>'+esc(label)+'</span><select name="'+name+'"'+(unavailable?' disabled':'')+'>'+choices.map(choice=>{
   const [id,title]=Array.isArray(choice)?choice:[choice,choice||first]
   return '<option value="'+esc(id)+'"'+(value===id?' selected':'')+'>'+esc(title)+'</option>'
  }).join('')+'</select></label>'
 }
 const batch=36
 let filters={},expanded=false,shown=batch
 const orderings=[['best','Best match'],['new','Newest'],['rated','Highest rated'],['short','Shortest'],['title','A to Z']]
 const extraKeys=['year','score','minutes','country','language','release','state']
 function matches(c,f,state){
  if(f.type&&groupOf(c)!==f.type)return false
  if(f.genre&&!genres(c).includes(f.genre))return false
  if(f.year&&+c.year!==+f.year)return false
  if(f.score&&!(+c.score>=+f.score))return false
  if(f.minutes&&(!duration(c)||duration(c)>+f.minutes))return false
  if(f.country&&!countries(c).includes(f.country))return false
  if(f.language&&!textList(c.language).includes(f.language))return false
  if(f.release&&lifecycle(c)!==f.release)return false
  if(f.state==='unseen')return ['','planned'].includes(state(c))
  return !f.state||state(c)===f.state
 }
 function sortTitles(items,rank){
  switch(filters.sort){
   case 'title':return items.sort((a,b)=>a.title.localeCompare(b.title))
   case 'short':return items.sort((a,b)=>(duration(a)||Infinity)-(duration(b)||Infinity))
   case 'new':return items.sort((a,b)=>(+b.year||0)-(+a.year||0))
   case 'rated':return items.sort((a,b)=>(+b.score||0)-(+a.score||0))
   default:return rank.sort(items)
  }
 }
 const shuffle='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="M3 6h2c6 0 8 12 14 12h2m-3-3 3 3-3 3M3 18h2c2 0 3-1 5-3M14 9c2-2 3-3 5-3h2m-3-3 3 3-3 3"/></svg>'
 const sliders='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8"><path d="M3 7h4m5 0h9M3 17h9m5 0h4"/><circle cx="9.5" cy="7" r="2.5"/><circle cx="14.5" cy="17" r="2.5"/></svg>'
 function advanced(items){
  const years=unique(items.map(c=>String(c.year||'')).filter(Boolean)).reverse()
  const field=(key,label,options)=>select(key,label,options,'Any',filters[key])
  return field('year','Release year',years)+
   field('score','Minimum rating',items.some(c=>c.score>0)?[5,6,7,8,9].map(n=>[String(n),n+'+ / 10']):[])+
   field('minutes','Runtime',limits)+
   field('country','Country',unique(items.flatMap(countries)))+
   field('language','Language',unique(items.flatMap(c=>textList(c.language))))+
   field('release','Release status',[['ongoing','Ongoing'],['finished','Finished']])+
   field('state','Watch status',Object.entries(states))
 }
 function render(){
  const items=available()
  const tabs=[['','All'],...Object.entries(types)]
  const current=main.querySelector('.discover-page')
  const focus=current&&current.contains(document.activeElement)?document.activeElement:null
  main.innerHTML='<div class="content page discover-page">'+
   '<div class="discover-header"><h1>Discover</h1><button class="btn gold" id="discover-shuffle">'+shuffle+'Surprise me</button></div>'+
   '<div class="discover-tools"><div role="group" aria-label="Title type" class="discover-tabs">'+
   tabs.map(([id,label])=>'<button data-type="'+id+'" aria-pressed="'+((filters.type||'')===id)+'">'+label+'</button>').join('')+'</div>'+
   '<div class="discover-controls">'+
   select('genre','Genre',unique(items.flatMap(genres)),'All genres',filters.genre)+
   '<button id="discover-expand" aria-expanded="'+expanded+'" aria-controls="discover-extra"></button></div></div>'+
   '<div id="discover-extra"'+(expanded?'':' hidden')+'><div class="discover-fields">'+advanced(items)+'</div>'+
   '<p>Runtime is per film or episode. Filters skip titles with missing details.</p></div>'+
   '<div class="discover-meta"><span role="status"></span><button id="discover-reset" class="link">Clear filters</button>'+
   select('sort','Sort by',orderings,'',filters.sort)+'</div>'+
   '<div id="discover-grid"></div><button class="btn" id="discover-more">Show more</button></div>'
  const view=main.querySelector('.discover-page')
  const get=s=>view.querySelector(s)
  const extra=get('#discover-extra'),toggle=get('#discover-expand'),more=get('#discover-more')
  const results=get('#discover-grid')
  function draw(){
   const rank=ranking()
   const list=sortTitles(items.filter(c=>matches(c,filters,rank.state)),rank)
   const count=extraKeys.filter(k=>filters[k]).length
   toggle.innerHTML=sliders+'Filters'+(count?' ('+count+')':'')
   get('#discover-reset').hidden=!count&&!filters.type&&!filters.genre
   get('[role=status]').textContent=list.length.toLocaleString()+(list.length===1?' title':' titles')
   results.innerHTML=list.length?'<div class="grid">'+list.slice(0,shown).map(c=>{
    const meta=facts(c)
    return '<div class="discover-item">'+card(c)+(meta?'<small>'+esc(meta)+'</small>':'')+'</div>'
   }).join('')+'</div>':'<div class="empty">'+icon('search')+'<h2>No matching titles</h2><p>Try a different filter or clear your selection.</p></div>'
   more.hidden=shown>=list.length
  }
  view.onchange=e=>{
   if(e.target.tagName!=='SELECT')return
   filters[e.target.name]=e.target.value
   shown=batch
   draw()
  }
  for(const tab of view.querySelectorAll('[data-type]'))tab.onclick=()=>{
   filters.type=tab.dataset.type
   for(const b of view.querySelectorAll('[data-type]'))b.setAttribute('aria-pressed',b===tab)
   shown=batch
   draw()
  }
  toggle.onclick=()=>{
   expanded=!expanded
   toggle.setAttribute('aria-expanded',expanded)
   extra.hidden=!expanded
  }
  get('#discover-reset').onclick=()=>{
   filters={}
   shown=batch
   render()
   main.querySelector('.discover-tabs button').focus({preventScroll:true})
  }
  more.onclick=()=>{
   const next=shown
   shown+=batch
   draw()
   results.querySelectorAll('.card')[next].focus({preventScroll:true})
  }
  get('#discover-shuffle').onclick=()=>surprise()
  draw()
  if(focus){
   const target=focus.name?get('select[name="'+focus.name+'"]'):focus.id?get('#'+focus.id):
    [...view.querySelectorAll('[data-type],[data-open]')].find(el=>el.dataset.type!==undefined?el.dataset.type===focus.dataset.type:el.dataset.open===focus.dataset.open)
   if(target)target.focus({preventScroll:true})
  }
 }

 function surprise(){
  const inDiscover=page==='discover'
  const defaults=inDiscover?filters:{}
  const narrowed=inDiscover&&['year','score','genre','country','language','release','state'].some(k=>filters[k])
  modal('<div class="box discover-picker"><div class="split"><h2>Surprise me</h2>'+closeBtn+'</div>'+
   '<div class="discover-fields">'+select('mood','Mood',Object.keys(moods),'Any mood')+
   select('minutes','Time available',limits,'Any length',defaults.minutes)+
   select('type','Type',Object.entries(types),'All types',defaults.type)+'</div>'+
   (narrowed?'<label class="discover-keep"><input type="checkbox" checked> Keep other Discover filters</label>':'')+
   '<p>Time is per film or episode. Completed and dropped titles are skipped.</p>'+
   '<button class="btn gold" id="discover-pick">'+shuffle+'Pick for me</button>'+
   '<div class="discover-choice" aria-live="polite"></div></div>')
  const picker=panel.querySelector('.discover-picker')
  const value=name=>picker.querySelector('select[name="'+name+'"]').value
  const keep=picker.querySelector('input')
  const output=picker.querySelector('.discover-choice')
  const button=picker.querySelector('#discover-pick')
  let previous
  picker.onchange=()=>{
   output.replaceChildren()
   button.innerHTML=shuffle+'Pick for me'
   button.disabled=false
  }
  button.onclick=()=>{
   const mood=moods[value('mood')]
   const rules={...(keep&&keep.checked?filters:{}),type:value('type'),minutes:value('minutes')}
   const {state,history}=viewing()
   const choices=available().filter(c=>matches(c,rules,state)&&!['completed','dropped'].includes(state(c))&&
    (!laterSeason(c)||saved.has(c.id)||history.has(c.id))&&
    (!mood||genres(c).some(g=>mood.includes(g))))
   if(!choices.length){
    output.innerHTML='<p>No matches. Try a different mood, allow more time or relax your filters.</p>'
    return
   }
   const pool=choices.length>1?choices.filter(c=>c!==previous):choices
   const pick=pool[Math.floor(Math.random()*pool.length)]
   previous=pick
   const details=[pick.year,pick.genre,facts(pick)].filter(Boolean).join(' · ')
   output.innerHTML='<div class="synopsis"><div class="cover">'+posterImg(pick)+'</div><div><h3>'+esc(pick.title)+'</h3>'+
    '<p>'+esc(details)+'</p><button data-open="'+esc(pick.id)+'" class="btn">View details '+icon('right')+'</button></div></div>'
   button.innerHTML=choices.length>1?shuffle+'Pick again':'Only match'
   button.disabled=choices.length===1
   output.scrollIntoView({block:'nearest'})
  }
 }

 // Keep films and side stories out of the player’s season/episode numbering.
 function order(c){
  if(!c||groupOf(c)!=='anime'||!visible(c))return ''
  return '<details class="discover-order" data-order="'+esc(c.id)+'"><summary>Watch order'+icon('right')+'</summary>'+
   '<div aria-live="polite"></div></details>'
 }
 function renderOrder(el,c,items,note){
  const list=Array.from(items.values()).filter(visible).sort(byRelease)
  const {state}=viewing()
  const rows=list.map(item=>{
   const format=seasonLabels.get(item.id)||animeFormats[item.format]||'Anime'
   const label=[item.year,format,state(item)==='completed'?'Watched':''].filter(Boolean).join(' · ')
   const current=item.id===c.id
   const title='<strong>'+esc(item.title)+'</strong><small>'+esc(label)+'</small>'
   return '<li>'+(current?'<div aria-current="step">'+title+'</div>':
    '<button data-open="'+esc(item.id)+'"><span>'+title+'</span>'+icon('right')+'</button>')+'</li>'
  }).join('')
  el.innerHTML='<p>Suggested release order'+(note?' · '+esc(note):'')+'</p><ol>'+rows+'</ol>'
 }
 async function loadOrder(details){
  const c=find(details.dataset.order)
  if(!visible(c))return
  const el=details.querySelector('div')
  const series=seasonMembers(c).filter(visible)
  const items=new Map(series.map(item=>[item.id,item]))
  const active=()=>details.open&&details.isConnected&&el===details.querySelector('div')
  renderOrder(el,c,items,'Checking related titles…')
  try{
   // Share app.js's cached relation query. Only follow one additional batch
   // for films with sequels or a special pointing back to its parent series.
   const visited=new Set()
   let pending=series
   for(let n=0;n<2&&pending.length;n++){
    const query=pending.slice(0,20)
    for(const item of query)visited.add(item.id)
    const roots=await seasonRelations(query)
    if(!active())return
    if(!roots.length&&n===0)throw Error('No related data')
    pending=[]
    for(const root of roots){
     const parent=query.find(i=>(i.mal&&i.mal===root.idMal)||(i.anilist&&i.anilist===root.id))
     if(!parent)continue
     if(seasonDate(root))seasonDates.set(parent.id,seasonDate(root))
     for(const edge of root.relations&&root.relations.edges||[]){
      const m=edge.node
      if(!m||m.type!=='ANIME'||!['SEQUEL','PREQUEL','PARENT','SIDE_STORY','SPIN_OFF'].includes(edge.relationType))continue
      if(!['MOVIE','TV','TV_SHORT','ONA','OVA','SPECIAL'].includes(m.format))continue
      const item=animeRecord(m)
      if(!visible(item)||items.has(item.id)||seasonDate(m)>Number(today.replace(/-/g,'')))continue
      if(!find(item.id))merge([item])
      const related=find(item.id)
      if(!visible(related))continue
      if(seasonDate(m))seasonDates.set(related.id,seasonDate(m))
      items.set(related.id,related)
      if(!visited.has(related.id)&&['SEQUEL','PREQUEL','PARENT'].includes(edge.relationType))pending.push(related)
     }
    }
   }
   if(active())renderOrder(el,c,items,items.size===1?'No other releases found':'')
  }catch{
   if(active())renderOrder(el,c,items,'Showing available titles only')
  }
 }
 document.addEventListener('toggle',e=>{
  if(e.target.matches?.('.discover-order[open]'))loadOrder(e.target)
 },true)
 return {render,surprise,recommendations,order}
})()
