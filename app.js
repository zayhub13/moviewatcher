'use strict'
if(!Array.prototype.flat)Array.prototype.flat=function(d=1){return d>0?this.reduce((a,v)=>a.concat(Array.isArray(v)?v.flat(d-1):v),[]):this.slice()}
if(!Array.prototype.flatMap)Array.prototype.flatMap=function(fn,t){return this.map(fn,t).flat(1)}
if(typeof Element!=='undefined'&&!Element.prototype.replaceChildren){
 Element.prototype.replaceChildren=function(...nodes){
  while(this.firstChild)this.removeChild(this.firstChild)
  for(const n of nodes)this.appendChild(typeof n==='string'?document.createTextNode(n):n)
 }
}
if(typeof AbortController==='undefined'){
 window.AbortController=function(){
  const listeners=[]
  this.signal={aborted:false,addEventListener(_,fn){listeners.push(fn)},removeEventListener(_,fn){const i=listeners.indexOf(fn);if(i>=0)listeners.splice(i,1)}}
  this.abort=()=>{if(this.signal.aborted)return;this.signal.aborted=true;for(const fn of listeners.slice())fn()}
 }
}
const $=s=>document.querySelector(s)
const main=$('main'), panel=$('#panel')
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icons={
 shield:'<path d="M12 2 3.5 5.5v6q0 6.5 8.5 10.5 8.5-4 8.5-10.5v-6z"/><path d="m8.5 12 2.5 2.5 5-5"/>',
 chart:'<path d="M4 20V10m8 10V4m8 16v-7" stroke-width="3"/>',
 people:'<circle cx="9" cy="8" r="4"/><path d="M2 20v-2q0-4 7-4t7 4v2M16 4q6 4 0 8m2 2q4 1 4 5"/>',
 send:'<path d="M22 2 2 10l8 4 4 8zM10 14 22 2"/>',
 grid:'<path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z"/>',
 settings:'<path d="M3 7h3m6 0h9M3 17h10m6 0h2"/><circle cx="9" cy="7" r="3"/><circle cx="16" cy="17" r="3"/>',
 inbox:'<path d="m3 12 4-8h10l4 8v8H3zM3 12h5l2 3h4l2-3h5"/>',
 review:'<path d="M3 4h18v13H9l-6 4zM7 9h10m-10 4h6"/>',
 sync:'<path d="M3 5v6h6m12 8v-6h-6M3 11a9 9 0 0 1 16-5m2 7a9 9 0 0 1-16 5"/>',
 logout:'<path d="M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5"/>',
 eye:'<path d="M2 12q10-16 20 0-10 16-20 0Z"/><circle cx="12" cy="12" r="3"/>',
 compass:'<circle cx="12" cy="12" r="9.5"/><path d="m16 8-2 6-6 2 2-6z"/>',
 history:'<path d="M3 12a9 9 0 1 1 3 6.7M3 5v7h7m2-5v5l3 2"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.2"/>',
 pause:'<path d="M8 5v14m8-14v14" stroke-width="4"/>',
 forward:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
 expand:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
 shrink:'<path d="M4 9h5V4m11 5h-5V4M9 20v-5H4m11 5v-5h5"/>',
 search:'<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
 plus:'<path d="M5 12h14M12 5v14"/>', check:'<path d="m4 12 5 5L20 6"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',
 play:'<path d="M6 4q0-2 2-1l13 8q1.5 1 0 2L8 21q-2 1-2-1z" fill="currentColor" stroke="none"/>',
 left:'<path d="m15 6-6 6 6 6"/>',right:'<path d="m9 6 6 6-6 6"/>',
 home:'<path d="m3 10 9-8 9 8v11h-6v-7H9v7H3z"/>',
 movies:'<path d="M3 10h18v10H3zM3 10 2 6l18-4 1 4zM6 5l4 3m3-4 4 3"/>',
 series:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="m9 2 3 3 3-3M8 22h8"/>',
 list:'<path d="M5 3h14v19l-7-5-7 5z"/>',
}
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85" fill="none" stroke-linecap="round" stroke-linejoin="round">'+icons[k]+'</svg>'
icons.anime='<path d="M12 2l2.9 6.3 7 1-5 5 1.2 7L12 18l-6.1 3.3 1.2-7-5-5 7-1z"/>'
icons.calendar='<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M8 14h1m3 0h1m3 0h1M8 17h1m3 0h1"/>'
const pages={home:'Home',movies:'Movies',series:'Series',anime:'Anime',calendar:'Calendar',list:'My List',search:'Search'}
$('nav').innerHTML=Object.entries(pages).filter(([k])=>k!=='search').map(([k,v])=>`<a href="#${k}">${icon(k)}${v}</a>`).join('')
$('#search').innerHTML=icon('search')+'<span>Search all</span>'
// Older desktop processes can still serve the core player while they wait for a restart.
const hub=window.jayiLibrary||(()=>{
 const noop=()=>{},blank=()=>'',no=()=>false
 $('.identity')?.remove()
 return {pages:{},read:(k,d)=>{try{return JSON.parse(localStorage.getItem('jayi-'+k))??d}catch{return d}},
  write:(k,v)=>{try{localStorage.setItem('jayi-'+k,JSON.stringify(v));return true}catch{return false}},
  gate:no,hidden:no,finished:no,spoiler:no,filterList:()=>true,episodeName:(c,e)=>esc(e.title),
  rows:blank,links:blank,filters:blank,tools:blank,boot:async()=>{},
  played:noop,remembered:noop,savedChange:noop,changeSeason:noop,notice:noop,watch:noop,beforePlayer:noop,endWatch:noop}
})()
Object.assign(pages,hub.pages)
const {read,write}=hub
const header=$('header'),toTop=$('#to-top')
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
function updateScroll(){
 const distance=document.documentElement.scrollHeight-innerHeight
 const progress=distance>0?Math.max(0,Math.min(1,scrollY/distance)):0
 header.classList.toggle('scrolled',scrollY>24)
 header.style.setProperty('--progress',progress)
 toTop.hidden=scrollY<500||page==='watch'||page==='welcome'
 toTop.style.setProperty('--remaining',100*(1-progress))
}
window.addEventListener('scroll',updateScroll,{passive:true})
window.addEventListener('resize',updateScroll)
toTop.onclick=()=>window.scrollTo({top:0,behavior:reducedMotion.matches?'auto':'smooth'})

