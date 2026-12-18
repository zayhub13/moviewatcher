'use strict'
// Calendar entries never enter the playable catalog. These announced dates
// also give the calendar a small offline schedule when there is no cache.
const releases=(()=>{
 const sources={
  box:'https://www.the-numbers.com/movies/release-schedule',
  box27:'https://www.the-numbers.com/movies/release-schedule/2027',
  stream:'https://www.tomsguide.com/news/new-tv-shows',
  winter:'https://www.crunchyroll.com/news/seasonal-lineup/2026/12/15/winter-2027-anime-crunchyroll',
  poser:'https://www.netflix.com/tudum/articles/poser-tv-show-plot-release-date-news',
  three:'https://about.netflix.com/en/news/netflix-texas-book-festival-the-innocent-3-body-problem',
  palace:'https://about.netflix.com/en/news/the-place-of-secrets-release-on-netflix-on-22-january',
  beerus:'https://www.gamesradar.com/entertainment/anime-shows/dragon-ball-super-beerus-release-date-time-schedule/'
 }
 const announced=[
  ['2026-12-16','series','Beast Games','Season 3 · Prime Video','stream'],
  ['2026-12-17','series','Unaccustomed Earth','Premiere · Netflix','stream'],
  ['2026-12-17','series','Ted: The Animated Series','Premiere · Peacock','stream'],
  ['2026-12-18','movies','Avengers: Doomsday','US theaters','box'],
  ['2026-12-18','movies','Dune: Part Three','US theaters','box'],
  ['2026-12-18','movies','Ray Gunn','Netflix','stream'],
  ['2026-12-19','anime','Dragon Ball Super: Beerus','Episode 10 · Netflix','beerus'],
  ['2026-12-20','series','The Gilded Age','Season 4 finale · HBO','stream'],
  ['2026-12-23','movies','The Further Mis-adventures of Cliff Booth','Netflix','stream'],
  ['2026-12-24','series','Emily in Paris','Season 6 · Netflix','stream'],
  ['2026-12-25','movies','Jumanji: Open World','US theaters','box'],
  ['2026-12-25','series','Harry Potter and the Philosopher’s Stone','Premiere · HBO Max','stream'],
  ['2026-12-27','anime','Spirit Circle','Episodes 1–7 · Crunchyroll','winter'],
  ['2026-12-30','series','Mayfair Witches','Season 3 · AMC+','stream'],
  ['2026-12-31','series','The Day','Premiere · Paramount+','stream'],
  ['2027-01-01','movies','Pendulum','US theaters','box27'],
  ['2027-01-02','anime','The Cat and the Dragon','Season 2 · Crunchyroll','winter'],
  ['2027-01-06','anime','SSS-Class Revival Hunter','Premiere · Crunchyroll','winter'],
  ['2027-01-07','series','Poser','Premiere · Netflix','poser'],
  ['2027-01-08','anime','Spirit Circle','Episode 8 · Crunchyroll','winter'],
  ['2027-01-09','anime','Mashle: Magic and Muscles','Season 3 · Crunchyroll','winter'],
  ['2027-01-10','anime','Shangri-La Frontier','Season 3 · Crunchyroll','winter'],
  ['2027-01-14','series','3 Body Problem','Season 2 · Netflix','three'],
  ['2027-01-15','movies','The Beekeeper 2','US theaters','box27'],
  ['2027-01-15','movies','Children of Blood and Bone','US theaters','box27'],
  ['2027-01-22','series','The Palace of Secrets','Premiere · Netflix','palace'],
  ['2027-01-22','movies','Animal Friends','US theaters','box27'],
  ['2027-01-29','movies','The Rescue','US theaters','box27'],
  ['2027-02-05','movies','Ice Age: Boiling Point','US theaters','box27'],
  ['2027-02-12','movies','Narnia: The Magician’s Nephew','US theaters','box27']
 ].map(([date,group,title,note,source])=>({date,group,title,note,url:sources[source]}))
 const pad=n=>String(n).padStart(2,'0')
 const key=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
 const dateOf=s=>new Date(s+'T12:00:00')
 const fmt=(s,opts)=>dateOf(s).toLocaleDateString('en-US',opts)
 const kinds=['movies','series','anime']
 const labels={movies:'Movie',series:'Series',anime:'Anime'}
 const jobs=new Map()
 const current=()=>key(new Date())
 async function premieres(group,year){
  const type=group==='movies'?'movie':'series'
  const {metas}=await api(cine+'/catalog/'+type+'/year/genre='+year+'.json')
  return metas.filter(m=>m&&m.name&&/^tt\d+$/.test(m.id)&&!m.adult&&!m.isAdult&&!(m.genres&&m.genres.includes('Adult'))&&m.released)
   .map(m=>({title:m.name,group,date:String(m.released).slice(0,10),note:'Premiere · Cinemeta',
    url:'https://www.imdb.com/title/'+m.id+'/',poster:httpsImage(m.poster)}))
 }
 async function animeDates(year){
  const query='query ($start:Int,$end:Int){Page(perPage:50){media(type:ANIME,isAdult:false,startDate_greater:$start,startDate_lesser:$end,sort:POPULARITY_DESC){id title{english romaji}startDate{year month day}coverImage{medium}}}}'
  const result=await aniRequest(query,{start:year*10000,end:(year+1)*10000})
  return result.filter(m=>m.startDate&&m.startDate.day&&m.startDate.month&&numberId(m.id)).map(m=>({
   group:'anime',date:[m.startDate.year,pad(m.startDate.month),pad(m.startDate.day)].join('-'),
   title:m.title.english||m.title.romaji,note:'Premiere · AniList',url:'https://anilist.co/anime/'+m.id,poster:httpsImage(m.coverImage&&m.coverImage.medium)
  }))
 }
 async function webEpisodes(date){
  const data=await api('https://api.tvmaze.com/schedule/web?date='+date)
  const shows=new Map()
  for(const ep of data){
   const s=(ep._embedded&&ep._embedded.show)||ep.show
   if(!s||!s.name||!numberId(s.id)||!['Scripted','Animation','Documentary'].includes(s.type)||(s.genres&&s.genres.includes('Adult')))continue
   const group=s.type==='Animation'&&s.language==='Japanese'?'anime':'series'
   const tag=ep.season&&ep.number?'S'+ep.season+' · E'+ep.number:'New episode'
   const existing=shows.get(s.id)
   if(existing){existing.note='Multiple episodes · TVmaze';continue}
   shows.set(s.id,{group,date,title:s.name,note:tag+' · TVmaze',poster:httpsImage(s.image&&s.image.medium),url:'https://www.tvmaze.com/shows/'+s.id})
  }
  return [...shows.values()]
 }
 async function animeEpisodes(date){
  const d=dateOf(date)
  const from=d.setHours(0,0,0,0)/1000
  const to=d.setDate(d.getDate()+1)/1000
  const query='query ($from:Int,$to:Int){Page(perPage:50){airingSchedules(airingAt_greater:$from,airingAt_lesser:$to,sort:TIME){episode media{id isAdult title{english romaji} coverImage{medium}}}}}'
  const {data}=await api('https://graphql.anilist.co',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query,variables:{from:from-1,to}})})
  return data.Page.airingSchedules.filter(e=>e.media&&!e.media.isAdult&&numberId(e.media.id)).map(e=>({
   date,group:'anime',title:e.media.title.english||e.media.title.romaji,note:'Episode '+e.episode+' · AniList',
   poster:httpsImage(e.media.coverImage&&e.media.coverImage.medium),url:'https://anilist.co/anime/'+e.media.id
  }))
 }
 // Refresh each feed independently. A failed request keeps its last good result.
 function request(id,loader,force){
  let job=jobs.get(id)
  if((job&&job.pending)||(!force&&job&&Date.now()-job.at<900000))return
  const saved=read('dates-'+id,null)
  job={items:(job&&job.items)||(saved&&saved.items)||[],at:Date.now(),pending:true}
  jobs.set(id,job)
  loader().then(items=>{
   job.items=items.filter(e=>typeof e.title==='string'&&/^\d{4}-\d\d-\d\d$/.test(e.date)&&key(dateOf(e.date))===e.date)
   if(id.length===5)write('dates-'+id,{items:job.items})
  }).catch(()=>{job.failed=true}).finally(()=>{
   job.pending=false
   if(page==='calendar')draw()
  })
 }
 function collect(){
  const events=new Map()
  const add=e=>{
   if(!e||!e.title||!kinds.includes(e.group)||!(e.date&&e.date.startsWith(month)))return
   const id=e.group+e.date+normalize(e.title)
   if(!events.has(id))events.set(id,e)
   else if(e.poster)events.get(id).poster=e.poster
  }
  announced.forEach(add)
  for(const job of jobs.values())job.items.forEach(add)
  for(const c of shelf('anime'))if(c.airTime&&c.airing)add({date:key(new Date(c.airTime*1000)),group:'anime',title:c.title,note:'Next episode · AniList',poster:c.poster,url:c.anilist?'https://anilist.co/anime/'+c.anilist:null})
  return [...events.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.title.localeCompare(b.title))
 }
 let month,selected,group,keys=[]
 function render(force=false){
  const parts=location.hash.split('/')
  group=kinds.includes(parts[1])?parts[1]:'all'
  const date=parts[2]||''
  const valid=/^20\d\d-(0[1-9]|1[012])(-\d\d)?$/.test(date)
  month=valid?date.slice(0,7):current().slice(0,7)
  selected=valid&&date.length===10&&key(dateOf(date))===date?date:''
  main.innerHTML='<div class="content page schedule" id="schedule"></div>'
  const year=Number(month.slice(0,4))
  keys=[]
  function queue(id,load){
   keys.push(id)
   request(id,load,force)
  }
  if(group==='all'||group==='movies')queue('m'+year,()=>premieres('movies',year))
  if(group==='all'||group==='series')queue('s'+year,()=>premieres('series',year))
  if(group==='all'||group==='anime')queue('a'+year,()=>animeDates(year))
  if(selected&&group!=='movies'){
   queue('tv'+selected,()=>webEpisodes(selected))
   if(group!=='series')queue('ani'+selected,()=>animeEpisodes(selected))
  }
  draw()
 }
 const link=(date,kind=group)=>'#calendar/'+kind+'/'+date
 const dot=g=>'<i class="mark '+g+'" aria-hidden="true"></i>'
 function entry(event){
  const url=typeof event.url==='string'&&/^https:\/\//.test(event.url)?esc(event.url):''
  const image=httpsImage(event.poster)
  return '<div class="release '+event.group+'">'+
   '<div class="release-art">'+icon(event.group)+(image?'<img loading="lazy" alt="" src="'+esc(image)+'">':'')+'</div>'+
   '<div><small>'+labels[event.group]+'</small><strong>'+esc(event.title)+'</strong><p>'+esc(event.note)+'</p></div>'+
   (url?'<a href="'+url+'" target="_blank" rel="noopener noreferrer" aria-label="Source for '+esc(event.title)+'" title="Release source">↗</a>':'')+'</div>'
 }
 function draw(){
  const root=$('#schedule')
  if(!root)return
  const focus=document.activeElement
  const active=focus&&root.contains(focus)?focus.getAttribute('href'):null
  const today=current(),first=dateOf(month+'-01')
  const shift=n=>key(new Date(first.getFullYear(),first.getMonth()+n,1)).slice(0,7)
  const days=new Date(first.getFullYear(),first.getMonth()+1,0).getDate()
  const events=collect().filter(e=>group==='all'||e.group===group)
  const byDay=new Map()
  for(const e of events){
   if(!byDay.has(e.date))byDay.set(e.date,[])
   byDay.get(e.date).push(e)
  }
  const monthName=fmt(month+'-01',{month:'long',year:'numeric'})
  const dates=[...byDay.keys()].filter(d=>selected?d===selected:month!==today.slice(0,7)||d>=today)
  const agenda=dates.map(date=>'<div class="release-day"><h3>'+(date===today?'Today · ':'')+fmt(date,{weekday:'long',month:'short',day:'numeric'})+'</h3>'+byDay.get(date).map(entry).join('')+'</div>').join('')
  let cells='<span></span>'.repeat((first.getDay()+6)%7)
  for(let n=1;n<=days;n++){
   const date=month+'-'+pad(n)
   const list=byDay.get(date)||[]
   const marks=[...new Set(list.map(e=>e.group))].map(dot).join('')
   cells+='<a class="cal-day'+(date<today?' past':'')+(date===selected?' chosen':'')+'" '+(date===today?'aria-current="date"':'')+' aria-label="'+monthName+' day '+n+', '+list.length+' listings" href="'+link(date===selected?month:date)+'">'+n+'<span>'+marks+'</span></a>'
  }
  const pending=keys.some(k=>jobs.get(k).pending)
  const failed=keys.some(k=>jobs.get(k).failed)
  const title=selected?fmt(selected,{month:'long',day:'numeric'}):month===today.slice(0,7)?'Coming up':monthName
  const empty=pending?'Checking schedules…':selected?'No listings for this day. Try another date.':'No listings yet. Select a day to check episode schedules.'
  root.innerHTML='<div class="cal-top"><h1>Release calendar</h1><a class="chip" href="'+link(today.slice(0,7))+'">This month</a></div>'+
   '<div class="filters calendar-filters">'+['all',...kinds].map(k=>'<a class="chip '+(group===k?'active':'')+'" href="'+link(selected||month,k)+'">'+(k==='all'?'All':dot(k)+pages[k])+'</a>').join('')+'</div>'+
   '<div class="cal-columns"><div class="cal-left"><div class="calendar-card"><div class="cal-top"><h2>'+monthName+'</h2><div class="tools"><a class="circle" href="'+link(shift(-1))+'" aria-label="Previous month">'+icon('left')+'</a><a class="circle" href="'+link(shift(1))+'" aria-label="Next month">'+icon('right')+'</a></div></div>'+
   '<div class="cal-grid">'+['Mo','Tu','We','Th','Fr','Sa','Su'].map(s=>'<b>'+s+'</b>').join('')+cells+'</div></div>'+
   '<p class="cal-info">Select a day for more episodes. Dates vary by region and may change.</p>'+
   '<div class="cal-status" role="status">'+(pending?'Updating schedule…':failed?'Some live schedules are unavailable.':'Showing selected releases.')+' <button id="update-dates" '+(pending?'disabled':'')+'>Refresh</button></div></div>'+
   '<div class="agenda"><div class="cal-top"><h2>'+title+'</h2>'+(selected?'<a class="link" href="'+link(month)+'">Show month</a>':'')+'</div>'+(agenda||'<p class="state">'+empty+'</p>')+'</div></div>'
  $('#update-dates').onclick=()=>render(true)
  if(active){const el=Array.from(root.querySelectorAll('a')).find(a=>a.getAttribute('href')===active);if(el)el.focus({preventScroll:true})}
 }
 return {render,draw}
})()