const saved=new Set(read('list',[])), progress=read('progress',{})
const historyLimit=100
let visits=read('history',null)
let slide=0, page='home', filter='All', timer
// The starter catalog only contains identifiers and metadata. Player availability is separate.
const catalog=[]
const byId=new Map()
function addTitles(...items){
 for(const item of items){
  if(byId.has(item.id))continue
  byId.set(item.id,item)
  catalog.push(item)
 }
}
const shelves=['movies','series','anime']
const groupOf=c=>c.group||(c.eps?'series':'movies')
const find=id=>byId.get(id)
const statusByFeed={}
const numberId=n=>/^[1-9]\d{0,9}$/.test(String(n))?Number(n):0
const backdrop=id=>'https://images.metahub.space/background/medium/'+id+'/img'
const cover=(id)=>'https://images.metahub.space/poster/medium/'+id+'/img'
function movie(id,tmdb,title,genre,desc){
 return {id,tmdb,title,year:2026,genre,desc,online:true,group:'movies',image:backdrop(id),time:'Movie'}
}
function episodes(count,season=1){
 return Array.from({length:count},(_,i)=>({season,n:i+1,num:season*10000+i+1,title:'S'+season+' · Episode '+(i+1)}))
}
function show(id,tmdb,title,year,genre,seasons){
 return {...movie(id,tmdb,title,genre),year,group:'series',time:'Series',eps:seasons.flatMap((n,i)=>episodes(n,i+1))}
}
function anime(mal,title,count,imdb,genre){
 return {id:'mal-'+mal,mal,imdb,title,year:2026,group:'anime',time:'Anime',genre,eps:episodes(count),online:true,image:backdrop(imdb)}
}
addTitles(
 movie('tt22084616',969681,'Spider-Man: Brand New Day','Action, Adventure','Peter Parker has given up his old life to protect New York. A new threat puts both his powers and his isolation to the test.'),
 movie('tt21357150',1368337,'The Odyssey','Adventure, Fantasy','After the Trojan War, Odysseus faces monsters and gods on the long voyage home to Ithaca.'),
 movie('tt26545593',1081003,'Supergirl','Action, Sci-Fi','An unlikely alliance draws Kara Zor-El into a pursuit across the galaxy.'),
 movie('tt12042730',687163,'Project Hail Mary','Sci-Fi, Adventure','A teacher wakes up alone on a spacecraft with a mission he can barely remember. The survival of Earth depends on it.'),
 movie('tt30825738',1228710,'The Mandalorian and Grogu','Sci-Fi, Adventure','Din Djarin and Grogu venture into the galaxy on a mission for the New Republic.'),
 movie('tt28650488',1226863,'The Super Mario Galaxy Movie','Adventure, Animation','Mario and his friends take their next adventure beyond the Mushroom Kingdom.'),
 show('tt18923754',202555,'Daredevil: Born Again',2025,'Crime, Action',[9,8]),
 show('tt11737520',111110,'One Piece',2023,'Fantasy, Adventure',[8,8]),
 show('tt11198330',94997,'House of the Dragon',2022,'Fantasy, Drama',[10,8,8]),
 show('tt1190634',76479,'The Boys',2019,'Action, Drama',[8,8,8,8,8]),
 anime(59978,'Frieren: Beyond Journey’s End · Season 2',10,'tt22248376','Adventure, Fantasy'),
 anime(57658,'Jujutsu Kaisen · The Culling Game',12,'tt12343534','Action, Fantasy'),
 anime(55825,'Hell’s Paradise · Season 2',12,'tt13911284','Action, Fantasy'),
 anime(61316,'Re:Zero · Season 4',19,'tt5607616','Drama, Fantasy')
)
catalog[0].image='https://image.tmdb.org/t/p/original/63JYqhefGrbVg0YqZ3xWqn0pwT2.jpg'
catalog[0].time='2h 25m'
// Popular shelf defaults stay available when external catalog calls fail.
const popular={movies:[],series:[],anime:[]}
function addPopular(item,year,posterPath){
 if(year)item.year=year
 if(posterPath)item.poster='https://image.tmdb.org/t/p/w500/'+posterPath+'.jpg'
 popular[item.group].push(item.id)
 addTitles(item)
}
for(const [id,tmdb,title,year,genre,poster] of [
 ['tt15239678',693134,'Dune: Part Two',2024,'Sci-Fi, Adventure','1pdfLvkbY9ohJlCjQH2CZjjYVvJ'],
 ['tt10872600',634649,'Spider-Man: No Way Home',2021,'Action, Adventure','1g0dhYtq4irTY1GPXvft6k4YLjm'],
 ['tt6263850',533535,'Deadpool & Wolverine',2024,'Action, Comedy','8cdWjvZQUExUUTzyp4t6EDMubfO'],
 ['tt15398776',872585,'Oppenheimer',2023,'Drama, History','8Gxv8gSFCU0XGDykEGv7zR1n2ua'],
 ['tt9362722',569094,'Spider-Man: Across the Spider-Verse',2023,'Animation, Action','8Vt6mWEReuy4Of61Lnj5Xj704m8'],
 ['tt1630029',76600,'Avatar: The Way of Water',2022,'Sci-Fi, Adventure','t6HIqrRAclMCA60NsSmeqe9RmNV'],
 ['tt0816692',157336,'Interstellar',2014,'Sci-Fi, Drama','gEU2QniE6E77NI6lCU6MxlNBvIx'],
 ['tt4154796',299534,'Avengers: Endgame',2019,'Action, Adventure','or06FN3Dka5tukK1e9sl16pB3iy'],
 ['tt1375666',27205,'Inception',2010,'Sci-Fi, Action','oYuLEt3zVCKq57qu2F8dT7NIa6f'],
 ['tt1877830',414906,'The Batman',2022,'Action, Crime','74xTEgt7R36Fpooo50r9T25onhq']
])addPopular(movie(id,tmdb,title,genre),year,poster)
for(const [id,tmdb,title,year,genre,seasons,poster] of [
 ['tt4158110',62560,'Mr. Robot',2015,'Drama, Thriller',[10,12,10,13]],
 ['tt4574334',66732,'Stranger Things',2016,'Drama, Sci-Fi',[8,9,8,9,8]],
 ['tt0903747',1396,'Breaking Bad',2008,'Crime, Drama',[7,13,13,13,16],'ztkUQFLlC19CCMYHW9o1zWhJRNq'],
 ['tt0944947',1399,'Game of Thrones',2011,'Drama, Fantasy',[10,10,10,10,10,10,7,6],'1XS1oqL89opfnbLl8WnZY1O1uJx'],
 ['tt3581920',100088,'The Last of Us',2023,'Drama, Adventure',[9,7]],
 ['tt11280740',95396,'Severance',2022,'Sci-Fi, Thriller',[9,10]],
 ['tt10919420',93405,'Squid Game',2021,'Drama, Thriller',[9,7,6]],
 ['tt13443470',119051,'Wednesday',2022,'Mystery, Comedy',[8,8]],
 ['tt2085059',42009,'Black Mirror',2011,'Sci-Fi, Drama',[3,3,6,6,3,5,6]],
 ['tt3032476',60059,'Better Call Saul',2015,'Drama, Crime',[10,10,10,10,10,13]]
])addPopular(show(id,tmdb,title,year,genre,seasons),year,poster)
const animeTV={
 59978:[209867,2],57658:[95479,3],55825:[117465,2],61316:[65942,4],
 52299:[127532,1],16498:[1429,1],38000:[85937,1],1535:[13916,1],44511:[114410,1],
 40748:[95479,1],52991:[209867,1],50265:[120089,1],5114:[31911,1],30276:[63926,1]
}
for(const [mal,title,count,imdb,genre,year] of [
 [52299,'Solo Leveling',12,'tt21209876','Action, Fantasy',2024],
 [16498,'Attack on Titan',25,'tt2560140','Action, Drama',2013],
 [38000,'Demon Slayer: Kimetsu no Yaiba',26,'tt9335498','Action, Fantasy',2019],
 [1535,'Death Note',37,'tt0877057','Mystery, Thriller',2006],
 [44511,'Chainsaw Man',12,'tt13616990','Action, Horror',2022],
 [40748,'Jujutsu Kaisen',24,'tt12343534','Action, Fantasy',2020],
 [52991,'Frieren: Beyond Journey’s End',28,'tt22248376','Adventure, Fantasy',2023],
 [50265,'Spy × Family',12,'tt13706018','Action, Comedy',2022],
 [5114,'Fullmetal Alchemist: Brotherhood',64,'tt1355642','Adventure, Fantasy',2009],
 [30276,'One-Punch Man',12,'tt4508902','Action, Comedy',2015]
])addPopular(anime(mal,title,count,imdb,genre),year)
// Keep a known run of episodes available while live indexes supply newer ones.
addPopular({...anime(21,'One Piece',1000,'tt0388629','Adventure, Fantasy'),anilist:21,unknownCount:true,format:'TV'},1999)
// Each season keeps its own catalog ID, episode numbering and watch progress.
const seasonFamilies=new Map(),seasonLabels=new Map()
function linkSeasons(items){
 const family=new Set()
 for(const c of items)for(const id of seasonFamilies.get(c.id)||[c.id])family.add(id)
 for(const id of family)seasonFamilies.set(id,family)
}
function seedAnimeSeasons(){
 // MAL ID, year, episode count and display label for split seasons.
 const groups=[
  [52991,'Frieren: Beyond Journey’s End',[[52991],[59978]]],
  [40748,'Jujutsu Kaisen',[[40748],[51009,2023,23],[57658]]],
  [52299,'Solo Leveling',[[52299],[58567,2025,13]]],
  [55825,'Hell’s Paradise',[[46569,2023,13],[55825]]],
  [30276,'One-Punch Man',[[30276],[34134,2019,12],[52807,2025,12]]],
  [50265,'Spy × Family',[[50265,0,0,'Season 1 · Part 1'],[52009,2022,13,'Season 1 · Part 2'],[53887,2023,12,'Season 2'],[59027,2025,13,'Season 3']]],
  [16498,'Attack on Titan',[[16498],[25777,2017,12],[35760,2018,12,'Season 3 · Part 1'],[38524,2019,10,'Season 3 · Part 2'],[40028,2020,16,'Season 4 · Part 1'],[48583,2022,12,'Season 4 · Part 2']]],
  [38000,'Demon Slayer',[[38000],[49926,2021,7,'Season 2 · Mugen Train'],[49930,2021,11,'Season 2 · Entertainment District'],[51019,2023,11,'Season 3'],[55701,2024,8,'Season 4']]],
  [61316,'Re:Zero',[[31240,2016,25],[39587,2020,13,'Season 2 · Part 1'],[42203,2021,12,'Season 2 · Part 2'],[54857,2024,16,'Season 3'],[61316,0,0,'Season 4']]]
 ]
 for(const [sample,title,parts] of groups){
  const base=find('mal-'+sample)
  const family=parts.map(([mal,year,count,label],i)=>{
   label=label||'Season '+(i+1)
   let item=find('mal-'+mal)
   if(!item){
    item=anime(mal,title+(i?' · '+label:''),count,base.imdb,base.genre)
    item.year=year
    addTitles(item)
   }
   seasonLabels.set(item.id,label)
   return item
  })
  linkSeasons(family)
 }
}
seedAnimeSeasons()
find('tt4158110').desc='Elliot, a cybersecurity engineer living a double life, joins a mysterious group that aims to bring down a powerful corporation.'
find('tt22084616').poster='https://image.tmdb.org/t/p/w500/9JCQtDCSpPR2ld55yNlEg1VwcQo.jpg'
find('tt12042730').poster='https://image.tmdb.org/t/p/w500/yihdXomYb5kTeSivtFndMy5iDmf.jpg'
function popularShelf(group){
 return [...new Set([...popular[group],...read('chart-'+group,[])])].map(find).filter(Boolean)
}
// Keep the rank returned by the catalogs. The all-time charts have separate defaults.
const recentCharts={}
const recentPicks={
 movies:['tt12042730','tt21357150','tt22084616','tt28650488','tt26545593','tt30825738','tt31193180','tt26581740','tt10548174'],
 series:['tt18923754','tt27497448','tt31938062','tt33035373','tt21066182','tt31806037','tt19244304','tt27740241'],
 anime:['mal-59978','mal-57658','mal-58567','mal-55825','mal-61316','mal-59027','mal-52807']
}
addTitles(
 show('tt27497448',0,'A Knight of the Seven Kingdoms',2026,'Adventure, Fantasy',[6]),
 show('tt33035373',0,'His & Hers',2026,'Crime, Mystery',[6]),
 show('tt21066182',0,'Wonder Man',2026,'Action, Comedy',[8]),
 show('tt31938062',0,'The Pitt',2025,'Drama',[15,15]),
 show('tt31806037',0,'Adolescence',2025,'Crime, Drama',[4]),
 show('tt19244304',0,'It: Welcome to Derry',2025,'Horror, Mystery',[8]),
 show('tt27740241',0,'The Eternaut',2025,'Sci-Fi, Drama',[6])
)
function recentPopular(group){
 const chart=recentCharts[group]||read('chart-'+group,[])
 const airing=animePages.get('recent|')
 const ranked=group==='anime'?[...recentAnime,...chart,...(airing?airing.ids:[])]:chart
 return [...new Set([...ranked,...recentPicks[group]])].map(find).filter(c=>
  c&&c.group===group&&c.year>=yearNow-1&&c.year<=yearNow&&(!c.date||c.date<=today))
}
// Fixed media URLs work independently of the stream indexes.
const archive='https://archive.org/download/'
const blenderFilms='https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/'
const directPicks=[
 show('tt0046642',0,'Sherlock Holmes',1954,'Mystery, Crime',[39]),
 {...movie('tt1727587',0,'Sintel','Fantasy, Animation','A young traveler searches for a missing dragon. A short film by the Blender Foundation.'),year:2010},
 {...movie('tt0017925',0,'The General','Comedy, Adventure','Buster Keaton plays a railway engineer in pursuit of his stolen locomotive.'),year:1926},
 {...movie('tt0042869',0,'Quicksand','Crime, Drama','A mechanic borrows money from the till and finds himself caught in a series of escalating debts.'),year:1950},
 {...movie('tt1254207',0,'Big Buck Bunny','Animation, Comedy','A peaceful rabbit gets even with three troublemakers. A short film by the Blender Foundation.'),year:2008},
 {...movie('tt0047209',0,'Man in the Attic','Mystery, Thriller','A family in Victorian London begins to suspect the lodger staying upstairs.'),year:1953}
]
directPicks[0].eps[0].title='S1 · E1 · The Case of the Cunningham Heritage'
directPicks[0].eps[1].title='S1 · E2 · The Case of Lady Beryl'
addTitles(...directPicks)
function directSources(c,ep){
 const sources={
  tt1727587:[blenderFilms+'Sintel.mp4'],
  tt1254207:[blenderFilms+'BigBuckBunny.mp4'],
  tt0017925:[archive+'The_General_Buster_Keaton/The_General.mp4',archive+'TheGeneral_201312/The-General-v2.mp4'],
  tt0042869:[archive+'quicksand-1950-remastered-movie-720p-hd/quicksand-1950-remastered%20movie-720p-hd.mp4'],
  tt0047209:[archive+'man-in-the-attic-1953-restored-movie-720p-hd/man%20in%20the%20attic-1953-restored%20movie-720p-hd.mp4']
 }
 if(c.id==='tt0046642'&&ep){
  const urls=[archive+'SherlockHolmes1954-55/S'+String(ep.n).padStart(2,'0')+'.mp4']
  if(ep.n===1)urls.unshift(archive+'1954SherlockHolmesEp1_201604/%281954%29-Sherlock%20Holmes%20Ep%201.mp4')
  return urls
 }
 return sources[c.id]||[]
}
const featured=[0,1,2,3,4]
const seedIDs=new Set(catalog.map(c=>c.id))
const today=new Date().toISOString().slice(0,10)
const yearNow=Number(today.slice(0,4))
const cine='https://v3-cinemeta.strem.io'
const movieGenres=['Horror','Action','Adventure','Animation','Biography','Comedy','Crime','Documentary','Drama','Family','Fantasy','History','Mystery','Romance','Sci-Fi','Sport','Thriller','War','Western']
// Keep a selection available even if the provider is down. Live metadata
// can fill in descriptions, artwork and additional genres for these IDs.
for(const [id,title,year,second] of [
 ["tt31193180","Sinners",2025],
 ["tt26581740","Weapons",2025],
 ["tt9619824","Final Destination: Bloodlines",2025],
 ["tt10548174","28 Years Later",2025],
 ["tt27714946","The Monkey",2025],
 ["tt22898462","The Conjuring: Last Rites",2025],
 ["tt17526714","The Substance",2024],
 ["tt18412256","Alien: Romulus",2024],
 ["tt23468450","Longlegs",2024],
 ["tt29268110","Smile 2",2024],
 ["tt13433802","A Quiet Place: Day One",2024],
 ["tt23137390","Immaculate",2024],
 ["tt5040012","Nosferatu",2024],
 ["tt27911000","Terrifier 3",2024],
 ["tt10160976","The Nun II",2023],
 ["tt22687790","A Haunting in Venice",2023],
 ["tt4589218","Five Nights at Freddy's",2023],
 ["tt21807222","Saw X",2023],
 ["tt14209916","Cocaine Bear",2023],
 ["tt13405778","Insidious: The Red Door",2023],
 ["tt13345606","Evil Dead Rise",2023],
 ["tt17663992","Scream VI",2023],
 ["tt15474916","Smile",2022],
 ["tt15791034","Barbarian",2022],
 ["tt10954984","Nope",2022],
 ["tt13560574","X",2022],
 ["tt11245972","Scream",2022],
 ["tt15374070","Studio 666",2022],
 ["tt9764362","The Menu",2022],
 ["tt10665370","Halloween Ends",2022],
 ["tt10638522","Talk to Me",2022],
 ["tt10403420","Terrifier 2",2022],
 ["tt7069210","The Conjuring: The Devil Made Me Do It",2021],
 ["tt3811906","Malignant",2021],
 ["tt10665338","Halloween Kills",2021],
 ["tt7144666","The Black Phone",2021],
 ["tt8332922","A Quiet Place Part II",2020],
 ["tt1051906","The Invisible Man",2020],
 ["tt12749596","Host",2020],
 ["tt8772262","Midsommar",2019],
 ["tt6857112","Us",2019],
 ["tt7349950","It Chapter Two",2019],
 ["tt5606664","Doctor Sleep",2019],
 ["tt7984734","The Lighthouse",2019],
 ["tt7798634","Ready or Not",2019],
 ["tt8350360","Annabelle Comes Home",2019],
 ["tt8155288","Happy Death Day 2U",2019],
 ["tt8663516","Child's Play",2019],
 ["tt3387520","Scary Stories to Tell in the Dark",2019],
 ["tt1560220","Zombieland: Double Tap",2019],
 ["tt1502407","Halloween",2018],
 ["tt5814060","The Nun",2018],
 ["tt2798920","Annihilation",2018],
 ["tt7153766","Unsane",2018],
 ["tt4003440","The House That Jack Built",2018],
 ["tt5140878","Annabelle: Creation",2017],
 ["tt1396484","It",2017],
 ["tt5308322","Happy Death Day",2017],
 ["tt5715874","The Killing of a Sacred Deer",2017],
 ["tt5109784","Mother!",2017],
 ["tt4160708","Don't Breathe",2016],
 ["tt3065204","The Conjuring 2",2016],
 ["tt4972582","Split",2016],
 ["tt3289956","The Autopsy of Jane Doe",2016],
 ["tt4094724","The Purge: Election Year",2016],
 ["tt5215952","The Wailing",2016],
 ["tt4281724","Terrifier",2016],
 ["tt3567288","The Visit",2015],
 ["tt2554274","Crimson Peak",2015],
 ["tt3195644","Insidious: Chapter 3",2015],
 ["tt3850590","Krampus",2015],
 ["tt2321549","The Babadook",2014],
 ["tt3322940","Annabelle",2014],
 ["tt2975578","The Purge: Anarchy",2014],
 ["tt2870612","As Above, So Below",2014],
 ["tt0816711","World War Z",2013],
 ["tt1288558","Evil Dead",2013],
 ["tt2226417","Insidious: Chapter 2",2013],
 ["tt2184339","The Purge",2013],
 ["tt1939659","Carrie",2013],
 ["tt2023587","Mama",2013],
 ["tt2388715","Oculus",2013],
 ["tt1922777","Sinister",2012],
 ["tt1582507","House at the End of the Street",2012],
 ["tt1446714","Prometheus",2012],
 ["tt1259521","The Cabin in the Woods",2011],
 ["tt1262416","Scream 4",2011],
 ["tt1220634","Resident Evil: Afterlife",2010],
 ["tt0947798","Black Swan",2010],
 ["tt0780653","The Wolfman",2010],
 ["tt1179056","A Nightmare on Elm Street",2010],
 ["tt1536044","Paranormal Activity 2",2010],
 ["tt1477076","Saw 3D",2010],
 ["tt1127180","Drag Me to Hell",2009],
 ["tt1148204","Orphan",2009],
 ["tt0433362","Daybreakers",2009],
 ["tt1139668","The Unborn",2009],
 ["tt1233227","Saw VI",2009],
 ["tt0795351","Case 39",2009],
 ["tt1029234","Martyrs",2008],
 ["tt0482606","The Strangers",2008],
 ["tt1179904","Paranormal Activity",2007],
 ["tt0884328","The Mist",2007],
 ["tt0464141","The Orphanage",2007],
 ["tt0463854","28 Weeks Later",2007],
 ["tt0389722","30 Days of Night",2007],
 ["tt0890870","Saw IV",2007],
 ["tt0450385","1408",2007],
 ["tt0454841","The Hills Have Eyes",2006],
 ["tt0489270","Saw III",2006],
 ["tt0384537","Silent Hill",2006],
 ["tt0420294","The Texas Chainsaw Massacre: The Beginning",2006],
 ["tt0432348","Saw II",2005],
 ["tt0435625","The Descent",2005],
 ["tt0450278","Hostel",2005],
 ["tt0384806","The Amityville Horror",2005],
 ["tt0404032","The Exorcism of Emily Rose",2005],
 ["tt0391198","The Grudge",2004],
 ["tt0365748","Shaun of the Dead",2004],
 ["tt0363547","Dawn of the Dead",2004],
 ["tt0338526","Van Helsing",2004],
 ["tt0329101","Freddy vs. Jason",2003],
 ["tt0324216","The Texas Chainsaw Massacre",2003],
 ["tt0309593","Final Destination 2",2003],
 ["tt0309698","Identity",2003],
 ["tt0365376","A Tale of Two Sisters",2003],
 ["tt0289043","28 Days Later",2002],
 ["tt0120804","Resident Evil",2002],
 ["tt0286106","Signs",2002],
 ["tt0230600","The Others",2001],
 ["tt0263488","Jeepers Creepers",2001],
 ["tt0195714","Final Destination",2000],
 ["tt0134084","Scream 3",2000],
 ["tt0185937","The Blair Witch Project",1999],
 ["tt0167404","The Sixth Sense",1999],
 ["tt0162661","Sleepy Hollow",1999],
 ["tt0235198","Audition",1999],
 ["tt0178868","Ringu",1998],
 ["tt0120611","Blade",1998],
 ["tt0133751","The Faculty",1998],
 ["tt0120082","Scream 2",1997],
 ["tt0119081","Event Horizon",1997],
 ["tt0119345","I Know What You Did Last Summer",1997],
 ["tt0118583","Alien Resurrection",1997],
 ["tt0115963","The Craft",1996],
 ["tt0114608","Tales from the Crypt: Demon Knight",1995],
 ["tt0110148","Interview with the Vampire",1994],
 ["tt0103919","Candyman",1992],
 ["tt0103874","Dracula",1992],
 ["tt0106308","Army of Darkness",1992],
 ["tt0103644","Alien 3",1992],
 ["tt0100157","Misery",1990],
 ["tt0099253","Child's Play 2",1990],
 ["tt0100814","Tremors",1990],
 ["tt0098084","Pet Sematary",1989],
 ["tt0094862","Child's Play",1988],
 ["tt0094761","The Blob",1988],
 ["tt0096256","They Live",1988],
 ["tt0092991","Evil Dead II",1987],
 ["tt0093177","Hellraiser",1987],
 ["tt0093437","The Lost Boys",1987],
 ["tt0091064","The Fly",1986],
 ["tt0090605","Aliens",1986],
 ["tt0091083","From Beyond",1986],
 ["tt0089885","Re-Animator",1985],
 ["tt0087909","Phenomena",1985],
 ["tt0087800","A Nightmare on Elm Street",1984],
 ["tt0087363","Gremlins",1984],
 ["tt0087298","Friday the 13th: The Final Chapter",1984],
 ["tt0085333","Christine",1983],
 ["tt0086541","Videodrome",1983],
 ["tt0085382","Cujo",1983],
 ["tt0084516","Poltergeist",1982],
 ["tt0083972","Friday the 13th: Part 3",1982],
 ["tt0083624","Basket Case",1982],
 ["tt0083907","The Evil Dead",1981],
 ["tt0082010","An American Werewolf in London",1981],
 ["tt0082418","Friday the 13th Part 2",1981],
 ["tt0082495","Halloween II",1981],
 ["tt0082782","My Bloody Valentine",1981],
 ["tt0080761","Friday the 13th",1980],
 ["tt0078767","The Amityville Horror",1979],
 ["tt0077402","Dawn of the Dead",1978],
 ["tt0076786","Suspiria",1977],
 ["tt0074285","Carrie",1976],
 ["tt0075005","The Omen",1976],
 ["tt0073195","Jaws",1975],
 ["tt0072271","The Texas Chain Saw Massacre",1974],
 ["tt0071222","Black Christmas",1974],
 ["tt0070917","The Wicker Man",1973],
 ["tt0063350","Night of the Living Dead",1968],
 ["tt0063522","Rosemary's Baby",1968],
 ["tt0058279","Kwaidan",1964],
 ["tt0056869","The Birds",1963],
 ["tt0057129","The Haunting",1963],
 ["tt0054067","Black Sunday",1960],
 ["tt0049366","Invasion of the Body Snatchers",1956],
 ["tt0046876","Creature from the Black Lagoon",1954],
 ["tt0034398","The Wolf Man",1941],
 ["tt0026138","Bride of Frankenstein",1935],
 ["tt0021884","Frankenstein",1931],
 ["tt0021814","Dracula",1931],
 ["tt0013442","Nosferatu",1922],
 ["tt0010323","The Cabinet of Dr. Caligari",1920],
 ['tt7784604','Hereditary',2018,'Drama'],
 ['tt6644200','A Quiet Place',2018,'Sci-Fi'],
 ['tt5052448','Get Out',2017,'Thriller'],
 ['tt5700672','Train to Busan',2016,'Action'],
 ['tt4263482','The Witch',2015,'Fantasy'],
 ['tt3235888','It Follows',2014,'Mystery'],
 ['tt1457767','The Conjuring',2013,'Mystery'],
 ['tt1853739',"You're Next",2011,'Thriller'],
 ['tt1591095','Insidious',2010,'Mystery'],
 ['tt1156398','Zombieland',2009,'Comedy'],
 ['tt0387564','Saw',2004,'Mystery'],
 ['tt0298130','The Ring',2002,'Mystery'],
 ['tt0117571','Scream',1996,'Mystery'],
 ['tt0084787','The Thing',1982,'Sci-Fi'],
 ['tt0081505','The Shining',1980,'Drama'],
 ['tt0078748','Alien',1979,'Sci-Fi'],
 ['tt0077651','Halloween',1978,'Thriller'],
 ['tt0070047','The Exorcist',1973,'Drama'],
 ['tt0054215','Psycho',1960,'Mystery'],
 ['tt0024184','The Invisible Man',1933,'Sci-Fi']
])addTitles({...movie(id,0,title,second?'Horror, '+second:'Horror',''),year})
if(!Object.fromEntries)Object.fromEntries=entries=>{const o={};for(const [k,v] of entries)o[k]=v;return o}
if(!Promise.allSettled)Promise.allSettled=list=>Promise.all(list.map(p=>Promise.resolve(p).then(value=>({status:'fulfilled',value}),reason=>({status:'rejected',reason}))))
const api=async(url,opts={})=>{
 const ctl=typeof AbortController==='function'?new AbortController():null
 const timer=ctl?setTimeout(()=>ctl.abort(),9000):0
 try{
  const r=await fetch(url,ctl?{signal:ctl.signal,...opts}:opts)
  if(!r.ok)throw Error('Catalog unavailable')
  return r.json()
 }finally{clearTimeout(timer)}
}
const httpsImage=u=>typeof u==='string'&&/^https:\/\/(?:[\w.-]+\.)?(?:metahub\.space|tmdb\.org|anilist\.co|myanimelist\.net|strem\.io|media-amazon\.com|media-imdb\.com|tvmaze\.com|imdb\.com|anilistcdn\.com)\//.test(u)?u:null
// Poster images and landscape backdrops have separate sources.
const posterCache=read('posters-v1',{})
const pendingPosters=new Map()
const stampPosters=()=>write('posters-v1',Object.fromEntries(Object.entries(posterCache).slice(-400)))
const posterURL=c=>httpsImage(posterCache[c.id])||httpsImage(c.poster)||(c.mal?(c.imdb?cover(c.imdb):''):cover(c.id))
// Each sheet is a 3 x 3 grid of original alternate covers, in reading order.
const coverIds=[
 'tt0816692','tt15239678','tt1375666','tt21357150','tt15398776','tt12042730','tt1877830','tt4574334','tt11280740',
 'tt22084616','tt26545593','tt30825738','tt28650488','tt18923754','tt11737520','tt11198330','tt1190634','mal-59978',
 'mal-57658','mal-55825','mal-61316','mal-52299','mal-16498','mal-38000','mal-1535','mal-44511','mal-50265'
]
function coverArt(c){
 let n=coverIds.indexOf(c.id)
 if(n<0&&seasonFamilies.has(c.id))n=coverIds.indexOf([...seasonFamilies.get(c.id)].find(id=>coverIds.includes(id)))
 if(n<0)return ''
 const sheet=['cinema','library','animation'][Math.floor(n/9)]
 return `<span class="key-art ${sheet}" aria-hidden="true" style="background-position:${n%3*50}% ${Math.floor(n%9/3)*50}%"></span>`
}
function posterImg(c){
 const url=posterURL(c)
 return coverArt(c)+`<img alt="" decoding="async" loading="lazy" referrerpolicy="no-referrer" data-poster="${esc(c.id)}" ${url?'src="'+esc(url)+'"':''}>`
}
document.addEventListener('load',e=>{
 const img=e.target
 if(img.matches&&img.matches('img[data-poster],.hero>img'))img.classList.add('loaded')
},true)
function applyPoster(c,url){
 if(!c||!httpsImage(url))return
 posterCache[c.id]=url
 document.querySelectorAll('img[data-poster="'+c.id+'"]').forEach(img=>{
  if(img.src!==url){img.hidden=false;img.src=url}
 })
}
async function animeCovers(){
 const ids=catalog.filter(c=>c.mal&&!posterCache[c.id]&&!c.poster).map(c=>c.mal)
 if(!ids.length)return
 const query='query ($ids:[Int]) { Page(perPage:50) { media(idMal_in:$ids,type:ANIME,isAdult:false) { id idMal coverImage { extraLarge large } } } }'
 const r=await aniRequest(query,{ids:ids.slice(0,50)})
 for(const m of r){
  const c=find('mal-'+m.idMal)
  if(!c)continue
  c.anilist=numberId(m.id)
  applyPoster(c,((_t1)=>_t1==null?void 0:_t1.extraLarge)(m.coverImage)||((_t2)=>_t2==null?void 0:_t2.large)(m.coverImage))
 }
 stampPosters()
}
async function robotMetadata(){
 const record=await api('https://api.tvmaze.com/shows/1871?embed=episodes')
 if(((_t3)=>_t3==null?void 0:_t3.imdb)(record.externals)!=='tt4158110')return
 const item=find('tt4158110')
 applyPoster(item,((_t4)=>_t4==null?void 0:_t4.original)(record.image)||((_t5)=>_t5==null?void 0:_t5.medium)(record.image))
 stampPosters()
 for(const ep of ((_t6)=>_t6==null?void 0:_t6.episodes)(record._embedded)||[]){
  const target=item.eps.find(e=>e.n===ep.number&&e.season===ep.season)
  if(target&&ep.name)target.title='S'+ep.season+' · E'+ep.number+' · '+ep.name
 }
}
async function alternatePoster(c,bad){
 const id=c.imdb||c.id
 const sources=[]
 if(c.mal)sources.push(async()=> (await api('https://api.jikan.moe/v4/anime/'+c.mal)).data.images.jpg.large_image_url)
 if(id.startsWith('tt')){
  if(c.group==='series')sources.push(async()=> (await api('https://api.tvmaze.com/lookup/shows?imdb='+id)).image.original)
  sources.push(async()=>cover(id),async()=> (await api('https://api.imdbapi.dev/titles/'+id)).primaryImage.url)
 }
 for(const src of sources){
  try{
   const url=httpsImage(await src())
   if(!url||url===bad)continue
   const preload=new Image()
   preload.referrerPolicy='no-referrer'
   preload.src=url
   await preload.decode()
   applyPoster(c,url)
   stampPosters()
   return url
  }catch{}
 }
}
document.addEventListener('error',async e=>{
 const img=e.target
 if(img.matches&&img.matches('.release-art img,.start-screen img')){img.remove();return}
 if(img.matches&&img.matches('.hero img')){
  if(img.src!==backdrop(img.dataset.id))img.src=backdrop(img.dataset.id)
  else img.remove()
  return
 }
 if(!((_t9)=>_t9==null?void 0:_t9.poster)(img.dataset)||!img.isConnected)return
 const c=find(img.dataset.poster)
 img.hidden=true
 if(!c)return
 if(!pendingPosters.has(c.id))pendingPosters.set(c.id,alternatePoster(c,img.src))
 const url=await pendingPosters.get(c.id)
 if(url&&img.src!==url){img.src=url;img.hidden=false}
},true)
async function aniRequest(query,variables={}){
 const res=await api('https://graphql.anilist.co',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query,variables})})
 return res.data.Page.media
}
const animeFormats={TV:'TV',TV_SHORT:'TV short',MOVIE:'Film',OVA:'OVA',ONA:'Web series',SPECIAL:'Special',MUSIC:'Music'}
const animePages=new Map()
let recentAnime=[]
const animePageKey=(kind,term)=>kind+'|'+term.trim().toLowerCase()
function animeRecord(m){
 const mal=numberId(m.idMal),anilist=numberId(m.id)
 const name=((_t10)=>_t10==null?void 0:_t10.english)(m.title)||((_t11)=>_t11==null?void 0:_t11.romaji)(m.title)||((_t12)=>_t12==null?void 0:_t12.native)(m.title)
 const genres=m.genres||[]
 if(!name||(!mal&&!anilist)||m.isAdult||genres.includes('Hentai')||m.status==='NOT_YET_RELEASED')return
 const next=numberId(((_t13)=>_t13==null?void 0:_t13.episode)(m.nextAiringEpisode))
 if(next===1)return
 const count=next?next-1:numberId(m.episodes)
 const item=anime(mal,name,Math.min(count||1,10000),null,genres.join(', ')||'Anime')
 if(!mal)item.id='ani-'+anilist
 return {...item,anilist,score:Number(m.averageScore)/10||0,minutes:Number(m.duration)||0,country:m.countryOfOrigin||'',language:m.language||'',status:m.status||'',format:m.format,year:m.seasonYear||((_t14)=>_t14==null?void 0:_t14.year)(m.startDate)||'',unknownCount:!count&&m.format!=='MOVIE',
  time:animeFormats[m.format]||'Anime',airing:m.status==='RELEASING',airTime:((_t15)=>_t15==null?void 0:_t15.airingAt)(m.nextAiringEpisode),
  poster:httpsImage(((_t16)=>_t16==null?void 0:_t16.extraLarge)(m.coverImage)||((_t17)=>_t17==null?void 0:_t17.large)(m.coverImage)),image:httpsImage(m.bannerImage)}
}
async function animeCatalogPage(kind,term,pageNo,provider){
 const current=kind==='recent'
 if(provider!=='jikan'){
  try{
   const order=term?'search:$term,sort:SEARCH_MATCH':current?'status:RELEASING,sort:TRENDING_DESC':'sort:POPULARITY_DESC'
   const query='query ($page:Int'+(term?',$term:String':'')+'){ Page(page:$page,perPage:40){ pageInfo { hasNextPage } media(type:ANIME,isAdult:false,status_not:NOT_YET_RELEASED,'+order+') { id idMal isAdult format averageScore duration countryOfOrigin title { english romaji native } coverImage { extraLarge large } bannerImage seasonYear startDate { year } genres episodes status nextAiringEpisode { episode airingAt } } } }'
   const res=await api('https://graphql.anilist.co',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query,variables:{page:pageNo,term:term||undefined}})})
   const data=res.data.Page
   return {items:data.media.map(animeRecord).filter(Boolean),more:!!((_t18)=>_t18==null?void 0:_t18.hasNextPage)(data.pageInfo),provider:'anilist'}
  }catch(e){if(provider==='anilist')throw e}
 }
 const params=new URLSearchParams({sfw:'true',page:String(pageNo),limit:'25'})
 if(term)params.set('q',term)
 else if(current)params.set('filter','airing')
 else params.set('filter','bypopularity')
 const data=await api('https://api.jikan.moe/v4/'+(term?'anime':'top/anime')+'?'+params)
 const items=data.data.map(jikanRecord).filter(Boolean)
 return {items,more:!!((_t19)=>_t19==null?void 0:_t19.has_next_page)(data.pagination),provider:'jikan'}
}
function jikanRecord(m){
 return animeRecord({
  idMal:m.mal_id,averageScore:10*Number(m.score),duration:runtimeMinutes(m.duration),title:{english:m.title_english,romaji:m.title},isAdult:/^Rx/i.test(m.rating||''),
  format:m.type?m.type.toUpperCase().replace(/ /g,'_'):undefined,seasonYear:m.year||((_t20)=>_t20==null?void 0:((_t21)=>_t21==null?void 0:((_t22)=>_t22==null?void 0:_t22.year)(_t21.from))(_t20.prop))(m.aired),
  genres:(m.genres||[]).map(g=>g.name),episodes:m.episodes,coverImage:{large:((_t23)=>_t23==null?void 0:((_t24)=>_t24==null?void 0:_t24.large_image_url)(_t23.jpg))(m.images)},
  status:m.airing?'RELEASING':m.status==='Not yet aired'?'NOT_YET_RELEASED':'FINISHED'
 })
}
async function animeList(kind,search=''){
 const key=animePageKey(kind,search)
 const first=await animeCatalogPage(kind,search,1)
 if(!animePages.has(key)||animePages.get(key).page===1)
  animePages.set(key,{page:1,kind,term:search,more:first.more,provider:first.provider,ids:first.items.map(c=>c.id)})
 return first.items
}
function animeMore(container,kind,term=''){
 const state=animePages.get(animePageKey(kind,term))
 if(!(state==null?void 0:state.more))return
 const button=document.createElement('button')
 button.className='chip anime-more'
 button.textContent=term?'More anime results':'Load more anime'
 container.append(button)
 button.onclick=async()=>{
  if(state.loading)return
  state.loading=button.disabled=true
  button.textContent='Loading…'
  try{
   const data=await animeCatalogPage(kind,term,state.page+1,state.provider)
   state.page++
   state.more=data.more
   merge(data.items)
   state.ids=[...new Set([...state.ids,...data.items.map(c=>c.id)])]
   if(!term&&kind==='popular')write('chart-anime',state.ids)
   if(!button.isConnected)return
   if(term){
    const present=new Set([...container.querySelectorAll('[data-open]')].map(b=>b.dataset.open))
    const extra=data.items.filter(c=>!present.has(c.id))
    if(!container.querySelector('.grid'))container.insertAdjacentHTML('afterbegin',grid([]))
    container.querySelector('.grid').insertAdjacentHTML('beforeend',extra.map(card).join(''))
    button.remove()
    animeMore(container,kind,term)
   }else render()
  }catch{button.textContent='Retry loading anime'}
  finally{state.loading=button.disabled=false}
 }
}
async function chart(name,search=''){
 if(name==='anime')return animeList('popular',search)
 if(name==='movies'&&!search){
  const feed=movieFeed('All')
  if(!feed.skip)await nextMovies(feed)
  return [...feed.ids].map(find)
 }
 const type=name==='series'?'series':'movie'
 const path='/catalog/'+type+'/top'+(search?'/search='+encodeURIComponent(search):'')+'.json'
 const data=await api(cine+path)
 const list=data.metas.map(m=>fromMeta(m,name,true)).filter(Boolean)
 return name==='movies'||!search?list:list.slice(0,48)
}
async function loadRecentAnime(){
 try{
  const tomorrow=new Date(Date.parse(today)+86400000).toISOString().slice(0,10)
  const rows=await aniRequest('query ($after:FuzzyDateInt,$before:FuzzyDateInt){ Page(perPage:40){ media(type:ANIME,isAdult:false,status_not:NOT_YET_RELEASED,startDate_greater:$after,startDate_lesser:$before,sort:POPULARITY_DESC){ id idMal isAdult format title { english romaji native } coverImage { large } bannerImage seasonYear startDate { year } genres episodes status nextAiringEpisode { episode airingAt } } } }',
   {after:(yearNow-2)*10000+1231,before:Number(tomorrow.replace(/-/g,''))})
  const list=rows.map(animeRecord).filter(Boolean)
  if(!list.length)return
  merge(list)
  recentAnime=list.map(c=>c.id)
  write('recent-popular-anime',list)
  refreshView()
 }catch{/* Cached rankings and the airing chart remain available. */}
}
async function loadPopular(name){
 try{
  const list=await chart(name)
  if(!list.length)return
  merge(list)
  recentCharts[name]=list.map(c=>c.id)
  write('chart-'+name,recentCharts[name])
  write('popular-v4-'+name,list)
  refreshView()
 }catch{}
}
const searchTerms=new Map()
let searchTimer
const normalize=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'')
const movieFeeds=new Map()
let movieObserver
function stopMovieScroll(){
 ;((_t25)=>_t25==null?void 0:_t25.disconnect())(movieObserver)
 movieObserver=null
}
function movieFeed(genre){
 if(!movieFeeds.has(genre))movieFeeds.set(genre,{
  genre,skip:0,ids:new Set(),pages:new Set(),done:false,busy:null,failed:false,views:new Map(),
  backup:false,token:null,tokens:new Set()
 })
 return movieFeeds.get(genre)
}
// The popular catalog may stop early. The backup has its own opaque cursor.
async function moreHorror(feed){
 const params=new URLSearchParams({
  types:'MOVIE',genres:'Horror',sortBy:'SORT_BY_USER_RATING_COUNT',sortOrder:'DESC',
  endYear:String(yearNow),limit:'50'
 })
 if(feed.token)params.set('pageToken',feed.token)
 const {titles,nextPageToken}=await api('https://api.imdbapi.dev/titles?'+params)
 if(!Array.isArray(titles))throw Error('Invalid backup catalog')
 const rows=titles.filter(t=>t&&(!t.type||t.type==='MOVIE')&&((_t26)=>_t26==null?void 0:_t26.includes('Horror'))(t.genres)).map(t=>({
  id:t.id,name:t.primaryTitle||t.originalTitle,genres:t.genres,year:t.startYear,
  isAdult:t.isAdult,poster:((_t27)=>_t27==null?void 0:_t27.url)(t.primaryImage),description:t.plot
 }))
 const repeated=feed.tokens.has(nextPageToken)
 if(nextPageToken)feed.tokens.add(nextPageToken)
 feed.token=nextPageToken
 feed.done=!nextPageToken||repeated
 feed.backup=true
 return rows
}
async function moviePage(feed){
 if(feed.backup)return moreHorror(feed)
 const options=[]
 if(feed.genre!=='All')options.push('genre='+encodeURIComponent(feed.genre))
 if(feed.skip)options.push('skip='+feed.skip)
 const path=options.length?'/'+options.join('&'):''
 let metas
 try{
  metas=(await api(cine+'/catalog/movie/top'+path+'.json')).metas
  if(!Array.isArray(metas))throw Error('Invalid movie catalog')
 }catch(error){
  if(feed.genre!=='Horror')throw error
  return moreHorror(feed)
 }
 // Offsets count every row, including duplicates and unreleased titles.
 const pageKey=metas.map(m=>(m==null?void 0:m.id)).join(',')
 if(!metas.length||feed.pages.has(pageKey)){
  if(feed.genre==='Horror')return moreHorror(feed)
  feed.done=true
  return []
 }
 feed.pages.add(pageKey)
 feed.skip+=metas.length
 return metas
}
function nextMovies(feed){
 if(feed.busy)return feed.busy
 if(feed.done)return
 feed.failed=false
 feed.busy=moviePage(feed).then(metas=>{
  const list=metas.map(m=>fromMeta(m,'movies',true,feed.genre)).filter(Boolean)
  merge(list)
  for(const c of list)if(((_t28)=>_t28==null?void 0:_t28.group)(find(c.id))==='movies')feed.ids.add(c.id)
 }).catch(err=>{feed.failed=true;throw err}).finally(()=>{feed.busy=null})
 return feed.busy
}
function movieGrid(section,items,genre,pop=false){
 const feed=movieFeed(genre)
 const horror=genre==='Horror'
 const batch=48
 if(!feed.views.has(pop))feed.views.set(pop,{order:new Set(),limit:horror?batch:Infinity})
 const view=feed.views.get(pop)
 const order=view.order
 for(const c of items)order.add(c.id)
 if(horror&&pop){
  for(const c of shelf('movies'))if(c.genre.split(', ').includes(genre))order.add(c.id)
 }
 section.insertAdjacentHTML('beforeend','<div class="grid movie-grid"></div><div class="movie-pager"><span role="status"></span><button class="chip" type="button">Load more movies</button></div>')
 const list=section.querySelector('.movie-grid'),footer=list.nextElementSibling
 const status=footer.querySelector('span'),button=footer.querySelector('button')
 const summary=horror?document.createElement('p'):null
 if(summary){
  summary.className='state'
  list.before(summary)
 }
 const shown=new Set()
 let loading=false
 function draw(){
  if(!button.isConnected)return
  const additions=[]
  for(const id of feed.ids)order.add(id)
  for(const id of order){
   if(shown.size>=view.limit)break
   if(shown.has(id))continue
   shown.add(id)
   additions.push(card(find(id)))
  }
  if(additions.length)list.insertAdjacentHTML('beforeend',additions.join(''))
  const more=shown.size<order.size
  const count=shown.size+' '+(shown.size===1?'movie':'movies')
  const end=feed.done&&!more
  button.hidden=end
  button.disabled=loading&&!more
  button.textContent=button.disabled?'Loading…':feed.failed&&!more?'Retry':'Load more movies'
  if(feed.failed&&!more)status.textContent='Live catalog unavailable. '+count+' shown.'
  else if(end)status.textContent=count+' · End of catalog'
  else status.textContent=count+' shown'
  if(summary)summary.textContent=count+' shown'+(more?' · '+order.size+' available':'')+(feed.failed?' · Live catalog unavailable':'')
  if(!end&&(more||(!loading&&!feed.failed)))((_t29)=>_t29==null?void 0:_t29.observe(button))(movieObserver)
 }
 async function fetchPage(){
  if(loading||feed.done||!button.isConnected)return
  ;((_t30)=>_t30==null?void 0:_t30.unobserve(button))(movieObserver)
  loading=true
  const request=nextMovies(feed)
  draw()
  try{await request}catch{/* Retry preserves the current cursor. */}
  loading=false
  draw()
 }
 function load(){
  if(!button.isConnected)return
  ;((_t31)=>_t31==null?void 0:_t31.unobserve(button))(movieObserver)
  if(shown.size<order.size){
   view.limit+=batch
   draw()
   if(order.size-shown.size<batch&&!feed.failed)fetchPage()
  }else{
   if(horror)view.limit=shown.size+batch
   fetchPage()
  }
 }
 button.onclick=load
 if('IntersectionObserver'in window){
  movieObserver=new IntersectionObserver(entries=>{
   if(entries.some(e=>e.isIntersecting)&&(shown.size<order.size||!feed.failed))load()
  },{rootMargin:'700px 0px'})
 }
 if((feed.busy||(!feed.skip&&!feed.backup&&!feed.failed))&&!feed.done)fetchPage()
 else draw()
}
function connectSearch(q,scope){
 const result=$('#results'),clear=$('#clear-search')
 const groups=scope?[scope]:shelves
 const included=c=>c&&groups.includes(groupOf(c))
 const key=scope||'search'
 q.value=searchTerms.get(key)||''
 if(clear)clear.onclick=()=>{q.value='';q.oninput();q.focus()}
 let version=0
 q.oninput=()=>{
  const v=++version,term=q.value.trim()
  stopMovieScroll()
  clearTimeout(searchTimer)
  searchTerms.set(key,q.value)
  if(clear)clear.hidden=!q.value
  if(scope&&!term){renderBrowse(result);return}
  const needle=normalize(term)
  const genre=scope==='movies'&&movieGenres.find(g=>normalize(g)===needle)
  if(genre){
   result.replaceChildren()
   movieGrid(result,shelf('movies').filter(c=>c.genre.split(', ').includes(genre)),genre)
   return
  }
  const matches=()=>{
   // Anime providers can match alternate names that aren't on our cards.
   const known=term&&groups.includes('anime')?((_t32)=>_t32==null?void 0:_t32.ids)(animePages.get(animePageKey('popular',term))):[]
   const ids=new Set(known||[])
   return catalog.filter(c=>included(c)&&(ids.has(c.id)||normalize(c.title+' '+c.genre).includes(needle)))
  }
  const show=(list,message='')=>{
   const status=message||(!list.length?'No matching '+(scope||'titles')+'.':'')
   result.innerHTML=(status?'<p class="state" role="status">'+status+'</p>':'')+(list.length?grid(list):'')
  }
  show(matches(),term.length>=2?'Searching '+(scope||'all titles')+'…':'')
  if(term.length<2)return
  searchTimer=setTimeout(async()=>{
   if(!q.isConnected)return
   const items=await Promise.allSettled(groups.map(name=>chart(name,term)))
   if(v!==version||!q.isConnected)return
   const extra=items.flatMap(r=>r.value||[]).filter(included)
   merge(extra)
   const results=new Set([...matches(),...extra.map(c=>find(c.id)).filter(included)])
   const offline=items.every(r=>r.status==='rejected')
   show([...results],offline?'Live search is unavailable. '+(results.size?'Showing saved results.':'No matches in the saved catalog.'):'')
   if(groups.includes('anime'))animeMore(result,'popular',term)
  },350)
 }
 q.oninput()
}
function updateChartArtwork(c){
 if(c.poster&&seedIDs.has(c.id)&&!find(c.id).poster)find(c.id).poster=c.poster
}
function runtimeMinutes(value){
 const text=String(value||'').trim()
 const hours=Number(text.match(/(\d+)\s*h/i)?.[1]||0)
 const minutes=Number(text.match(/(\d+)\s*m/i)?.[1]||0)
 return hours*60+minutes||Number(text)||0
}
function fromMeta(m,group,older=false,genre='All'){
 if(!/^tt\d+$/.test((m==null?void 0:m.id))||!m.name||m.adult||m.isAdult)return
 if(group==='movies'&&m.type&&m.type!=='movie')return
 const tags=(Array.isArray(m.genres)?m.genres:[]).filter(g=>typeof g==='string'&&g.trim()).map(g=>g.trim())
 if(tags.some(g=>/^(adult|hentai)$/i.test(g)))return
 if(genre!=='All'){
  if(!tags.length)tags.push(genre)
  if(!tags.includes(genre))return
 }
 const date=String(m.released||'').slice(0,10)
 const year=Number(String(m.year||m.releaseInfo||date).slice(0,4))
 const minYear=older?(group==='movies'?1888:1990):yearNow-1
 if(!year||year<minYear||year>yearNow||date>today)return
 return {id:m.id,title:m.name,group,year,date,online:true,
  score:Number(m.imdbRating)||0,minutes:runtimeMinutes(m.runtime),country:String(m.country||''),language:String(m.language||''),status:String(m.status||''),
  tmdb:numberId(m.moviedb_id||m.tmdb_id),
  time:group==='movies'?'Movie':'Series',genre:tags.join(', ')||'Other',
  desc:String(m.description||'').slice(0,520),poster:httpsImage(m.poster),image:httpsImage(m.background)||backdrop(m.id)}
}
async function fetchShelf(name){
 if(name==='anime')return animeList('recent')
 const type=name==='movies'?'movie':'series'
 const base=cine+'/catalog/'+type+'/'
 for(const path of ['year/genre='+yearNow,'top']){
  try{
   const data=await api(base+path+'.json')
   const list=data.metas.map(m=>fromMeta(m,name)).filter(Boolean)
   if(list.length){
    list.sort((a,b)=>b.date.localeCompare(a.date))
    return name==='movies'?list:list.slice(0,54)
   }
  }catch{}
 }
 throw Error()
}
function merge(items){
 for(const c of items){
  if(!(c==null?void 0:c.online)||!shelves.includes(c.group)||!c.title||!/^tt\d+$|^mal-\d+$|^ani-\d+$/.test(c.id))continue
  updateChartArtwork(c)
  const old=find(c.id)
  if(old)for(const field of ['minutes','country','language','score','status']){
   if(c[field])old[field]=c[field]
   else if(old[field])c[field]=old[field]
  }
  if(old&&old.group===c.group&&old.group!=='movies'&&c.genre){
   old.genre=[...new Set([...old.genre.split(', '),...c.genre.split(', ')])].join(', ')
  }
  if(!old)addTitles(c)
  else if(old.group==='movies'&&c.group==='movies'){
   const tags=new Set([old.genre,c.genre].filter(Boolean).flatMap(g=>g.split(', ')))
   if(tags.size>1)tags.delete('Other')
   if(!seedIDs.has(c.id))Object.assign(old,{...c,poster:c.poster||old.poster,tmdb:c.tmdb||old.tmdb,desc:c.desc||old.desc})
   old.genre=[...tags].join(', ')
  }
  else if(old.group==='anime'){
   if(c.anilist)old.anilist=c.anilist
   if(c.format){old.format=c.format;old.time=c.time}
   if(c.image)old.image=c.image
   if(c.poster)old.poster=c.poster
   old.airing=c.airing;old.airTime=c.airTime
   if(((_t33)=>_t33==null?void 0:_t33.length)(c.eps)&&(!c.unknownCount||old.unknownCount)&&(!old.episodeDetails||c.eps.length>old.eps.length)){
    old.eps=c.eps;old.unknownCount=c.unknownCount
   }
  }
  else if(!seedIDs.has(c.id))Object.assign(old,{...c,poster:c.poster||old.poster,tmdb:c.tmdb||old.tmdb,eps:c.eps||old.eps})
  else if(c.date)old.date=c.date
 }
}
function savedOnline(){
 const picks=catalog.filter(c=>c.online&&(saved.has(c.id)||latest(c))).slice(-100)
 const extra=(visits||[]).map(v=>find(v.id)).filter(c=>(c==null?void 0:c.online)&&!seedIDs.has(c.id))
 write('picks-v3',[...new Set([...picks,...extra])])
}
function shelf(name){
 return catalog.filter(c=>groupOf(c)===name).sort((a,b)=>Number(b.year)-Number(a.year)||String(b.date||'').localeCompare(String(a.date||'')))
}
function state(name){
 const status=statusByFeed[name]
 if(status==='loaded'||!status)return ''
 return '<div class="state">'+(status==='cached'?'Last saved catalog':'Featured selection · Live catalog unavailable')+' <button data-retry="'+name+'">Refresh</button></div>'
}
async function loadFeed(name){
 try{
  const items=await fetchShelf(name)
  if(!items.length)throw Error()
  merge(items)
  write('catalog3-'+name,items)
  statusByFeed[name]='loaded'
 }catch{
  statusByFeed[name]=read('catalog3-'+name,[]).length?'cached':'offline'
  if(page!==name)return
 }
 refreshView()
}
merge(read('picks-v3',[]))
for(const name of shelves)merge(read('popular-v4-'+name,[]))
for(const name of shelves)merge(read('catalog3-'+name,[]).filter(c=>c.year>=yearNow-1))
const cachedRecentAnime=read('recent-popular-anime',[])
merge(cachedRecentAnime)
recentAnime=cachedRecentAnime.map(c=>c.id)
async function resolveTitle(c){
 if(!c.online||c.mal||c.group==='movies'||((_t34)=>_t34==null?void 0:_t34.length)(c.eps))return
 const type=c.group==='series'?'series':'movie'
 const {meta}=await api(cine+'/meta/'+type+'/'+c.id+'.json')
 c.tmdb=numberId(meta.moviedb_id||meta.tmdb_id)||c.tmdb
 c.minutes=runtimeMinutes(meta.runtime)||c.minutes
 c.country=meta.country||c.country
 c.language=meta.language||c.language
 c.status=meta.status||c.status
 c.score=Number(meta.imdbRating)||c.score
 if(type==='series'){
  c.eps=(meta.videos||[]).filter(v=>numberId(v.season)&&numberId(v.episode)&&v.released&&Date.parse(v.released)<=Date.now()).map(v=>({
   season:Number(v.season),n:Number(v.episode),num:Number(v.season)*10000+Number(v.episode),
   title:'S'+v.season+' · E'+v.episode+(v.title?' · '+v.title:'')
  })).sort((a,b)=>a.num-b.num)
 }
 if(type==='series'&&!((_t35)=>_t35==null?void 0:_t35.length)(c.eps))throw Error()
}
let refreshTimer
function refreshView(){
 clearTimeout(refreshTimer)
 refreshTimer=setTimeout(refreshNow,150)
}
function refreshNow(){
 if(page==='watch'||page==='welcome'||panel.open||hub.gate())return
 if(page==='discover'){discovery.render();return}
 if(hub.pages[page])return
 if(page==='calendar'){releases.draw();return}
 if($('#query')){
  if(!$('#query').value.trim()){
   const menu=$('.picker[open]')
   const key=((_t36)=>_t36==null?void 0:_t36.classList.contains('genre-picker'))(menu)?'genre':'collection'
   const focus=((_t37)=>_t37==null?void 0:((_t38)=>_t38==null?void 0:_t38.getAttribute('href'))(_t37.querySelector(':focus')))(menu)
   const offset=((_t39)=>_t39==null?void 0:_t39.querySelector('.options').scrollTop)(menu)
   $('#query').oninput()
   const updated=menu&&$('.'+key+'-picker')
   if(updated){
    updated.open=true
    updated.querySelector('.options').scrollTop=offset
    const target=[...updated.querySelectorAll('a')].find(a=>a.getAttribute('href')===focus)||updated.querySelector('summary')
    target.focus({preventScroll:true})
   }
  }
  return
 }
 const left=[...document.querySelectorAll('.strip')].map(x=>x.scrollLeft)
 const y=window.scrollY
 if(page==='home')renderHomeRows()
 else render()
 document.querySelectorAll('.strip').forEach((x,i)=>x.scrollLeft=left[i]||0)
 window.scrollTo(0,y)
}
const progressKey=(c,i)=>{const ep=c.eps&&c.eps[i];return c.id+'-'+(ep&&ep.num!=null?ep.num:i)}
const pos=(c,i)=>progress[progressKey(c,i)]
const latest=c=>(c.eps||[c]).map((_,i)=>pos(c,i)?{...pos(c,i),i}:null).filter(Boolean).sort((a,b)=>b.at-a.at)[0]
// Import existing progress once. Clearing history keeps Continue watching intact.
if(!Array.isArray(visits)){
 visits=[]
 for(const c of catalog){
  for(const [i] of (c.eps||[c]).entries()){
   const p=pos(c,i)
   if((p==null?void 0:p.at))visits.push({id:c.id,key:progressKey(c,i),at:p.at,status:'Played'})
  }
 }
 visits.sort((a,b)=>b.at-a.at).splice(historyLimit)
 if(visits.length)write('history',visits)
}
function remember(c,i,status){
 try{hub.remembered(c,i,status);if(status==='Played')hub.played()}catch{}
 const key=progressKey(c,i)
 const previous=visits.find(v=>v.key===key)
 if(previous&&previous===visits[0]&&previous.status===status&&Date.now()-previous.at<60000)return
 visits=[{id:c.id,key,status,at:Date.now()},...visits.filter(v=>v.key!==key)].slice(0,historyLimit)
 if(!write('history',visits))notify('Your browser could not save watch history. Check site storage.')
 if(c.online&&!seedIDs.has(c.id)&&!previous)savedOnline()
}
const arrow=(dir,action)=>`<button class="circle" aria-label="${dir==='left'?'Previous':'Next'}" data-${action}="${dir==='left'?-1:1}">${icon(dir)}</button>`
function saveButton(c){
 const yes=saved.has(c.id)
 return `<button class="btn" aria-pressed="${yes}" data-save="${esc(c.id)}">${icon(yes?'check':'plus')}My List</button>`
}
function officialSearch(c){
 if(c.id==='tt4158110')return 'https://www.justwatch.com/ph/tv-show/mr-robot'
 return 'https://www.justwatch.com/ph/search?q='+encodeURIComponent(c.title)
}
function hero(){
 const c=catalog[featured[slide]]
 if(hub.hidden(c)){const other=featured.findIndex(id=>!hub.hidden(catalog[id]));if(other<0)return '';slide=other;return hero()}
 return `<div class="hero" data-design="${slide}" role="region" aria-label="Featured movies">
 <div class="hero-backup" aria-hidden="true"></div>
 <img data-id="${c.id}" src="${art(c)}" alt="" fetchpriority="high">
 <div class="copy"><div class="label">Featured movie</div>
 <h1>${esc(c.title)}</h1>
  <div class="meta">${c.year}<i></i>${c.time}<i></i>${esc(c.genre)}</div>
 <p>${esc(c.desc)}</p><div class="buttons"><button class="btn gold" data-play="${c.id}">${icon('play')}${latest(c)?'Resume':'Watch now'}</button>${saveButton(c)}
 <button class="circle details" data-open="${c.id}" aria-label="Details for ${esc(c.title)}" title="More information">${icon('info')}</button></div></div>
 <div class="controls">${arrow('left','step')}<div class="dots">${featured.map((v,i)=>hub.hidden(catalog[v])?'':`<button aria-label="Show ${esc(catalog[v].title)}" data-slide="${i}" ${i===slide?'aria-current="true" class="on"':''}></button>`).join('')}</div>${arrow('right','step')}</div></div>`
}
function card(c){
 return hub.hidden(c)?'':titleCard(c,latest(c))
}
function historyCard(v){
 const c=find(v.id)
 if(!c||hub.hidden(c))return ''
 const i=c.eps?c.eps.findIndex((_,i)=>progressKey(c,i)===v.key):0
 if(i<0)return ''
 const ep=((_t40)=>_t40==null?void 0:_t40[i])(c.eps),p=pos(c,i)
 const episode=ep?(c.group==='anime'?'E'+ep.n:'S'+ep.season+' E'+ep.n)+' · ':''
 const label=episode+(p?'Resume '+stamp(p.t):v.status)
 return titleCard(c,p,i,label,new Date(v.at).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}))
}
function titleCard(c,p,index,label,date){
 const visit=index!==undefined
 const coverHidden=visit&&hub.spoiler(c)&&!hub.finished(c,index)
 const action=visit?'data-play="'+esc(c.id)+'" data-index="'+index+'"':'data-open="'+esc(c.id)+'"'
 return `<button class="card" ${action}>
 <span class="thumb${coverHidden?' spoiler-art':''}" style="--tone:${(c.mal||c.tmdb||c.title.length*29)%360}"><span class="fallback" aria-hidden="true">${esc(c.title)}</span>${posterImg(c)}
 <span class="hoverplay" ${visit?'':'data-quick="'+esc(c.id)+'"'}>${icon('play')}</span>
 ${p?`<span class="track"><span style="width:${100*p.t/p.d}%"></span></span>`:''}</span>
 <strong>${esc(c.title)}</strong><small>${visit?esc(label):p?'Resume '+(c.eps?'E'+((((_t41)=>_t41==null?void 0:_t41.n)(c.eps[p.i])||p.i+1))+' · ':'')+stamp(p.t):esc([c.year,c.genre].filter(Boolean).join('  ·  '))}</small>${visit?'<small>'+esc(date)+'</small>':''}</button>`
}
function row(title,items,key,category=''){
 items=items.filter(c=>!hub.hidden(c))
 if(!items.length)return ''
 return `<section><div class="rowtitle"><h2>${title}${category?'<small>'+category+'</small>':''}</h2><div class="tools">
 ${key?`<a class="link" href="#${key}">View all</a>`:''}${arrow('left','scroll')}${arrow('right','scroll')}</div></div>
 <div class="strip">${items.map(card).join('')}</div></section>`
}
function syncArrows(){
 document.querySelectorAll('.strip').forEach(s=>{
  const [prev,next]=s.parentElement.querySelectorAll('button.circle')
  const sync=()=>{
   const max=s.scrollWidth-s.clientWidth
   prev.hidden=next.hidden=max<2
   prev.disabled=s.scrollLeft<2
   next.disabled=s.scrollLeft>=max-2
  }
  s.onscroll=sync
  sync()
 })
}
const grid=items=>'<div class="grid">'+items.map(card).join('')+'</div>'
// The same collection rules power home rows and full library results.
const collections={
 movies:[
  ['frights','Horror nights',c=>tagged(c,'Horror')],
  ['beyond','Sci-fi & fantasy',c=>tagged(c,'Sci-Fi','Fantasy')],
  ['adrenaline','Action & adventure',c=>tagged(c,'Action','Adventure')],
  ['retro','Before 2000',c=>c.year>0&&c.year<2000],
  ['millennium','The 2000s',c=>c.year>=2000&&c.year<2010],
  ['light','Comedy & family',c=>tagged(c,'Family','Comedy')],
  ['shorts','Classics & shorts',c=>directPicks.includes(c)]
 ],
 series:[
  ['crime','Crime & suspense',c=>tagged(c,'Crime','Mystery','Thriller')],
  ['otherworlds','Sci-fi & fantasy',c=>tagged(c,'Sci-Fi','Fantasy')],
  ['marathon','Four seasons or more',c=>((_t42)=>_t42==null?void 0:_t42.some(ep=>ep.season>=4))(c.eps)],
  ['modern','Since 2020',c=>c.year>=2020],
  ['drama','Drama',c=>tagged(c,'Drama')],
  ['quest','Action & adventure',c=>tagged(c,'Action','Adventure')],
  ['earlier','Before 2020',c=>c.year>0&&c.year<2020]
 ],
 anime:[
  ['short','12 episodes or fewer',c=>!c.unknownCount&&!c.airing&&((_t43)=>_t43==null?void 0:_t43.length)(c.eps)<=12],
  ['fantasy','Fantasy adventures',c=>tagged(c,'Adventure','Fantasy')],
  ['battle','Action anime',c=>tagged(c,'Action')],
  ['dark','Dark & mysterious',c=>tagged(c,'Mystery','Horror','Thriller','Psychological')],
  ['sagas','25+ episodes',c=>((_t44)=>_t44==null?void 0:_t44.length)(c.eps)>=25],
  ['laughs','Comedy',c=>tagged(c,'Comedy')],
  ['airing','Airing now',c=>c.airing],
  ['films','Anime films',c=>c.format==='MOVIE']
 ]
}
function tagged(c,...genres){
 return c.genre.split(', ').some(g=>genres.includes(g))
}
icons.genre='<path d="M3 6h18M6 12h12M9 18h6"/>'
icons.collection='<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'
function selection(group){
 const slug=((_t45)=>_t45==null?void 0:_t45.split('/')[0])(location.hash.split('/collection/')[1])
 return collections[group].find(([id])=>slug===id)
}
function browseMenu(kind,label,active,options){
 return '<details class="picker '+kind+'-picker"><summary aria-label="'+esc(label+(active?', '+active:''))+'"'+(active?' class="chosen"':'')+'>'+
  icon(kind)+'<span>'+esc(active||label)+'</span>'+icon('right')+'</summary>'+
  '<div class="options"><div class="option-title">'+label+'</div><div class="option-list">'+options+'</div></div></details>'
}
function browseBar(pop,selected,library,genres,recent){
 const base='#'+page
 const view=base+(recent?'/recent-popular':pop?'/popular':selected?'/collection/'+selected[0]:'')
 const option=(title,href,on)=>'<a href="'+esc(href)+'"'+(on?' aria-current="true"':'')+'>'+esc(title)+(on?icon('check'):'')+'</a>'
 const genrePath=filter==='All'?'':'/genre/'+encodeURIComponent(filter)
 const choices=option('All categories',base+genrePath,!selected)+collections[page].map(([id,title,test])=>{
  const matches=library.filter(test)
  if(!matches.length&&((_t46)=>_t46==null?void 0:_t46[0])(selected)!==id)return ''
  const keepGenre=genrePath&&matches.some(item=>tagged(item,filter))
  return option(title,base+'/collection/'+id+(keepGenre?genrePath:''),((_t47)=>_t47==null?void 0:_t47[0])(selected)===id)
 }).join('')
 const tags=genres.map(g=>option(g==='All'?'All genres':g,view+(g==='All'?'':'/genre/'+encodeURIComponent(g)),filter===g)).join('')
 return '<div class="browse-bar"><div class="browse-switch">'+
  option('All titles',base,!pop&&!recent&&!selected)+option('Recent popular',base+'/recent-popular',recent)+option('Popular',base+'/popular',pop)+'</div>'+
  '<div class="pickers">'+browseMenu('genre','Genres',filter==='All'?'':filter,tags)+
  browseMenu('collection','Categories',((_t48)=>_t48==null?void 0:_t48[1])(selected),choices)+'</div>'+
  '<a class="upcoming" href="#calendar/'+page+'">'+icon('calendar')+'Coming soon</a></div>'
}
function closePickers(except){
 for(const picker of document.querySelectorAll('.picker[open]'))if(picker!==except)picker.open=false
}
document.addEventListener('click',e=>{
 const picker=e.target.closest('.picker')
 closePickers(e.target.closest('a')?null:picker)
})
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape')return
 const open=$('.picker[open]')
 if(open){
  open.open=false
  open.querySelector('summary').focus()
  e.preventDefault()
 }
})
function animateBrowse(){
 if(!main.animate||reducedMotion.matches)return
 const frame=$('.hero .copy')||$('.catalog-heading')||$('.cal-top')||$('.page h1')
 const ease='cubic-bezier(.21,.75,.25,1)'
 ;((_t49)=>_t49==null?void 0:_t49.animate([{opacity:0,transform:'translateY(9px)'},{opacity:1,transform:'none'}],{duration:320,easing:ease}))(frame)
 const grid=$('.grid')||$('.strip')||$('.agenda')
 if(!grid)return
 for(const [i,card] of Array.from(grid.children).slice(0,8).entries()){
  card.animate([{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'none'}],
   {duration:320,delay:i*30,easing:ease,fill:'backwards'})
 }
}
function highlights(){
 const sets=[['movies','frights'],['series','crime'],['anime','short'],['movies','beyond'],['series','marathon'],['anime','fantasy'],['movies','retro']]
 return sets.map(([group,id])=>{
  const [,title,test]=collections[group].find(entry=>entry[0]===id)
  return row(title,shelf(group).filter(test).slice(0,14),group+'/collection/'+id,pages[group])
 }).join('')
}
function homeLinks(){
 return '<div class="home-links">'+(window.jayiLibrary&&window.discovery?'<button class="hub-surprise" data-hub="surprise">'+icon('anime')+'Surprise me</button><a href="#discover">'+icon('search')+'Advanced filters</a>':'')+'<a class="dates-link" href="#calendar">'+icon('calendar')+'Release calendar</a>'+
  [['movies','frights','Horror'],['series','crime','Crime series'],['anime','short','Short anime'],['movies','retro','Retro movies'],['series','marathon','Long-running series'],['anime','battle','Action anime']].map(([group,id,name])=>'<a href="#'+group+'/collection/'+id+'">'+name+'</a>').join('')+'</div>'
}
// The root is the entrance. Hash links go directly to the requested library view.
function showWelcome(){
 // Choose released titles directly from the three library charts.
 const charts=shelves.map(group=>popularShelf(group).filter(c=>
  !hub.hidden(c)&&c.online&&c.year&&c.year<=yearNow&&(!c.date||c.date<=today)&&
  (group==='movies'||(c.eps&&c.eps.length))&&posterURL(c)
 ))
 const titles=Array.from({length:8},(_,i)=>charts.map(chart=>chart[i])).flat().filter(Boolean)
 const count=titles.length
 const radius=1.045/(2*Math.tan(Math.PI/Math.max(count,3)))
 document.title='jayi — Movies, Series & Anime'
 main.innerHTML=`<section class="premiere">
  <div class="showcase" aria-hidden="true">
   <div class="cover-ring" style="--radius:${radius};--period:${count*1.8}s">
    ${titles.map((c,i)=>`<div class="reel-cover" style="--angle:${i*360/count}deg">
     ${[-1,0,1].map(row=>`<span style="background-image:var(--poster-${(i+Math.round(row*count/3)+count)%count})"></span>`).join('')}
    </div>`).join('')}
   </div>
   <div class="poster-sources" hidden></div>
  </div>
  <div class="welcome-copy">
   <div class="welcome-mark"><img src="logo.svg" alt="">jayi</div>
   <h1>What are we<br>watching tonight?</h1>
   <p>Explore movies, series, and anime. Save your favorites and pick up where you left off.</p>
   <a class="enter" href="#home">Start browsing ${icon('forward')}</a>
  </div>
 </section>`

 // Share one catalog request per title across all three rows. Failed requests
 // leave the last good image in place while the library tries alternate sources.
 const sources=$('.poster-sources'),ring=$('.cover-ring')
 const posters=new Map()
 let painting=false
 function paint(){
  painting=false
  if(!ring.isConnected)return
  const ready=[...posters.values()]
  if(ready.length<3)return
  titles.forEach((c,i)=>{
   const key='--poster-'+i
   if(posters.has(c.id)||!ring.style.getPropertyValue(key)){
    ring.style.setProperty(key,posters.get(c.id)||ready[i%ready.length])
   }
  })
  ring.classList.add('ready')
 }
 titles.forEach(c=>{
  const img=new Image()
  img.alt=''
  img.dataset.poster=c.id
  img.referrerPolicy='no-referrer'
  img.onload=()=>{
   if(!img.isConnected||!img.naturalWidth)return
   posters.set(c.id,'url('+JSON.stringify(img.currentSrc)+')')
   if(!painting){painting=true;requestAnimationFrame(paint)}
  }
  sources.append(img)
  img.src=posterURL(c)
 })
}
function markPage(){
 const section=page==='stats'?'list':page
 for(const a of document.querySelectorAll('nav a')){
  a.classList.toggle('active',a.hash==='#'+section)
  if(a.hash==='#'+section)a.setAttribute('aria-current',section===page?'page':'location')
  else a.removeAttribute('aria-current')
 }
 if(page==='search')$('#search').setAttribute('aria-current','page')
 else $('#search').removeAttribute('aria-current')
}
// New catalog data should not restart the feature animation or steal focus from its controls.
function renderHomeRows(){
 const resume=catalog.filter(latest).sort((a,b)=>latest(b).at-latest(a).at)
 $('.home-rows').innerHTML=row('Continue watching',resume)+hub.rows()+
  shelves.map(name=>row('Recent popular '+name,recentPopular(name).slice(0,16),name+'/recent-popular')).join('')+
  highlights()+row('Classics & short films',directPicks)+
  shelves.map(name=>row('Popular '+name,popularShelf(name).slice(0,18),name+'/popular')).join('')
 syncArrows()
}
function render(){
 if(page==='watch'||page==='welcome')return
 stopMovieScroll()
 markPage()
 document.title=pages[page]+' · jayi'
 if(hub.gate()){main.innerHTML=hub.locked();return}
 if(hub.pages[page]){hub.renderRoute();return}
 if(page==='calendar'){releases.render();return}
 if(page==='home'){
  main.innerHTML=hero()+'<div class="content">'+homeLinks()+'<div class="home-rows"></div></div>'
  renderHomeRows()
  return
 }
 let body='<h1>'+pages[page]+'</h1>'
 if(page==='list'){
  const watching=location.hash==='#list/history'
  body+=hub.links()||`<div class="modes"><a href="#list" class="${watching?'':'selected'}">Saved</a><a href="#list/history" class="${watching?'selected':''}">Watch history</a></div>`
  if(watching){
   const cards=visits.map(historyCard).join('')
   const content=cards?'<div class="rowtitle"><h2>Recently watched</h2><button class="link" data-clear-history>Clear history</button></div><div class="grid">'+cards+'</div>':'<div class="empty">'+icon('history')+'<h2>No watch history yet</h2><p>Movies and episodes you play in this browser will appear here.</p><a class="btn gold" href="#home">Start browsing</a></div>'
   main.innerHTML='<div class="content page">'+body+content+'</div>'
   return
  }
 }
 if(page==='search'||shelves.includes(page)){
  const scope=page==='search'?null:page
  const label=scope?'Search '+scope:'Search all titles or genres'
  main.innerHTML=`<div class="content page">
   <div class="catalog-heading${scope?'':' all-search'}">${body}
    <div class="catalog-search" role="search" aria-label="${label}">
     ${icon('search')}<input id="query" type="search" autocomplete="off" aria-label="${label}" placeholder="${label}" aria-controls="results">
     <button id="clear-search" aria-label="Clear search" hidden>${icon('close')}</button>
    </div>
   </div><div id="results"></div></div>`
  const q=$('#query')
  connectSearch(q,scope)
  if(!scope)q.focus()
  return
 }
 const items=[...saved].reverse().map(find).filter(Boolean).filter(hub.filterList)
 body+=hub.filters(items.length)
 const emptyList=location.hash==='#list'?'<h2>Your list is empty</h2><p>Choose a title and tap + My List to save it.</p><a class="btn gold" href="#home">Start browsing</a>':'<h2>No matching titles</h2><p>Try a different watch status.</p><a class="btn gold" href="#list">Show all saved</a>'
 main.innerHTML='<div class="content page">'+body+(items.length?grid(items):'<div class="empty">'+icon('list')+emptyList+'</div>')+'</div>'
}
function renderBrowse(section){
 const pop=location.hash.split('/')[1]==='popular'
 const recent=location.hash.split('/')[1]==='recent-popular'
 const library=shelf(page)
 const selected=selection(page)
 let items=(selected?library.filter(selected[2]):recent?recentPopular(page):pop?popularShelf(page):library).filter(c=>!hub.hidden(c))
 if(page==='anime'&&pop){
  const ids=((_t50)=>_t50==null?void 0:_t50.ids)(animePages.get('popular|'))||[]
  items=[...new Set([...items,...ids.map(find).filter(Boolean)])]
 }
 const genres=['All',...new Set([...(page==='movies'&&!selected&&!recent?movieGenres:[]),...items.flatMap(c=>c.genre.split(', '))])]
 if(!genres.includes(filter))filter='All'
 const body=browseBar(pop,selected,library,genres,recent)+state(page)+
  (recent?'<p class="recent-period">Popular releases from '+(yearNow-1)+' and '+yearNow+'</p>':'')
 if(filter!=='All')items=items.filter(c=>c.genre.split(', ').includes(filter))
 const horror=((_t51)=>_t51==null?void 0:_t51[0])(selected)==='frights'&&filter==='All'
 if(horror||(page==='movies'&&!selected&&!recent&&(filter==='All'||movieGenres.includes(filter)))){
  section.innerHTML=body
  movieGrid(section,items,horror?'Horror':filter,pop)
  return
 }
 section.innerHTML=body+(items.length?grid(items):'<div class="empty"><h2>No matching titles</h2><p>Try another genre or category.</p><a class="btn gold" href="#'+page+'">Clear filters</a></div>')
 if(page==='anime'&&!recent){
  if(!pop){
   animeMore(section,'recent')
   const current=section.querySelector('.anime-more')
   if(current)current.textContent='More airing anime'
  }
  animeMore(section,'popular')
 }
}
let returnState=null
function go(){
 if(panel.open)panel.close()
 stopMovieScroll()
 leaveWatch()
 const [route]=location.hash.slice(1).split('/')
 const welcome=!route||route==='welcome'
 document.body.classList.toggle('welcome',welcome)
 $('.brand').href=route==='home'?'#welcome':'#home'
 $('.brand').setAttribute('aria-label',route==='home'?'Jayi welcome page':'Jayi home')
 if(welcome){
  returnState=null
  page='welcome'
  markPage()
  hub.notice()
  if(hub.gate())main.innerHTML=hub.locked()
  else showWelcome()
  window.scrollTo(0,0)
  return
 }
 if(route==='watch'){page='watch';hub.notice();if(hub.gate()){main.innerHTML=hub.locked();return}showWatch();return}
 page=Object.prototype.hasOwnProperty.call(pages,route)?route:'home'
 hub.notice()
 const requested=location.hash.split('/genre/')[1]
 filter='All'
 if(shelves.includes(page)&&requested){
  try{filter=decodeURIComponent(requested)}catch{}
 }
 if(shelves.includes(page)&&(requested||selection(page)||location.hash.split('/')[1]==='recent-popular'))searchTerms.delete(page)
 render()
 const restore=returnState&&returnState.jayiBack===(location.hash||'#home')?returnState:((_t52)=>_t52==null?void 0:_t52.libraryView)(history.state)
 returnState=null
 if((restore==null?void 0:restore.query)&&$('#query')&&$('#query').value!==restore.query){$('#query').value=restore.query;$('#query').oninput()}
 if((restore==null?void 0:restore.offsets))document.querySelectorAll('.strip').forEach((s,i)=>s.scrollLeft=restore.offsets[i]||0)
 window.scrollTo(0,(restore==null?void 0:restore.y)||0)
 if(!(restore==null?void 0:restore.y))animateBrowse()
}
function notify(message){
 const t=$('#toast')
 t.textContent=message
 t.className='show'
 clearTimeout(timer)
 timer=setTimeout(()=>t.className='',2400)
}
const closeBtn='<button class="circle" aria-label="Close" data-close>'+icon('close')+'</button>'
function modal(html){
 panel.className=''
 panel.innerHTML=html
 panel.querySelector('h2').id='panel-title'
 if(!panel.open)panel.showModal()
 panel.scrollTop=0
}

function entry(c,e,i,playing=false){
 if(c.group==='anime')e={...e,title:e.title.replace(/^S1 · /,'')}
 const tracks=c.group==='anime'?[e.sub===true?'Sub':'',e.dub===true?'Dub':''].filter(Boolean).join(' · '):''
 return `<button class="entry ${playing?'playing':''}" data-play="${esc(c.id)}" data-index="${i}">${icon('play')}<span>${hub.episodeName(c,e,i)}${hub.finished(c,i)?'<small>Watched</small>':''}${tracks?'<small>'+tracks+'</small>':''}${pos(c,i)?'<small>Resume at '+stamp(pos(c,i).t)+'</small>':''}</span></button>`
}
const seasonQueries=new Map(),seasonDates=new Map()
const serialFormat=type=>['TV','TV_SHORT','ONA'].includes(type)
function seasonDate(m){
 const d=m.startDate||{}
 return (d.year||m.seasonYear||0)*10000+(d.month||0)*100+(d.day||0)
}
function seasonRelations(items){
 const byMal=items.some(c=>!c.anilist)
 const field=byMal?'idMal_in':'id_in'
 const ids=items.map(c=>numberId(byMal?c.mal:c.anilist)).filter(Boolean)
 if(!ids.length)return Promise.resolve([])
 const key=field+ids.join(',')
 if(!seasonQueries.has(key)){
  const q='query ($ids:[Int]){ Page(perPage:20){ media('+field+':$ids,type:ANIME,isAdult:false){ id idMal seasonYear startDate { year month day } relations { edges { relationType node { id idMal type isAdult format status title { english romaji native } episodes seasonYear startDate { year month day } genres coverImage { large } bannerImage nextAiringEpisode { episode airingAt } } } } } } }'
  const pending=aniRequest(q,{ids}).catch(error=>{seasonQueries.delete(key);throw error})
  seasonQueries.set(key,pending)
 }
 return seasonQueries.get(key)
}
function seasonMembers(c){
 return Array.from(seasonFamilies.get(c.id)||[c.id],find).filter(Boolean)
}
async function malSeasons(c,visited){
 const id=numberId(c.mal)
 if(!id)return []
 const key='relations-'+id
 if(!seasonQueries.has(key)){
  const lookup=api('https://api.jikan.moe/v4/anime/'+id+'/relations').then(result=>{
   const rows=result.data.filter(row=>row.relation==='Prequel'||row.relation==='Sequel')
   return rows.flatMap(row=>row.entry||[]).filter(e=>e.type==='anime').map(e=>numberId(e.mal_id)).filter(Boolean)
  }).catch(error=>{seasonQueries.delete(key);throw error})
  seasonQueries.set(key,lookup)
 }
 const ids=await seasonQueries.get(key)
 const items=await Promise.all(ids.filter(n=>!visited.has('mal-'+n)).slice(0,2).map(async n=>{
  const known=find('mal-'+n)
  if(known)return known
  const {data}=await api('https://api.jikan.moe/v4/anime/'+n)
  return data&&data.mal_id===n?jikanRecord(data):null
 }))
 return items.filter(item=>item&&serialFormat(item.format)&&item.year<=yearNow)
}
async function discoverSeasons(c,update){
 if(c.mal===21||c.format&&!serialFormat(c.format))return
 const visited=new Set()
 // Follow explicit sequels/prequels only. Limit breadth and stop on cycles.
 for(let depth=0;depth<5;depth++){
  const pending=seasonMembers(c).filter(item=>!visited.has(item.id)).slice(0,12)
  if(!pending.length)return
  pending.forEach(item=>visited.add(item.id))
  const roots=await seasonRelations(pending).catch(()=>[])
  const linked=[]
  if(!roots.length&&pending.length===1)linked.push(...await malSeasons(pending[0],visited))
  for(const root of roots){
   const parent=pending.find(item=>item.anilist&&item.anilist===root.id||item.mal&&item.mal===root.idMal)
   if(!parent)continue
   if(seasonDate(root))seasonDates.set(parent.id,seasonDate(root))
   for(const edge of root.relations&&root.relations.edges||[]){
    const m=edge.node
    if(!['SEQUEL','PREQUEL'].includes(edge.relationType)||!m||m.type!=='ANIME'||!serialFormat(m.format))continue
    const item=animeRecord(m)
    if(!item||visited.has(item.id)||item.year>yearNow||seasonDate(m)>Number(today.replace(/-/g,'')))continue
    if(seasonDate(m))seasonDates.set(item.id,seasonDate(m))
    linked.push(item)
   }
  }
  if(!linked.length)return
  merge(linked)
  linkSeasons([c,...linked])
  if(!update())return
 }
}
function seasonMenu(c,current){
 if(c.group==='anime')return '<div class="anime-season-menu"></div>'
 const seasons=[...new Set(c.eps.map(e=>e.season||1))]
 if(seasons.length<2)return '<h3>Episodes</h3>'
 return '<label class="season-select">Episodes <select id="season">'+seasons.map(s=>'<option value="'+s+'" '+(s===current?'selected':'')+'>Season '+s+'</option>').join('')+'</select></label>'
}
// Browsing a different season never replaces the active video.
function animeEpisodePanel(root,c,index,watching){
 const menu=root.querySelector('.anime-season-menu'),box=root.querySelector('.episodes')
 const start=root.querySelector('#start')
 const connected=()=>menu.isConnected&&(watching||panel.open)
 let selected=null,offset=0
 function seasons(){
  if(c.mal===21){
   return onePieceStarts.filter(first=>first<=c.eps.length).map((first,i)=>({
    id:String(first),item:c,label:'Season '+(i+1),from:first-1,
    end:Math.min(c.eps.length,(onePieceStarts[i+1]||Infinity)-1)
   }))
  }
  const date=item=>seasonDates.get(item.id)||Number(item.year)*10000||0
  return seasonMembers(c).sort((a,b)=>date(a)-date(b)).map((item,i)=>({
   id:item.id,item,from:0,end:item.eps.length,label:seasonLabels.get(item.id)||'Season '+(i+1)
  }))
 }
 function draw(){
  if(!connected())return false
  const all=seasons()
  const active=all.find(s=>s.item.id===c.id&&index>=s.from&&index<s.end)||all[0]
  const shown=all.find(s=>s.id===selected)||active
  const item=shown.item,count=shown.end-shown.from
  const last=latest(item)
  const resume=last&&last.i>=shown.from&&last.i<shown.end?last.i:shown.from
  const at=shown===active?index:resume
  if(selected!==shown.id)offset=Math.floor((at-shown.from)/50)*50
  selected=shown.id
  if(offset>=count)offset=0
  const total=count+(count===1?' episode':' episodes')
  const hint=watching&&all.length>1&&c.mal!==21&&item.year?item.year+' · '+total:total
  let heading='<div class="season-heading"><h3>Episodes</h3><small>'+esc(hint)+'</small></div>'
  if(all.length>1){
   if(all.length<=3&&all.every(s=>s.label.length<=9)){
    heading+='<div class="season-tabs" role="group" aria-label="Anime season">'+all.map(s=>
     '<button type="button" data-season="'+esc(s.id)+'" aria-pressed="'+(s===shown)+'">'+esc(s.label)+'</button>').join('')+'</div>'
   }else{
    heading+='<select class="season-picker" aria-label="Anime season">'+all.map(s=>
     '<option value="'+esc(s.id)+'"'+(s===shown?' selected':'')+'>'+esc(s.label)+'</option>').join('')+'</select>'
   }
  }
  const focused=menu.contains(document.activeElement)
  const rangeFocused=focused&&document.activeElement.classList.contains('episode-range')
  menu.innerHTML=heading
  function choose(id){
   const target=all.find(s=>s.id===id)
   if(!target||selected===id)return
   const saved=latest(target.item)
   offset=saved&&saved.i>=target.from&&saved.i<target.end?Math.floor((saved.i-target.from)/50)*50:0
   if(target===active)offset=Math.floor((index-target.from)/50)*50
   selected=id
   draw()
   if(target.item!==c)loadEpisodes(target.item)
  }
  for(const b of menu.querySelectorAll('[data-season]'))b.onclick=()=>choose(b.dataset.season)
  const select=menu.querySelector('.season-picker')
  if(select)select.onchange=()=>choose(select.value)
  if(count>50){
   const ranges=document.createElement('select')
   ranges.className='episode-range'
   ranges.setAttribute('aria-label','Episode range')
   for(let n=0;n<count;n+=50)ranges.add(new Option('Episodes '+(shown.from+n+1)+' – '+Math.min(shown.from+n+50,shown.end),n))
   ranges.value=String(offset)
   ranges.onchange=()=>{
    offset=Number(ranges.value)
    draw()
   }
   menu.append(ranges)
  }
  if(focused){
   const focus=menu.querySelector(rangeFocused?'.episode-range':'[aria-pressed="true"],.season-picker')
   if(focus)focus.focus({preventScroll:true})
  }
  const first=shown.from+offset,end=Math.min(first+50,shown.end)
  if(start){
   const pick=at>=first&&at<end?at:first
   if(start.dataset.play!==item.id){
    hub.changeSeason(item)
    root.querySelector('#panel-title').textContent=item.title
    root.querySelector('.synopsis p').textContent=[item.year,item.genre].filter(Boolean).join(' · ')
    root.querySelector('.synopsis .cover').innerHTML=posterImg(item)
    root.querySelector('.synopsis [data-save]').outerHTML=saveButton(item)
    const link=root.querySelector('.synopsis a')
    if(link)link.href=officialSearch(item)
   }
   start.dataset.play=item.id
   start.dataset.index=pick
   start.querySelector('span').textContent=pos(item,pick)?'Resume':'Play episode '+item.eps[pick].n
  }
  const scroll=box.scrollTop
  const key=selected+'-'+offset
  box.innerHTML=item.eps.slice(first,end).map((e,n)=>entry(item,e,first+n,watching&&shown===active&&first+n===index)).join('')
  const playing=box.querySelector('.playing')
  box.scrollTop=box.dataset.season===key?scroll:playing?playing.offsetTop-box.clientHeight/3:0
  box.dataset.season=key
  if(watching){
   const label=read('spoilers',false)&&!hub.finished(c,index)?'Episode '+c.eps[index].n:c.eps[index].title.replace(/^S1 · /,'')
   root.querySelector('.watch-title p').textContent=(all.length>1?active.label+' · ':'')+label
   const buttons=root.querySelector('.watch-title .buttons')
   const next=all[all.indexOf(active)+1]
   const old=buttons.querySelector('[data-next-season]')
   if(old)old.remove()
   if(index+1===c.eps.length&&next&&next.item!==c){
    buttons.insertAdjacentHTML('beforeend','<button class="btn gold" data-next-season data-play="'+esc(next.item.id)+'" data-index="0">Next season '+icon('right')+'</button>')
   }
  }
  return true
 }
 function loadEpisodes(item){
  animeEpisodeInfo(item).then(()=>{
   if(!connected()||!item.episodeDetails)return
   if(watching&&item===c){
    const buttons=root.querySelector('.watch-title .buttons')
    if(index+1<c.eps.length&&!buttons.querySelector('[data-play]:not([data-next-season])')){
     buttons.insertAdjacentHTML('beforeend','<button class="btn gold" data-play="'+esc(c.id)+'" data-index="'+(index+1)+'">Next episode '+icon('right')+'</button>')
    }
   }
   if(item===c||item.id===selected)draw()
  }).catch(()=>{})
 }
 draw()
 loadEpisodes(c)
 discoverSeasons(c,draw).catch(()=>{})
}
function detail(c){
 if(!c||hub.hidden(c))return notify('This title is unavailable.')
 const current=latest(c)
 const start=(current==null?void 0:current.i)||0
 const season=((_t55)=>_t55==null?void 0:((_t56)=>_t56==null?void 0:_t56.season)(_t55[start]))(c.eps)||1
 modal(`<div class="box"><div class="split"><h2>${esc(c.title)}</h2>${closeBtn}</div>
 <div class="synopsis">${'<div class="cover">'+posterImg(c)+'</div>'}
 <div><p>${esc([c.year,c.genre].filter(Boolean).join(' · '))}</p>
 ${c.desc&&!hub.spoiler(c)?'<p class="summary">'+esc(c.desc)+'</p>':''}
 <div class="buttons"><button class="btn gold" id="start" data-index="${start}" data-play="${esc(c.id)}">${icon('play')}<span>${current?'Resume':c.eps?'Play episode 1':'Watch now'}</span></button>${saveButton(c)}${c.online?`<a class="btn" href="${officialSearch(c)}" target="_blank" rel="noopener">Find official watch options</a>`:''}</div></div></div>
 ${hub.tools(c)}
 ${c.eps?'<div class="ephead">'+seasonMenu(c,season)+'</div><div class="episodes"></div>':''}</div>`)
 if(c.eps){
  if(c.group==='anime'){animeEpisodePanel(panel,c,start,false);return}
  function list(s){
   const first=c.eps.findIndex(e=>(e.season||1)===s)
   const resume=current&&s===season
   $('#start').dataset.index=resume?start:first
   $('#start span').textContent=resume?'Resume':'Play episode '+(c.eps[first].n||1)
   $('.episodes').innerHTML=c.eps.map((e,i)=>(e.season||1)===s?entry(c,e,i):'').join('')
  }
  if($('#season'))$('#season').onchange=e=>list(+e.target.value)
  list(season)
 }
}
function stamp(n){
 n=Math.max(0,Math.floor(n)||0)
 const two=x=>String(x).padStart(2,'0')
 return (n>=3600?Math.floor(n/3600)+':'+two(Math.floor(n/60)%60):Math.floor(n/60))+':'+two(n%60)
}
let flush=null, control=null
function art(c){return esc(c.image||'')}

async function prepare(c,run){
 if(!c.online||c.mal||c.group==='movies'||((_t57)=>_t57==null?void 0:_t57.length)(c.eps)){run();return}
 modal('<div class="box"><div class="split"><h2>'+esc(c.title)+'</h2>'+closeBtn+'</div><p id="lookup">Loading title…</p></div>')
 const el=$('#lookup')
 try{
  await resolveTitle(c)
  if(el.isConnected&&panel.open)run()
 }catch{
  if(el.isConnected)el.textContent='Could not load the player ID or episodes. Try another title or check your connection.'
 }
}

const exitDialog=$('#exit-player')
for(const d of [panel,exitDialog])if(d&&typeof d.showModal!=='function'){
 Object.defineProperty(d,'open',{get(){return d.hasAttribute('open')}})
 d.showModal=()=>d.setAttribute('open','')
 d.close=()=>{d.removeAttribute('open');d.dispatchEvent(new Event('close'))}
}
let watchVersion=0,watchRoute=null
function warnBeforeUnload(event){
 event.preventDefault()
 event.returnValue=true
}
function askToExit(destination){
 if(!watchRoute||exitDialog.open)return
 watchRoute.destination=destination
 exitDialog.showModal()
 $('#keep-watching').focus()
}
function keepWatching(){
 exitDialog.close()
 if(!watchRoute||location.hash===watchRoute.hash)return
 // Browser Back/Forward changes the URL before hashchange. Undo that
 // traversal without recreating the video, iframe or its playback state.
 const index=((_t58)=>_t58==null?void 0:((_t59)=>_t59==null?void 0:_t59.index)(_t58.currentEntry))(window.navigation)
 const delta=watchRoute.index-index
 if(index>=0&&watchRoute.index>=0&&delta)history.go(delta)
 else if(((_t60)=>_t60==null?void 0:_t60.libraryView)(history.state)&&watchRoute.back===(location.hash||'#home'))history.forward()
 else history.back()
}
function confirmExit(){
 if(!watchRoute)return
 const {destination,hash}=watchRoute
 exitDialog.close()
 watchRoute=null
 if(location.hash!==hash){go();return}
 if(destination==='back')backToLibrary()
 else if(destination)location.hash=destination
}
$('#keep-watching').onclick=keepWatching
$('#confirm-exit').onclick=confirmExit
exitDialog.oncancel=e=>{e.preventDefault();keepWatching()}
exitDialog.onclick=e=>{
 if(e.target!==exitDialog)return
 const r=exitDialog.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)keepWatching()
}
document.querySelector('header').addEventListener('click',e=>{
 const link=e.target.closest('a[href^="#"]')
 if(!watchRoute||!link||e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
 e.preventDefault()
 askToExit(link.hash)
})
function leaveWatch(){
 hub.endWatch()
 watchVersion++
 watchRoute=null
 window.removeEventListener('beforeunload',warnBeforeUnload)
 if(exitDialog.open)exitDialog.close()
 ;((_t61)=>_t61==null?void 0:_t61())(flush)
 control=flush=null
 document.body.classList.remove('watching')
}


function play(c,i=0){
 if(!c||hub.hidden(c)||exitDialog.open)return
 const path='#watch/'+encodeURIComponent(c.id)+'/'+i
 const state=page==='watch'?history.state:{jayiBack:location.hash||'#welcome',y:scrollY,query:((_t62)=>_t62==null?void 0:_t62.value)($('#query')),offsets:[...document.querySelectorAll('.strip')].map(el=>el.scrollLeft)}
 if(panel.open)panel.close()
 if(c.online)write('watchTitle',c)
 if(page!=='watch')history.replaceState({libraryView:state},'',location.href)
 const method=page==='watch'?'replaceState':'pushState'
 history[method](state,'',path)
 go()
}
async function showWatch(){
 page='watch'
 watchRoute={hash:location.hash,back:((_t63)=>_t63==null?void 0:_t63.jayiBack)(history.state),index:((_t64)=>_t64==null?void 0:((_t65)=>_t65==null?void 0:_t65.index)(_t64.currentEntry))(window.navigation)}
 window.addEventListener('beforeunload',warnBeforeUnload)
 document.body.classList.add('watching')
 markPage()
 const token=watchVersion
 const [,encoded,index]=location.hash.slice(1).split('/')
 main.innerHTML='<div class="watch-shell"><button class="return" data-back>'+icon('left')+'Back</button><div id="watch-body"><p>Loading player…</p></div></div>'
 const container=$('#watch-body')
 window.scrollTo(0,0)
 try{
  const id=decodeURIComponent(encoded)
  if(token!==watchVersion)return
  const cached=read('watchTitle',null)
  if(!find(id)&&(cached==null?void 0:cached.id)===id&&cached.online)merge([cached])
  if(!find(id)&&/^(mal|ani)-[1-9]\d{0,8}$/.test(id))await loadAnimeTitle(id)
  const c=find(id)
  if(!c||hub.hidden(c))throw Error()
  if(c.online)await resolveTitle(c)
  if(token!==watchVersion)return
  const i=Number(index)
  if(c.group==='anime'&&i>=c.eps.length&&(c.unknownCount||c.airing)){
   await animeEpisodeInfo(c)
   if(token!==watchVersion)return
  }
  if(!Number.isInteger(i)||i<0||i>=(((_t66)=>_t66==null?void 0:_t66.length)(c.eps)||1))throw Error()
  document.title=c.title+' · jayi'
  const ep=((_t67)=>_t67==null?void 0:_t67[i])(c.eps)
  const next=i+1<((_t68)=>_t68==null?void 0:_t68.length)(c.eps)
  container.innerHTML=`<div class="watch-layout ${ep?'with-episodes':''}">
   <div class="watch-column">
   <div id="stage" class="watch-stage">
    <div id="surface"></div>
    <button type="button" id="exit-fullscreen" data-fullscreen aria-label="Exit fullscreen" title="Exit fullscreen (Esc)">${icon('shrink')}</button>
   </div>
   <div id="players"></div>
   <div class="watch-title"><div><small>${esc([c.year,c.genre].filter(Boolean).join('  ·  '))}</small>
   <h1>${esc(c.title)}</h1>${ep?'<p>'+hub.episodeName(c,ep,i)+'</p>':''}</div>
   <div class="buttons">${saveButton(c)}${next?`<button class="btn gold" data-play="${esc(c.id)}" data-index="${i+1}">Next episode ${icon('right')}</button>`:''}</div></div>
   <div id="controls"></div>
   ${c.desc&&!hub.spoiler(c)?'<p class="watch-desc">'+esc(c.desc)+'</p>':''}
   </div>
   ${ep?`<aside class="episode-rail">
    ${seasonMenu(c,ep.season||1)}
    <label class="autolabel">Autoplay next episode <input type="checkbox" id="auto" ${read('auto',false)?'checked':''}></label>
    <div class="episodes"></div>
   </aside>`:''}
  </div>`
  if(ep){
   $('#auto').onchange=e=>write('auto',e.target.checked)
   if(c.group==='anime')animeEpisodePanel(container,c,i,true)
   else{
    const list=s=>{
     const box=$('.episodes')
     box.innerHTML=c.eps.map((item,n)=>(item.season||1)===s?entry(c,item,n,n===i):'').join('')
     const active=box.querySelector('.playing')
     box.scrollTop=active?active.offsetTop-box.offsetTop-box.clientHeight/3:0
    }
    if($('#season'))$('#season').onchange=e=>list(+e.target.value)
    list(ep.season||1)
   }
  }
  try{hub.beforePlayer(c)}catch{}
  watchPlayer(c,i)
  try{hub.watch(c,i)}catch(e){console.warn('Extra controls unavailable',e)}
 }catch(error){
  if(token!==watchVersion)return
  console.warn('Unable to open player',error)
  container.innerHTML='<div class="empty"><h2>Video unavailable</h2><p>Check your connection and try again.</p><button class="btn" id="again">Try again</button></div>'
  $('#again').onclick=go
 }
}
function backToLibrary(){
 returnState=history.state
 if(((_t69)=>_t69==null?void 0:_t69.jayiBack)(history.state))history.back()
 else location.hash='home'
}
// Expand the existing stage so cross-origin players keep their session.
async function toggleFullscreen(){
 const stage=$('#stage')
 if(!stage||exitDialog.open)return
 if(stage.classList.contains('window-full')){
  stage.classList.remove('window-full')
  ;((_t70)=>_t70==null?void 0:_t70.focus({preventScroll:true}))($('#enter-fullscreen'))
  return
 }
 if(document.fullscreenElement||document.webkitFullscreenElement){
  const exit=document.exitFullscreen||document.webkitExitFullscreen
  try{await exit.call(document)}catch{notify('Press Esc to exit fullscreen.')}
  return
 }
 const enter=stage.requestFullscreen||stage.webkitRequestFullscreen
 if(enter){
  try{await enter.call(stage);return}catch{}
 }
 // Some mobile browsers only allow native fullscreen for a video element.
 if(stage.isConnected){
  stage.classList.add('window-full')
  $('#exit-fullscreen').focus({preventScroll:true})
 }
}
// Use only provider IDs for frame URLs. No stream-index response can open a page.
const playerOrigin='https://bingeapi.st'
const stellarOrigin='https://stellar.rip'
const animeOrigin='https://api.aniweeb.net'
const vidcloudOrigin='https://vidcloud.sbs'
const animeDetailsPending=new Map()
async function loadAnimeTitle(id){
 const [kind,value]=id.split('-')
 const field=kind==='mal'?'idMal':'id'
 let record
 try{
  const rows=await aniRequest('query ($id:Int){ Page(perPage:1){ media('+field+':$id,type:ANIME,isAdult:false){ id idMal format isAdult title { english romaji native } coverImage { large } bannerImage seasonYear genres episodes status nextAiringEpisode { episode airingAt } } } }',{id:numberId(value)})
  record=rows[0]&&animeRecord(rows[0])
 }catch(error){
  if(kind!=='mal')throw error
  const data=await api('https://api.jikan.moe/v4/anime/'+value)
  if(numberId(((_t71)=>_t71==null?void 0:_t71.mal_id)(data.data))===Number(value))record=jikanRecord(data.data)
 }
 if(record)merge([{...record,id}])
}
function animeEpisodeInfo(c){
 if(c.episodeDetails)return Promise.resolve()
 if(animeDetailsPending.has(c.id))return animeDetailsPending.get(c.id)
 const request=(async()=>{
  if(!numberId(c.anilist)&&numberId(c.mal)){
   const rows=await aniRequest('query ($mal:Int){ Page(perPage:1){ media(idMal:$mal,type:ANIME,isAdult:false){ id } } }',{mal:c.mal})
   c.anilist=numberId(((_t72)=>_t72==null?void 0:_t72.id)(rows[0]))
  }
  const id=numberId(c.anilist)
  if(!id)return
  const data=await api(animeOrigin+'/episodes/'+id)
  if(numberId((data==null?void 0:data.anilistId))!==id||!Array.isArray(data.episodes))return
  for(const row of data.episodes){
   const n=numberId((row==null?void 0:row.number))
   if(!n||n>10000||row.airDate&&row.airDate>today)continue
   if(n>c.eps.length){
    if(!c.unknownCount&&!c.airing)continue
    while(c.eps.length<n){
     const k=c.eps.length+1
     c.eps.push({season:1,n:k,num:10000+k,title:'Episode '+k})
    }
   }
   const target=c.eps[n-1]
   if(typeof row.title==='string'&&row.title.trim())target.title='E'+n+' · '+row.title.trim().slice(0,160)
   if(typeof row.sub==='boolean')target.sub=row.sub
   if(typeof row.dub==='boolean')target.dub=row.dub
  }
  c.episodeDetails=true
 })().finally(()=>animeDetailsPending.delete(c.id))
 animeDetailsPending.set(c.id,request)
 return request
}
// Treat the episode page as data. Never insert provider HTML or run its
// click handlers. Only a direct MP4 or HLS source can reach the video element.
function aniweebMedia(html){
 const match=html.match(/window\.__ANIWEEB_PLAYER\s*=\s*(\{[\s\S]*?\})\s*;?\s*<\/script>/i)
 if(!match)return []
 try{
  const data=JSON.parse(match[1])
  const source=data.mp4||data.hls
  if(typeof source!=='string'||!source.trim())return []
  const url=new URL(source,animeOrigin).href
  const subtitles=Array.isArray(data.subtitles)?data.subtitles.map(row=>typeof row==='string'?row:{
   url:(row==null?void 0:row.url)||(row==null?void 0:row.src)||(row==null?void 0:row.file),label:(row==null?void 0:row.label)||(row==null?void 0:row.lang),kind:(row==null?void 0:row.kind)
  }):[]
  return videoLinks({sources:[{url,subtitles,isM3U8:!data.mp4}]},'Luna')
 }catch{return []}
}
function decodeVidcloud(raw){
 if(!raw)return null
 if(typeof raw==='object'&&!raw.encrypted)return raw
 const text=typeof raw==='object'&&raw.encrypted?raw.data:raw
 if(typeof text!=='string'||!text)return null
 try{
  let b64=text.replace(/-/g,'+').replace(/_/g,'/')
  while(b64.length%4)b64+='='
  const bin=atob(b64)
  const bytes=new Uint8Array(bin.length)
  for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i)^((0x4d+(i%23))&0xff)
  return JSON.parse(new TextDecoder().decode(bytes))
 }catch{return null}
}
function vidcloudProxy(url){
 if(location.protocol==='file:')return url
 try{
  const u=new URL(url)
  if(u.origin===vidcloudOrigin&&(/^\/stream\/(?:manifest\.m3u8|subs\.vtt)$/.test(u.pathname)||u.pathname==='/api/hls/manifest'))
   return '/api/aniweeb?path='+encodeURIComponent(u.pathname+u.search)
 }catch{}
 return url
}
async function vidcloudVideos(id,episode,track,signal){
 for(const server of [1,3]){
  if(signal.aborted)return []
  const sourcePath=`/embed-2/v3/e-1/getSources?id=${id}-${episode}-${server}-${track}`
  const sourceUrl=location.protocol==='file:'?vidcloudOrigin+sourcePath:'/api/aniweeb?path='+encodeURIComponent(sourcePath)
  const raw=await playerRequest(sourceUrl,signal,false,{},7000).catch(()=>null)
  const data=decodeVidcloud(raw)
  if(!Array.isArray((data==null?void 0:data.sources))||!data.sources.length)continue
  const subtitles=(Array.isArray(data.tracks)?data.tracks:[])
   .filter(t=>(t==null?void 0:t.kind)!=='thumbnails'&&!/\[ass\]/i.test((t==null?void 0:t.label)||''))
   .map(t=>({url:(t==null?void 0:t.file)||(t==null?void 0:t.url),label:(t==null?void 0:t.label)||(t==null?void 0:t.lang),kind:(t==null?void 0:t.kind)}))
  const links=videoLinks({
   sources:data.sources.map(s=>({
    url:(s==null?void 0:s.file)||(s==null?void 0:s.url),
    subtitles,
    isM3U8:(s==null?void 0:s.type)==='hls'||/manifest\.m3u8|\/api\/hls\/manifest/i.test((s==null?void 0:s.file)||(s==null?void 0:s.url)||'')
   }))
  },'Luna')
  if(links.length)return links.map(item=>({
   ...item,
   src:vidcloudProxy(item.src),
   subs:item.subs.map(s=>typeof s==='string'?vidcloudProxy(s):{...s,url:vidcloudProxy((s==null?void 0:s.url)||(s==null?void 0:s.src)||(s==null?void 0:s.file))})
  }))
 }
 return []
}
async function aniweebVideos(c,ep,lang,signal){
 const ani=numberId(c.anilist),mal=numberId(c.mal),episode=numberId((ep==null?void 0:ep.n))
 if(!episode||(!ani&&!mal))return []
 const path=ani?'ani/'+ani:'mal/'+mal
 const track=lang==='dub'?'dub':'sub'
 const query=episode+'?track='+track
 const embed=animeOrigin+'/embed/'+path+'/'+query
 let defaultNumber=0,iframeAni=0
 const readServer=async n=>{
  const page=await playerRequest(embed+(n?'&server='+n:''),signal,true,{redirect:'error'},7000)
  if(!n){
   defaultNumber=numberId(((_t73)=>_t73==null?void 0:_t73[1])(page.match(/"server"\s*:\s*(\d+)/)))
   iframeAni=numberId(((_t74)=>_t74==null?void 0:_t74[1])(page.match(/vidcloud\.sbs\/embed\/ani\/(\d+)\//i)))
  }
  return aniweebMedia(page)
 }
 // Check VidCloud and numbered servers if the default player only offers a hosted frame.
 const [first,vc]=await Promise.all([
  readServer(0).catch(()=>[]),
  ani?vidcloudVideos(ani,episode,track,signal).catch(()=>[]):Promise.resolve([])
 ])
 if(first.length||signal.aborted)return first
 if(vc.length)return vc
 const resolvedId=numberId(c.anilist)||iframeAni
 if(!resolvedId||signal.aborted)return []
 if(!ani){
  const fallback=await vidcloudVideos(resolvedId,episode,track,signal).catch(()=>[])
  if(fallback.length||signal.aborted)return fallback
 }
 const list=await playerRequest(animeOrigin+'/servers/ani/'+resolvedId+'/'+query,signal,false,{},4000)
 if(signal.aborted||numberId((list==null?void 0:list.anilistId))!==resolvedId||numberId(list.episode)!==episode||
    list.track!==track||!Array.isArray(list.servers))return []
 const servers=[...new Set(list.servers.map(row=>numberId((row==null?void 0:row.server))).filter(n=>n&&n!==defaultNumber))]
 const options=await Promise.all(servers.slice(0,4).map(n=>readServer(n).catch(()=>[])))
 return options.flat()
}
const animeMappings=new Map()
// The hosted TV catalog uses absolute episode numbers within One Piece arcs.
const onePieceStarts=[1,62,78,93,131,144,196,229,264,337,382,408,422,457,517,579,629,747,783,878,892,1089,1156]
const serverOrders=['','87,88,80','85,81,86','95,84,93','82,94,91,92']
let playerChoice=null
async function mappedAnime(c,signal){
 const key=numberId(c.mal)?'mal_id='+numberId(c.mal):numberId(c.anilist)?'anilist_id='+numberId(c.anilist):''
 if(!key)return null
 if(animeMappings.has(key))return animeMappings.get(key)
 const data=await playerRequest('https://api.ani.zip/mappings?'+key,signal)
 if(signal.aborted||!(data==null?void 0:data.mappings))return null
 const m=data.mappings
 if(numberId(m.mal_id)&&numberId(c.mal)&&Number(m.mal_id)!==Number(c.mal))return null
 if(numberId(m.anilist_id)&&numberId(c.anilist)&&Number(m.anilist_id)!==Number(c.anilist))return null
 if(/^tt\d+$/.test(m.imdb_id))c.imdb=m.imdb_id
 animeMappings.set(key,data)
 return data
}
async function animeByTitle(c,signal){
 // Only accept a unique, animated release from the same year. Never choose
 // the first free-text result or guess a sequel's season.
 if(!c.year||!c.title||/\b(season|part|cour)\s*\d|\d+(st|nd|rd|th) season/i.test(c.title))return null
 const type=c.format==='MOVIE'?'movie':'series'
 const data=await playerRequest(cine+'/catalog/'+type+'/top/search='+encodeURIComponent(c.title)+'.json',signal)
 const matches=(data.metas||[]).filter(m=>/^tt\d+$/.test(m.id)&&!m.adult&&
  ((_t75)=>_t75==null?void 0:_t75.some(g=>g==='Animation'||g==='Anime'))(m.genres)&&normalize(m.name||'')===normalize(c.title)&&
  String(m.year||m.releaseInfo||m.released).slice(0,4)===String(c.year))
 return matches.length===1?matches[0].id:null
}
async function episodeRoute(c,ep,signal){
 let id=numberId(c.tmdb)||(/^tt[0-9]+$/.test(c.id)?c.id:null)
 let season=(ep==null?void 0:ep.season),n=(ep==null?void 0:ep.n)
 if(c.group==='anime'){
  if(Number(c.mal)===21&&numberId(n))return 'tv/37854/'+onePieceStarts.filter(first=>first<=n).length+'/'+n
  const mapped=animeTV[c.mal]
  if(mapped){
   id=mapped[0];season=mapped[1]
  }else{
   const data=await mappedAnime(c,signal).catch(()=>null)
   if(signal.aborted)return null
   const m=(data==null?void 0:data.mappings)||{},e=((_t76)=>_t76==null?void 0:((_t77)=>_t77==null?void 0:_t77[n])(_t76.episodes))(data)
   id=numberId(m.themoviedb_id)||id||(/^tt\d+$/.test(c.imdb)?c.imdb:null)
   if(!id){
    id=await animeByTitle(c,signal).catch(()=>null)
    if(id)c.imdb=id
   }
   season=numberId((e==null?void 0:e.seasonNumber))||numberId((e==null?void 0:e.season))||numberId(m.tvdbseason)||season
   n=numberId((e==null?void 0:e.episodeNumber))||numberId((e==null?void 0:e.episode))||n
  }
  if(id&&c.format==='MOVIE')return 'movie/'+id
 }
 if(!id||ep&&(!numberId(season)||!numberId(n)))return null
 return ep?'tv/'+id+'/'+season+'/'+n:'movie/'+id
}
function watchPlayer(c,i){
 const ep=((_t78)=>_t78==null?void 0:_t78[i])(c.eps),surface=$('#surface'),bar=$('#players')
 const isAnime=c.group==='anime'
 const isSeries=c.group==='series'&&!!ep
 const hasDirect=directSources(c,ep).length>0
 const hasStellar=isSeries&&c.id==='tt4158110'&&numberId(c.tmdb)&&location.protocol!=='file:'
 const pilot=hasStellar&&ep.season===1&&ep.n===1
 const primary=isAnime?'anime':hasDirect?'direct':pilot?'stellar':'hosted'
 bar.innerHTML=`<div class="source-row">
  <div class="player-tabs" role="group" aria-label="Choose player">
   ${hasStellar?'<button data-mode="stellar">Stellar</button>':''}
   ${isAnime?'<button data-mode="anime">Luna</button>':''}
   <button data-mode="hosted">Nova</button>
   ${hasDirect?'<button data-mode="direct">Direct</button>':''}
  </div>
  ${isAnime?'<select id="anime-track" aria-label="Anime audio"><option value="sub">Sub</option><option value="dub">Dub</option></select>':''}
  ${isAnime||isSeries?'<button class="chip" id="next-server">Try another server</button>':''}
  <div class="player-actions">
   <button class="refresh-player" title="Reload player" aria-label="Reload player"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/></svg>Reload</button>
   <button type="button" id="enter-fullscreen" data-fullscreen title="Fullscreen (F)" aria-keyshortcuts="F" aria-controls="stage">${icon('expand')}Fullscreen</button>
  </div>
  </div><p class="player-tip" id="player-state" role="status"></p>`
 const state=$('#player-state'),buttons=bar.querySelectorAll('[data-mode]')
 let active,server=0,useIMDb=false
 const attempted=new Set()
 const nextServer=$('#next-server')
 function anotherServer(){
  if(hasStellar&&active!=='stellar'){
   playerChoice={id:c.id,mode:'stellar'}
   select('stellar')
   return
  }
  server=(server+1)%serverOrders.length
  if(isSeries)playerChoice={id:c.id,mode:'hosted'}
  select('hosted')
  state.textContent='Trying a different server for this episode…'
 }
 function select(mode,automatic=false){
  ;((_t79)=>_t79==null?void 0:_t79())(flush)
  control=flush=null
  if(!automatic)attempted.clear()
  attempted.add(mode)
  active=mode
  surface.replaceChildren()
  $('#controls').replaceChildren()
  $('#controls').hidden=mode!=='direct'&&mode!=='anime'
  if(nextServer){
   nextServer.hidden=!isSeries&&mode!=='hosted'
   nextServer.onclick=isSeries||mode==='hosted'?anotherServer:null
   if(hasStellar)nextServer.textContent=mode==='stellar'?'Try Nova':'Try Stellar'
  }
  if(isAnime)$('#anime-track').hidden=mode!=='anime'
  state.textContent=''
  for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.mode===mode))
  if(isAnime&&mode==='anime'){
   const backup=()=>{
    select('hosted',true)
    state.textContent='No playable Luna video for this track. Switched to Nova.'
   }
   mediaPlayer(c,i,attempted.has('hosted')?null:backup,()=>select('anime'),true)
   return
  }
  if(mode==='direct'){
   mediaPlayer(c,i,null,()=>select('direct'))
   return
  }
  const ctl=new AbortController(),signal=ctl.signal
  let frame,waitTimer,started=false,t=0,d=0,last=0,finished=false
  const key=progressKey(c,i)
  function fallback(message){
   if(signal.aborted)return
   const candidates=isAnime?['anime','hosted']:hasStellar?['stellar','hosted']:['hosted']
   const next=candidates.find(name=>!attempted.has(name))
   if(!next){state.textContent=message;return}
   select(next,true)
   state.textContent=message+' Trying '+(next==='stellar'?'Stellar':next==='anime'?'Luna':'Nova')+'.'
  }
  function sync(force){
   if(finished||!started||t<1||d<=0||t>=d||(!force&&Date.now()-last<4000))return
   progress[key]={i,t,d,at:Date.now()}
   if(!last&&!seedIDs.has(c.id))savedOnline()
   last=progress[key].at
   write('progress',progress)
  }
  flush=()=>{
   sync(true)
   clearTimeout(waitTimer)
   ctl.abort()
   ;((_t80)=>_t80==null?void 0:_t80.remove())(frame)
  }
  surface.innerHTML='<div class="start-screen"><strong>Opening player…</strong><span class="loading-line"></span></div>'
  function playback(event,info){
   if(event==='play'||event==='pause'){
    if(event==='play'){
     clearTimeout(waitTimer)
     if(!started||finished)remember(c,i,'Played')
     started=true;finished=false;state.textContent=''
    }
    if(started&&event==='pause')sync(true)
   }else if(event==='duration'&&Number.isFinite(info)&&info>0){
    d=info
   }else if((event==='time'||event==='seek')&&Number.isFinite(info)&&info>=0){
    t=info
    sync(event==='seek')
   }else if(event==='ended'&&started&&!finished){
    finished=true
    delete progress[key];write('progress',progress)
    remember(c,i,'Finished')
    if(i+1<((_t81)=>_t81==null?void 0:_t81.length)(c.eps)&&((_t82)=>_t82==null?void 0:_t82.checked)($('#auto')))play(c,i+1)
   }
  }
  if(mode==='stellar'&&hasStellar){
   const url=new URL('/en/watch/embed/tv/'+[c.tmdb,ep.season,ep.n].join('-'),stellarOrigin)
   url.search='autoPlay=true&nextButton=false&autoNext=false'
   const resume=pos(c,i)
   if((resume==null?void 0:resume.t)>0&&resume.t<resume.d-1)url.searchParams.set('startAt',Math.floor(resume.t))
   frame=document.createElement('iframe')
   frame.title=c.title+' · '+ep.title+' · Stellar'
   frame.referrerPolicy='strict-origin-when-cross-origin'

   frame.allow='autoplay; fullscreen; picture-in-picture; encrypted-media'
   frame.allowFullscreen=true
   const init=()=>((_t83)=>_t83==null?void 0:_t83.postMessage({type:'STELLAR_EMBED_INIT'},stellarOrigin))(frame.contentWindow)
   frame.addEventListener('load',init,{signal})
   frame.addEventListener('error',()=>fallback('Stellar could not load.'),{signal})
   window.addEventListener('message',e=>{
    if(e.origin!==stellarOrigin||e.source!==frame.contentWindow)return
    const {type,data}=e.data||{}
    if(type==='STELLAR_EMBED_READY'){
     clearTimeout(waitTimer)
     init()
     if(!started)state.textContent='Press Play inside Stellar if playback hasn’t started.'
     return
    }
    if(type!=='PLAYER_EVENT'||!data)return
    if(data.tmdbId!=null&&Number(data.tmdbId)!==Number(c.tmdb))return
    if(data.season!=null&&Number(data.season)!==ep.season)return
    if(data.episode!=null&&Number(data.episode)!==ep.n)return
    const name=data.event
    if(name==='error'){fallback('Stellar could not play this episode.');return}
    if(!['play','timeupdate','pause','seeked','ended'].includes(name))return
    clearTimeout(waitTimer)
    playback('duration',data.duration)
    if(name==='play'||(!started&&name==='timeupdate'&&data.currentTime>0))playback('play')
    playback(name==='seeked'?'seek':'time',data.currentTime)
    if(name==='pause'||name==='ended')playback(name)
   },{signal})
   waitTimer=setTimeout(()=>fallback('Stellar did not respond.'),18000)
   frame.src=url.href
   surface.replaceChildren(frame)
   return
  }
  async function open(){
   const route=useIMDb?'tv/'+c.id+'/'+ep.season+'/'+ep.n:await episodeRoute(c,ep,signal)
   if(signal.aborted)return
   if(!route)throw Error('No episode mapping')
   const url=new URL('/embed/'+route,playerOrigin)
   url.search='theme=dark&title=0&episodes=0&next=0&autonext=0&pause_overlay=0&right_click=0&autoplay=1'
   if(isAnime){
    url.searchParams.set('sub_lang','eng')
    url.searchParams.set('sub_os','1')
   }
   if(serverOrders[server])url.searchParams.set('servers',serverOrders[server])
   frame=document.createElement('iframe')
   frame.title=c.title+(ep?' · '+ep.title:'')+' · Nova'
   frame.referrerPolicy='no-referrer'
   frame.allow='autoplay; fullscreen; picture-in-picture; encrypted-media'
   frame.allowFullscreen=true
   frame.src=url.href
   function send(command,value){
    if(!signal.aborted)((_t84)=>_t84==null?void 0:_t84.postMessage({source:'bingeapi_player_command',command,value},playerOrigin))(frame.contentWindow)
   }
   control=action=>{
    if(action==='toggle')send('toggle')
    else{
     t=Math.max(0,Math.min(d||Infinity,t+(action==='back'?-10:10)))
     send('seek',t)
    }
   }
   window.addEventListener('message',e=>{
    if(e.origin!==playerOrigin||e.source!==frame.contentWindow||((_t85)=>_t85==null?void 0:_t85.source)(e.data)!=='bingeapi_player')return
    const {event,info}=e.data
    if(event==='error'){
     const message=typeof info==='string'?info:String((info==null?void 0:info.message)||'')
     const missing=/(?:show|title|series|movie|episode) (?:was |is |could )?not (?:be )?found/i.test(message)
     if(isSeries&&missing&&!useIMDb&&numberId(c.tmdb)&&/^tt\d+$/.test(c.id)){
      useIMDb=true
      select('hosted',true)
      state.textContent='Looking up this episode by IMDb ID…'
      return
     }
     // Let the provider handle individual server failures before switching players.
     const exhausted=/all (?:available )?servers (?:have )?failed|no (?:available |playable |working |streaming |video )*(?:sources|streams|servers)\b|(?:file|episode) (?:is |isn['’]t )?(?:unavailable|not available)|episode isn['’]t available/i.test(message)
     if((isAnime||isSeries)&&(exhausted||missing)){
      fallback('Nova could not play this episode.')
      return
     }
     state.textContent=isSeries?'One server failed. If playback stalls, choose Try another server.':'This server had trouble. Try another server in Nova.'
     return
    }
    if(isSeries&&event==='serverchange'&&typeof info==='string'&&!started){
     state.textContent='Connecting to '+info.slice(0,40)+'…'
    }
    playback(event,info)
   },{signal})
   frame.onerror=()=>{
    if(signal.aborted)return
    if(isAnime||isSeries)fallback('Nova could not load.')
    else state.textContent='Nova is unavailable right now.'
   }
   waitTimer=setTimeout(()=>{
    if(!started)state.textContent=hasStellar?'Press Play inside the video. If the screen stays blank, choose Stellar.':isSeries?'Press Play inside the video. If the screen stays blank, choose Try another server.':'If the video hasn’t started, press Play in the player.'
   },15000)
   surface.replaceChildren(frame)
  }
  open().catch(()=>{
   if(signal.aborted)return
   if(isAnime&&!attempted.has('anime'))fallback('No Nova match for this episode.')
   else state.textContent='No Nova match for this episode.'
  })
 }
 for(const b of buttons)b.onclick=()=>{
  playerChoice={id:c.id,mode:b.dataset.mode}
  select(b.dataset.mode)
 }
 bar.querySelector('.refresh-player').onclick=()=>select(active)
 select((playerChoice==null?void 0:playerChoice.id)===c.id?playerChoice.mode:primary)
}


function remoteURL(s){
 try{
  const u=new URL(s)
  if(u.protocol==='https:'&&!u.username&&!u.password&&/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname)&&!/\.(local|localhost|internal)$/i.test(u.hostname))return u.href
 }catch{}
}
async function playerRequest(url,signal,asText=false,options={},timeout=13000){
 const ctl=new AbortController()
 const stop=()=>ctl.abort()
 if(signal.aborted)stop()
 signal.addEventListener('abort',stop,{once:true})
 const timer=setTimeout(stop,timeout)
 try{
  const r=await fetch(url,{...options,signal:ctl.signal,credentials:'omit',referrerPolicy:'no-referrer'})
  if(!r.ok||+r.headers.get('content-length')>6000000)throw Error('Source unavailable')
  const data=await r.text()
  if(data.length>6000000)throw Error('Too large')
  return asText?data:JSON.parse(data)
 }finally{
  clearTimeout(timer)
  signal.removeEventListener('abort',stop)
 }
}
function stremioPath(c,ep){
 const id=c.imdb||c.id
 if(!/^tt\d+$/.test(id))return ''
 if(c.group==='anime'&&c.format==='MOVIE')return 'movie/'+id+'.json'
 const s=((_t86)=>_t86==null?void 0:_t86[1])(animeTV[c.mal])||(ep==null?void 0:ep.season)||1
 return (ep?'series/'+id+':'+s+':'+ep.n:'movie/'+id)+'.json'
}
// Lookup responses are data only. Never navigate to or render a provider page.
function videoLinks(data,name,language){
 const rows=(data==null?void 0:data.streams)||(data==null?void 0:data.sources)
 if(!Array.isArray(rows))return []
 return rows.slice(0,80).flatMap(row=>{
  if(typeof row==='string')row={url:row}
  const src=remoteURL((row==null?void 0:row.url)||(row==null?void 0:row.file))
  if(!src||row.externalUrl||row.infoHash||((_t87)=>_t87==null?void 0:_t87.proxyHeaders)(row.behaviorHints))return []
  const {pathname,hostname}=new URL(src)
  if(/(^|\.)(xxiku\.com|vidlink\.pro)$/i.test(hostname))return []
  if(/\.(?:html?|php|js|exe|zip|mkv|avi|mpd)$|\/(?:embed|iframe|ads?|popups?|preroll|vast|trailer|sample)(?:[./]|$)/i.test(pathname))return []
  const label=[row.type,row.quality,row.name,row.title,row.description].join(' ')
  let decoded
  try{decoded=decodeURIComponent(hostname+pathname)}catch{return []}
  if(row.adult||row.nsfw||row.isAdult||/\b(?:embed|iframe|trailer|sample|advertisement|preroll|porn\w*|xxx|adult|nsfw|hentai|explicit|erotica)\b/i.test((label+' '+decoded).replace(/_/g,' ')))return []
  const lang=/\bdub(?:bed)?\b/i.test(label)?'dub':/\bsub(?:bed)?\b/i.test(label)?'sub':''
  if(language&&lang&&lang!==language)return []
  const hls=/\.m3u8\b/i.test(src)||row.isM3U8===true||/mpegurl|\bhls\b|m3u8/i.test(label)
  const height=Number(((_t88)=>_t88==null?void 0:_t88[1])(label.match(/\b(360|480|540|720|1080|1440|2160)p?\b/i)))||0
  const unknown=!hls&&!/\.(mp4|webm|m4v|ogv)$/i.test(pathname)
  const english=/\b(?:eng|english)\b/i.test(label)
  return [{name,src,hls,height,unknown,english,online:true,subs:row.subtitles||row.tracks||data.subtitles||[]}]
 }).sort((a,b)=>Number(b.english)-Number(a.english)||Number(a.unknown)-Number(b.unknown)||Number(a.height>1080)-Number(b.height>1080)||b.height-a.height)
}
async function animeLinks(c,ep,lang,signal){
 const base='https://mirurotvapi.vercel.app/api/'
 let id=numberId(c.anilist)
 if(!id){
  const rows=await aniRequest('query ($mal:Int){ Page(perPage:1){ media(idMal:$mal,type:ANIME,isAdult:false){id} } }',{mal:c.mal})
  id=numberId(((_t89)=>_t89==null?void 0:_t89.id)(rows[0]))
  if(!id||signal.aborted)return []
  c.anilist=id
 }
 const list=await playerRequest(base+'episodes/'+id,signal)
 const paths=[]
 for(const provider of Object.values((list.results||list).providers||{})){
  const eps=((_t90)=>_t90==null?void 0:((_t91)=>_t91==null?void 0:_t91[lang])(_t90.episodes))(provider)
  if(!Array.isArray(eps))continue
  const e=eps.find(item=>Number(item.number!=null?item.number:item.episode!=null?item.episode:item.episodeNumber)===ep.n)
  const path=String((e==null?void 0:e.id)||'').replace(/^\/?(?:api\/)?/,'')
  if(/^watch\/[\w-]+\/\d+\/(sub|dub)\/[\w.-]+$/.test(path)&&path.split('/')[2]===String(id)&&path.split('/')[3]===lang)paths.push(path)
 }
 if(!paths.length)return []
 const results=await Promise.allSettled([...new Set(paths)].slice(0,3).map(async path=>{
  const result=await playerRequest(base+path,signal)
  const links=videoLinks(result.results||result,'Anime '+lang,lang)
  if(!links.length)throw Error('No media')
  return links
 }))
 return results.flatMap(r=>r.status==='fulfilled'?r.value:[])
}
async function lookupVideos(mirror,path,lang,signal){
 const base=mirror?'https://87d6a6ef6b58-webstreamrmbg-dev.baby-beamup.club':'https://87d6a6ef6b58-webstreamrmbg.baby-beamup.club'
 let result
 try{
  result=await playerRequest(base+'/stream/'+path,signal)
 }catch(err){
  if(signal.aborted||location.protocol==='file:'||err.name!=='TypeError')throw err
  const params=new URLSearchParams({mirror:String(mirror),path})
  result=await playerRequest('./api/sources?'+params,signal,false,{headers:{'X-Jayi':'lookup'}})
 }
 if(!Array.isArray((result==null?void 0:result.streams)))throw Error('Invalid source list')
 return videoLinks(result,mirror?'Backup':'Primary',lang)
}
function findStreams(c,ep,lang,signal){
 const tasks=[]
 const path=stremioPath(c,ep)
 if(path){
  tasks.push(lookupVideos(0,path,lang,signal),lookupVideos(1,path,lang,signal))
 }
 if(c.group==='anime'&&ep)tasks.push(animeLinks(c,ep,lang,signal))
 return tasks
}
let hlsReady
function loadHls(){
 if(window.Hls)return Promise.resolve(window.Hls)
 if(!hlsReady)hlsReady=new Promise((resolve,reject)=>{
  const s=document.createElement('script')
  s.src='https://cdn.jsdelivr.net/npm/hls.js@1.7.5/dist/hls.min.js'
  s.crossOrigin='anonymous'
  s.referrerPolicy='no-referrer'
  s.onload=()=>resolve(window.Hls)
  s.onerror=()=>{hlsReady=null;reject(Error('HLS unavailable'))}
  document.head.append(s)
 })
 return hlsReady
}
function parseCaptions(input){
 const seconds=t=>t.replace(',','.').split(':').reduce((t,n)=>t*60+Number(n),0)
 const cues=[]
 for(const block of input.trim().replace(/\r/g,'').split(/\n[ \t]*\n+/)){
  const match=block.match(/^(?:[^\n]*\n)?((?:\d+:)?\d\d:\d\d[,.]\d{1,3})\s*-->\s*((?:\d+:)?\d\d:\d\d[,.]\d{1,3})[^\n]*\n([\s\S]+)/)
  if(!match)continue
  const start=seconds(match[1]),end=seconds(match[2])
  if(end>start)cues.push([start,end,match[3].replace(/\{\\[^}]*\}/g,'')])
 }
 if(!cues.length)throw Error('No timed lines')
 return cues
}
function captionName(code){
 const label=String(code||'Subtitles').slice(0,60)
 try{return new Intl.DisplayNames(['en'],{type:'language'}).of(label)||label}catch{return label}
}
// Text tracks stay in the browser, including in native fullscreen.
function captionMenu(signal,c,ep){
 const select=$('#captions'),tip=$('#caption-tip'),delay=$('#shift')
 const rows=[]
 const preference=c.mal?'animeSubtitleLanguage':'subtitleLanguage'
 let video,hls,track,cues,request=0,choice=read(preference,c.mal?'English':'Off')
 const active=()=>rows.find(r=>r.key===select.value)
 const render=()=>{
  if(!track||!cues)return
  track.mode='hidden'
  while(((_t92)=>_t92==null?void 0:_t92.length)(track.cues))track.removeCue(track.cues[0])
  const offset=Number(delay.value)||0
  for(const [start,end,line] of cues)if(end+offset>0)track.addCue(new VTTCue(Math.max(0,start+offset),end+offset,line))
  track.mode='showing'
 }
 delay.onchange=render
 async function choose(row){
  const seq=++request
  tip.textContent=''
  delay.disabled=true
  if(track)track.mode='disabled'
  cues=null
  if(hls){
   hls.subtitleDisplay=!!(row==null?void 0:row.embedded)
   hls.subtitleTrack=(row==null?void 0:row.embedded)?row.index:-1
  }
  if(!row||!video||row.embedded)return
  try{
   tip.textContent='Loading subtitles…'
   const input=await playerRequest(row.url,signal,true)
   if(signal.aborted||seq!==request)return
   cues=parseCaptions(input)
   if(!track)track=video.addTextTrack('subtitles','jayi')
   delay.disabled=false
   render()
   tip.textContent=''
  }catch{
   if(signal.aborted||seq!==request)return
   tip.textContent='Could not read these subtitles. Choose another subtitle track.'
   select.value=''
  }
 }
 select.onchange=()=>{
  const row=active()
  choice=(row==null?void 0:row.label)||'Off'
  write(preference,choice)
  choose(row)
 }
 let count=0
 function add(items,group='Stream'){
  if(typeof items==='string')items=[items]
  if(signal.aborted||!Array.isArray(items))return
  for(let item of items.slice(0,250)){
   if(!item||item.kind==='thumbnails')continue
   if(typeof item==='string')item={url:item}
   const rawUrl=item.url||item.file
   const url=typeof rawUrl==='string'&&rawUrl.startsWith('/api/aniweeb?path=')?rawUrl:remoteURL(rawUrl)
   if(!item.embedded&&(!url||rows.some(r=>r.url===url)))continue
   const label=captionName(item.lang||item.language||item.label||item.name)
   const dup=rows.filter(r=>r.label===label&&r.group===group).length
   if(dup>=3)continue
   const key=String(++count)
   rows.push({key,label,group,url,index:item.index,embedded:item.embedded})
   select.add(new Option(label+' · '+group+(dup?' '+(dup+1):''),key))
   if(!select.value&&label===choice&&choice!=='Off'){
    select.value=key
    choose(active())
   }
  }
 }
 const path=c.online&&stremioPath(c,ep)
 if(path)playerRequest('https://opensubtitles-v3.strem.io/subtitles/'+path,signal)
  .then(d=>add(d.subtitles,'OpenSubtitles')).catch(()=>{})
 function remove(group){
  for(let n=rows.length-1;n>=0;n--)if(rows[n].group===group){
   select.remove(n+1)
   rows.splice(n,1)
  }
 }
 return {
  attach(v,subs){
   ++request
   remove('Player')
   remove('Stream')
   video=v;track=hls=cues=null
   delay.disabled=true
   if(active())choose(active())
   add(subs)
  },
  streams(engine){
   const old=active()
   if(engine===hls&&rows.filter(r=>r.embedded).length===engine.subtitleTracks.length)return
   remove('Player')
   hls=engine
   add(engine.subtitleTracks.map((t,index)=>({label:t.name,lang:t.lang,embedded:true,index})),'Player')
   if(!active()||old&&!old.embedded){hls.subtitleDisplay=false;hls.subtitleTrack=-1}
  }
 }
}
function mediaPlayer(c,i,onExhausted,retryPlayer,aniweeb=false){
 const ep=((_t93)=>_t93==null?void 0:_t93[i])(c.eps),key=progressKey(c,i)
 const stage=$('#surface')
 $('#controls').innerHTML=`
 <div class="media-options">
 <label>Source<select id="source" disabled><option>Searching…</option></select></label>
 <label>Quality<select id="resolution" disabled><option>Waiting for video</option></select></label>
 <label>Subtitles<select id="captions"><option value="">Off</option></select></label>
 ${c.group==='anime'&&!aniweeb?'<label>Anime preference<select id="language"><option value="sub">Sub</option><option value="dub">Dub</option></select></label>':''}
 <label hidden>Audio<select id="sound"></select></label>
 </div>
 <details class="subtitle-settings"><summary>Subtitle timing</summary>
 <div class="caption-tools">
 <label>Sync (seconds) <input id="shift" type="number" value="0" step="0.5" min="-300" max="300" disabled></label></div>
 </details><p class="player-tip" id="caption-tip" role="status"></p>
 <p class="player-tip" id="tip" role="status"></p>
`
 const source=$('#source'),quality=$('#resolution'),audio=$('#sound')
 const tip=$('#tip')
 const ctl=new AbortController(),signal=ctl.signal
 const subs=captionMenu(signal,c,ep)
 const videos=[],failed=new Set()
 const language=aniweeb?$('#anime-track'):$('#language')
 if(language){
  language.value=read('language','sub')==='dub'?'dub':'sub'
  if(aniweeb&&((_t94)=>_t94==null?void 0:_t94[language.value])(ep)===false){
   const other=language.value==='sub'?'dub':'sub'
   if(ep[other]===true)language.value=other
  }
  language.addEventListener('change',()=>{write('language',language.value);retryPlayer()},{signal})
 }
 let pending=0,errors=0,searched=false
 let video,engine,timer,last=0,index=-1,ready=false
 const backdrop=c.online&&httpsImage(c.image)?'<img src="'+art(c)+'" alt="" referrerpolicy="no-referrer">':''
 function waiting(text,skip=false){
  stage.innerHTML='<div class="start-screen">'+backdrop+'<strong role="status">'+esc(text)+'</strong><span class="loading-line"></span>'+(skip?'<button class="btn" id="skip-source">Skip source</button>':'')+'</div>'
 }
 let resume=((_t95)=>_t95==null?void 0:_t95.t)(pos(c,i))||0,playing=true
 const current=()=>videos[index]
 function screen(){
  if(c.group==='series')$('#player-state').textContent='Direct could not play this episode. Choose another player below the video.'
  const heading=failed.size?'Video unavailable':errors?'Source unavailable':'No direct video found'
  const message=failed.size?'The available videos could not play in this browser.':errors?'The search could not reach every source.':'No playable links were returned for this title.'
  const link=c.online?'<a class="btn" href="'+officialSearch(c)+'" target="_blank" rel="noopener noreferrer">Philippines availability ↗</a>':''
  const retry=c.online?'<button class="btn gold" id="retry-stream">Search again</button>':''
  stage.innerHTML='<div class="start-screen">'+backdrop+'<strong>'+heading+'</strong><p role="status">'+message+'</p><div class="buttons">'+retry+link+'</div></div>'
  if($('#retry-stream'))$('#retry-stream').onclick=retryPlayer
 }
 function save(force=false){
  if(!ready||signal.aborted)return
  const t=video.currentTime,d=video.duration
  if(!Number.isFinite(d)||!d)return
  resume=t
  if(video.ended)delete progress[key]
  else if(t>=1&&(force||Date.now()-last>4000)){
   progress[key]={i,t,d,at:Date.now()}
   if(!last&&c.online&&!seedIDs.has(c.id))savedOnline()
   last=Date.now()
  }else return
  write('progress',progress)
 }
 function stop(){
  clearTimeout(timer)
  save(true)
  ready=false
  const old=video
  video=null
  ;((_t96)=>_t96==null?void 0:_t96.destroy())(engine)
  engine=null
  if(old){old.pause();old.removeAttribute('src');old.load();old.remove()}
 }
 function choices(el,options,value){
  el.replaceChildren(...options.map(([value,label])=>new Option(label,value)))
  el.value=String(value)
  el.disabled=options.length<2
 }
 function menus(){
  if(!videos.length)return
  choices(source,videos.map((v,n)=>[n,v.name+' '+(n+1)+(v.height?' · '+v.height+'p':'')+(failed.has(n)?' · failed':'')]),index)
  if(!current())return
  if(((_t97)=>_t97==null?void 0:_t97.levels.length)(engine)){
   const levels=engine.levels.map((l,n)=>[n,l.height?l.height+'p':Math.round(l.bitrate/1000)+' kbps']).reverse()
   choices(quality,[[-1,'Auto'],...levels],engine.manualLevel!=null?engine.manualLevel:-1)
   return
  }
  const variants=new Map()
  for(const [n,v] of videos.entries()){
   if(!v.hls&&v.height&&!failed.has(n)&&!variants.has(v.height))variants.set(v.height,n)
  }
  if(current().height)variants.set(current().height,index)
  const options=[...variants].sort((a,b)=>b[0]-a[0]).map(([height,n])=>[n,height+'p'])
  if(!current().height||current().hls)options.unshift([index,current().hls?'Auto':'Original'])
  choices(quality,options,index)
 }
 function advance(){
  if(signal.aborted||video)return
  const viable=(v,n)=>!failed.has(n)&&(!v.online||failed.size<8)
  const alternate=videos.findIndex((v,n)=>viable(v,n)&&v.name!==((_t98)=>_t98==null?void 0:_t98.name)(current()))
  const next=alternate>=0?alternate:videos.findIndex(viable)
  if(next>=0){mount(next);return}
  if((aniweeb||c.online)&&!searched){
   searched=true
   const tasks=aniweeb?[aniweebVideos(c,ep,language.value,signal)]:findStreams(c,ep,(language==null?void 0:language.value),signal)
   pending=tasks.length
   for(const task of tasks)task.then(add).catch(()=>errors++).finally(()=>{pending--;advance()})
  }
  if(pending){
   waiting(aniweeb?'Checking Luna servers...':'Finding a video...')
   return
  }
  if(onExhausted){onExhausted();return}
  screen()
  if(!videos.length)choices(source,[[0,'No video selected']],0)
  choices(quality,[[0,'Unavailable']],0)
  tip.textContent=''
 }
 function add(list){
  if(signal.aborted)return
  for(const v of list.slice(0,20))if(!videos.some(o=>o.src===v.src)&&videos.length<60)videos.push(v)
  menus()
 }
 async function mount(n){
  if(signal.aborted||!videos[n])return
  if(ready)playing=!video.paused
  stop()
  index=n;failed.delete(n)
  const item=current()
  const v=video=document.createElement('video')
  v.controls=true;v.playsInline=true;v.preload='auto'
  v.setAttribute('aria-label',c.title)
  if(item.online){
   v.hidden=true
   waiting('Checking source '+(n+1)+'…',true)
   stage.append(v)
  }else stage.replaceChildren(v)
  audio.parentNode.hidden=true
  tip.textContent=''
  menus()
  subs.attach(v,item.subs)
  const live=()=>video===v&&!signal.aborted
  function fail(){
   if(!live())return
   failed.add(n)
   stop()
   menus()
   advance()
  }
  timer=setTimeout(fail,item.online?14000:20000)
  if(item.online)$('#skip-source').onclick=fail
  v.onerror=()=>{
   if(!live())return
   if(item.unknown&&!ready&&((_t99)=>_t99==null?void 0:_t99.code)(v.error)===4){
    item.unknown=false
    item.hls=true
    mount(n)
    return
   }
   fail()
  }
  v.onloadedmetadata=()=>{
   if(!live())return
   clearTimeout(timer)
   timer=setTimeout(fail,16000)
   if(resume>0&&resume<v.duration-0.5)v.currentTime=resume
   if(!item.hls&&v.videoHeight)item.height=v.videoHeight
   menus()
  }
  v.oncanplay=()=>{
   if(!live()||ready)return
   clearTimeout(timer)
   if(item.online){
    if(!v.videoWidth||!Number.isFinite(v.duration)||v.duration<(c.group==='anime'?60:300))return fail()
    ;((_t100)=>_t100==null?void 0:_t100.remove())(stage.querySelector('.start-screen'))
    v.hidden=false
   }
   ready=true
   if(c.group==='series')$('#player-state').textContent=''
   tip.textContent=''
   save()
   if(playing)v.play().catch(()=>{if(live())tip.textContent='Press play to start the video.'})
  }
  v.onwaiting=()=>{
   if(!live()||!ready||!item.online||v.paused)return
   clearTimeout(timer)
   timer=setTimeout(()=>{if(live()&&!v.paused&&v.readyState<3)fail()},18000)
  }
  v.onplaying=()=>{
   if(!live())return
   clearTimeout(timer)
   remember(c,i,'Played')
  }
  v.onpause=()=>{if(live())save(true)}
  v.onplay=()=>{
   if(!live())return
   if(tip.textContent==='Press play to start the video.')tip.textContent=''
  }
  v.ontimeupdate=()=>{if(live())save()}
  v.onended=()=>{
   if(!live())return
   save(true)
   remember(c,i,'Finished')
   if(i+1<((_t101)=>_t101==null?void 0:_t101.length)(c.eps)&&((_t102)=>_t102==null?void 0:_t102.checked)($('#auto')))play(c,i+1)
  }
  try{
   if(item.hls){
    const Hls=await loadHls().catch(()=>null)
    if(!live())return
    if(((_t103)=>_t103==null?void 0:_t103.isSupported())(Hls)){
     const h=engine=new Hls({maxBufferLength:24,backBufferLength:30,enableWorker:false,interstitialsController:null,enableInterstitialPlayback:false})
     const tracks=()=>{
      if(!live())return
      subs.streams(h)
      audio.parentNode.hidden=h.audioTracks.length<2
      choices(audio,h.audioTracks.map((t,i)=>[i,t.name||t.lang||'Track '+(i+1)]),Math.max(0,h.audioTrack))
     }
     h.on(Hls.Events.MANIFEST_PARSED,()=>{if(live()){menus();tracks()}})
     h.on(Hls.Events.SUBTITLE_TRACKS_UPDATED,tracks)
     h.on(Hls.Events.AUDIO_TRACK_SWITCHED,()=>{if(live())audio.value=String(h.audioTrack)})
     h.on(Hls.Events.AUDIO_TRACKS_UPDATED,tracks)
     h.on(Hls.Events.ERROR,(_,data)=>{if(data.fatal)fail()})
     h.attachMedia(v)
     h.loadSource(item.src)
     return
    }
    if((item.online&&!aniweeb)||!v.canPlayType('application/vnd.apple.mpegurl'))return fail()
   }
   v.src=item.src
   v.load()
  }catch{fail()}
 }
 source.onchange=()=>mount(Number(source.value))
 quality.onchange=()=>{
  if(engine)engine.currentLevel=Number(quality.value)
  else mount(Number(quality.value))
 }
 audio.onchange=()=>{if(engine)engine.audioTrack=Number(audio.value)}
 control=action=>{
  if(!video||!ready)return
  if(action==='mute'){video.muted=!video.muted;return}
  if(action==='toggle'){if(video.paused)video.play().catch(()=>{});else video.pause()}
  else video.currentTime=Math.min(video.duration,Math.max(0,video.currentTime+(action==='back'?-10:10)))
 }
 flush=()=>{stop();ctl.abort()}
 if(!aniweeb)add(directSources(c,ep).map(src=>({src,name:src.startsWith(archive)?'Internet Archive':'Blender',online:true})))
 advance()
}
document.addEventListener('keydown',e=>{
 if(!e.target.matches||exitDialog.open||e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey||e.target.isContentEditable||e.target.matches('input,select,textarea'))return
 if((e.key.toLowerCase()==='f'&&$('#stage'))||(e.key==='Escape'&&$('#stage.window-full'))){
  e.preventDefault()
  if(!e.repeat)toggleFullscreen()
  return
 }
 if(!control||e.target.matches('video'))return
 if(e.key===' '&&e.target.closest('button,summary'))return
 if(e.key==='m'&&$('#surface video')){
  e.preventDefault()
  control('mute')
  return
 }
 const action={ArrowLeft:'back',ArrowRight:'forward',' ':'toggle',k:'toggle',j:'back',l:'forward'}[e.key]
 if(action){e.preventDefault();control(action)}
})
$('#search').onclick=()=>{
 if(watchRoute)askToExit('#search')
 else if(page==='search')$('#query').focus()
 else location.hash='search'
}
document.addEventListener('keydown',e=>{
 if(e.key==='/'&&!panel.open&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!((_t104)=>_t104.matches==null?void 0:_t104.matches('input,textarea,select'))(e.target)){
  closePickers()
  e.preventDefault()
  if($('#query'))$('#query').focus()
  else $('#search').click()
 }
})
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b)return
 const d=b.dataset
 if('fullscreen'in d){toggleFullscreen();return}
 if('clearHistory'in d){
  if(!confirm('Clear watch history in this browser? Saved titles and Continue watching will stay.'))return
  if(!write('history',[])){notify('Unable to clear history. Check site storage.');return}
  visits=[]
  savedOnline()
  render()
  return
 }
 if('back'in d){askToExit('back');return}
 const quick=e.target.closest('[data-quick]')
 if(quick){const c=find(quick.dataset.quick);play(c,((_t105)=>_t105==null?void 0:_t105.i)(latest(c))||0);return}
 if('retry'in d){
  b.disabled=true;b.textContent='Updating…';loadFeed(d.retry)
  if(location.hash.split('/')[1]==='recent-popular'){
   loadPopular(d.retry)
   if(d.retry==='anime')loadRecentAnime()
  }
 }
 if('close'in d)panel.close()
 if('open'in d){prepare(find(d.open),()=>detail(find(d.open)))}
 if('play'in d)play(find(d.play),Number(d.index||0))
 if('save'in d){
  if(saved.has(d.save))saved.delete(d.save)
  else saved.add(d.save)
  write('list',[...saved]);savedOnline()
  hub.savedChange(find(d.save))
  const restoreFocus=b===document.activeElement
  const parent=b.parentElement
  b.outerHTML=saveButton(find(d.save))
  if(restoreFocus)parent.querySelector('[data-save]').focus({preventScroll:true})
  if(!panel.open)notify(saved.has(d.save)?'Added to My List':'Removed from My List')
 }
 if('slide'in d||'step'in d){
  const restoreFocus=b===document.activeElement
  if('step'in d){
   for(let n=0;n<featured.length;n++){
    slide=(slide+Number(d.step)+featured.length)%featured.length
    if(!hub.hidden(catalog[featured[slide]]))break
   }
  }else slide=Number(d.slide)
  $('.hero').outerHTML=hero()
  $('.hero').classList.add('changed')
  if(restoreFocus){
   const action='step'in d?'step':'slide'
   $(`[data-${action}="${d[action]}"]`).focus({preventScroll:true})
  }
 }
 if('scroll'in d){
  const s=b.closest('section').querySelector('.strip')
  const step=s.children[1].offsetLeft-s.children[0].offsetLeft
  s.scrollBy({left:Number(d.scroll)*step* Math.max(1,Math.floor((s.clientWidth+20)/step)),behavior:reducedMotion.matches?'instant':'smooth'})
 }
})
panel.onclick=e=>{
 if(e.target!==panel)return
 const r=panel.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close()
}
panel.onclose=()=>{
 if(panel.open)return
 panel.replaceChildren()
 if(page==='discover'){discovery.render();return}
 if(page==='watch'||page==='welcome'||hub.pages[page]||location.hash.startsWith('#watch/'))return
 const offsets=new Map(Array.from(document.querySelectorAll('section'),s=>[s.querySelector('h2').textContent,s.querySelector('.strip').scrollLeft]))
 const y=window.scrollY
 render()
 document.querySelectorAll('.strip').forEach((s,i)=>s.scrollLeft=offsets.get(s.parentElement.querySelector('h2').textContent)||0)
 window.scrollTo(0,y)
}
window.addEventListener('pagehide',e=>{if(!e.persisted)((_t106)=>_t106==null?void 0:_t106())(flush)})
window.onhashchange=()=>{
 if(!watchRoute){go();return}
 if(location.hash===watchRoute.hash){
  if(exitDialog.open)exitDialog.close()
  return
 }
 askToExit(null)
}
window.onresize=syncArrows

go()
updateScroll()
hub.boot().catch(()=>{})
if(window.ResizeObserver)new ResizeObserver(updateScroll).observe(main)
shelves.forEach(loadFeed)
shelves.forEach(loadPopular)
loadRecentAnime()
animeCovers().catch(()=>{})
robotMetadata().catch(()=>{})

let gesture
main.addEventListener('touchstart',e=>{
 const p=e.touches[0]
 gesture=e.target.closest('.hero')&&e.touches.length===1?[p.clientX,p.clientY]:null
},{passive:true})
main.addEventListener('touchend',e=>{
 if(!gesture)return
 const p=e.changedTouches[0],dx=p.clientX-gesture[0],dy=p.clientY-gesture[1]
 gesture=null
 if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*2)((_t107)=>_t107==null?void 0:_t107.click())(document.querySelector('[data-step="'+(dx<0?1:-1)+'"]'))
},{passive:true})
