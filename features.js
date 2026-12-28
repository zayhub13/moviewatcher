'use strict'
window.jayiLibrary=(()=>{
 const pages={profile:'Your profile',stats:'Viewing statistics',admin:'Administration',discover:'Discover'}
 const labels={watching:'Watching',planned:'Plan to watch',completed:'Completed',paused:'On hold',dropped:'Dropped'}
 const modes={anime:'Luna',hosted:'Nova',direct:'Direct',stellar:'Stellar'}
 const personals=new Set(['list','progress','history','picks-v3','auto','language','shelf','finished','minutes','players','spoilers','markers'])
 const get=(k,d)=>{try{return JSON.parse(localStorage.getItem('jayi-'+k))??d}catch{return d}}
 function put(k,v){try{localStorage.setItem('jayi-'+k,JSON.stringify(v));return true}catch{return false}}
 const guest=()=>get('local-people',[{id:'',label:'Guest'}])
 let local=get('local-current','')
 let account=null,cloud=null,patch={},pending=null,job,ready=false,info={},site={},online=false
 let active=null
 const signed=()=>!!account?.name
 const scope=k=>(personals.has(k)||k==='watchTitle')&&local?'local-'+local+'-'+k:k
 function read(k,d){
  if(cloud&&k==='watchTitle')return cloud.watchTitle??d
  if(cloud&&personals.has(k))return cloud.data[k]??d
  return get(scope(k),d)
 }
 function write(k,v){
  if(cloud&&k==='watchTitle'){cloud.watchTitle=v;return true}
  if(!cloud||!personals.has(k))return put(scope(k),v)
  cloud.data[k]=patch[k]=v
  clearTimeout(job)
  job=setTimeout(()=>sync().catch(warn),700)
  return true
 }
 async function rpc(action,params={},keepalive=false){
  const response=await fetch('/api/hub',{method:'POST',headers:{'Content-Type':'application/json','X-Jayi':'hub'},
   body:JSON.stringify({action,...params}),signal:AbortSignal.timeout(16000),keepalive,credentials:'same-origin'})
  const value=await response.json().catch(()=>({}))
  if(!response.ok||value.error||value.streams)throw Object.assign(Error(value.error||'The community server is unavailable.'),{status:response.status})
  return value
 }
 function warn(e){
  const text=e.status?e.message:'Could not reach the community server.'
  const note=document.querySelector('dialog[open] .hub-note')||$('#hub-feedback')
  if(note){note.textContent=text;note.scrollIntoView({block:'nearest'})}
  else notify(text)
 }
 const metric=(kind,data={})=>{if(online)rpc('event',{kind,...data}).catch(()=>{})}
 function safeItem(v){
  if(!v||!/^(tt\d+|(?:mal|ani)-\d+)$/.test(v.id)||!shelves.includes(v.group)||typeof v.title!=='string')return null
  const item=movie(v.id,numberId(v.tmdb),v.title,String(v.genre||''),String(v.desc||''))
  Object.assign(item,{year:numberId(v.year)||'',group:v.group,poster:httpsImage(v.poster),image:httpsImage(v.image)||'',time:v.group==='movies'?'Movie':'Series'})
  if(v.group==='anime')Object.assign(item,{mal:numberId(v.mal),anilist:numberId(v.anilist),imdb:/^tt\d+$/.test(v.imdb)?v.imdb:''})
  if(Array.isArray(v.eps))item.eps=v.eps.slice(0,3000).map((e,i)=>({season:numberId(e?.season)||1,n:numberId(e?.n)||i+1,num:numberId(e?.num)||i+1,title:String(e?.title||'Episode '+(i+1))}))
  return item
 }
 function hydrate(){
  if(page!=='watch')playerChoice=null
  saved.clear()
  for(const id of read('list',[]))saved.add(id)
  for(const k in progress)delete progress[k]
  Object.assign(progress,read('progress',{}))
  visits=read('history',[])
  merge(read('picks-v3',[]).map(safeItem).filter(Boolean))
  updateIdentity()
 }
 async function sync(){
  if(!cloud)return
  if(pending){await pending;return sync()}
  if(!Object.keys(patch).length)return
  const values=structuredClone(patch),profile=cloud
  patch={}
  pending=(async()=>{
   try{
    const reply=await rpc('sync',{id:profile.id,rev:profile.rev,patch:values})
    profile.rev=reply.rev
   }catch(e){
    patch={...values,...patch}
    if(e.status!==409)throw e
    const latest=await rpc('profile',{id:profile.id})
    // Reconcile concurrent edits with the last successfully synced values.
    for(const [key,mine] of Object.entries(patch)){
     const theirs=latest.data[key]
     const base=profile.base[key]
     if(key==='list'&&Array.isArray(theirs)){
      const previous=new Set(base||[])
      patch[key]=[...new Set([...theirs.filter(id=>!previous.has(id)||mine.includes(id)),...mine.filter(id=>!previous.has(id))])]
     }else if(['history','picks-v3'].includes(key)&&theirs&&mine.length){
      const field=key==='history'?'key':'id'
      patch[key]=[...new Map([...theirs,...mine].map(v=>[v[field],v])).values()]
      if(key==='history')patch[key]=patch[key].sort((a,b)=>b.at-a.at).slice(0,100)
     }else if(mine&&typeof mine==='object'&&!Array.isArray(mine)){
      const combined={...theirs}
      for(const k of new Set([...Object.keys(mine),...Object.keys(base||{})])){
       if(JSON.stringify(base?.[k])===JSON.stringify(mine[k]))continue
       if(k in mine)combined[k]=mine[k]
       else delete combined[k]
      }
      patch[key]=combined
     }
    }
    Object.assign(profile,{rev:latest.rev,base:structuredClone(latest.data),data:{...latest.data,...patch}})
    hydrate()
    return
   }
   Object.assign(profile.base,structuredClone(values))
  })().finally(()=>{pending=null})
  await pending
  if(Object.keys(patch).length)await sync()
 }
 async function selectProfile(id,force=false){
  if(!account?.profiles?.some(person=>person.id===id))return
  await sync()
  const old=cloud
  const result=await rpc('profile',{id,rev:old?.id===id?old.rev:-1})
  if(!result.data||old!==cloud||pending||Object.keys(patch).length)return
  cloud={...result,id,base:structuredClone(result.data)}
  put('active-'+account.name,id)
  hydrate()
  if(force&&page!=='watch'&&page!=='welcome'&&!panel.open)render()
 }
 function updateIdentity(){
  const button=$('.identity')
  const who=signed()?account.profiles.find(x=>x.id===cloud?.id):guest().find(x=>x.id===local)
  if(who)button.title=who.label+' · Profile and settings'
 }
 async function init(){
  const data=await rpc('init')
  online=true
  info=data
  site=data.site||{}
  account=data
  if(data.name){
   const previous=get('active-'+data.name,'')
   await selectProfile(data.profiles.find(p=>p.id===previous)?.id||data.profiles[0].id)
  }
  updateIdentity()
 }
 const gate=()=>site.maintenance&&!account?.admin&&!['admin','profile'].includes(page)
 const hidden=c=>!!c&&!!site.hidden?.includes(c.id)
 const locked=()=>'<div class="content page hub-page"><h1>Jayi is taking a break</h1><p>'+esc(site.announcement||'Maintenance is in progress. Please check back soon.')+'</p><a class="btn" href="#profile">Account</a></div>'
 function notice(){
  const old=$('.site-announcement')
  if(old)old.remove()
  if(site.announcement&&!gate()&&page!=='welcome'){
   const bar=document.createElement('div')
   bar.className='site-announcement'
   bar.textContent=site.announcement
   main.before(bar)
  }
 }
 function refresh(){
  if(panel.open)return
  if(gate()){
   if(page==='watch'&&active)return
   if(page==='watch')leaveWatch()
   main.innerHTML=locked();return
  }
  if(page==='watch')return
  if(page==='home'){
   if(site.hidden?.length||signed())render()
   else renderHomeRows()
  }
  else if(page==='welcome'&&site.hidden?.length)showWelcome()
  else if(page!=='welcome'&&!$('#query')?.value&&!document.activeElement?.matches('input,textarea,select'))render()
  notice()
 }
 async function boot(){
  try{
   await init()
   metric('visit')
  }catch{online=false}
  ready=true
  refresh()
  document.addEventListener('visibilitychange',()=>{
   if(document.hidden){sync().catch(warn);return}
   if(cloud&&page!=='watch'&&!panel.open)selectProfile(cloud.id,true).catch(warn)
   if(online)rpc('init').then(r=>{site=r.site||{};info.trending=r.trending;notice();if(gate()&&page!=='watch')refresh()}).catch(()=>{})
  })
  window.addEventListener('pagehide',()=>{
   if(cloud&&!pending&&Object.keys(patch).length){
    const payload={id:cloud.id,rev:cloud.rev,patch}
    if(JSON.stringify(payload).length<48000)rpc('sync',payload,true).catch(()=>{})
   }
  })
 }
 const status=c=>read('shelf',{})[c.id]||(saved.has(c.id)?'planned':'')
 const finished=(c,i=0)=>!!read('finished',{})[progressKey(c,i)]||visits.some(v=>v.key===progressKey(c,i)&&v.status==='Finished')
 function changeStatus(c,value){
  const map=read('shelf',{})
  if(value){map[c.id]=value;saved.add(c.id)}
  else{delete map[c.id];saved.delete(c.id)}
  write('shelf',map)
  write('list',[...saved])
  savedOnline()
 }
 function savedChange(c){
  const map=read('shelf',{})
  if(!saved.has(c.id))delete map[c.id]
  write('shelf',map)
  if(panel.open){
   const field=panel.querySelector('[data-shelf]')
   if(field)field.value=status(c)
  }
 }
 function complete(c,i,done=true){
  const seen=read('finished',{}),key=progressKey(c,i)
  if(done){
   seen[key]=Date.now()
   delete progress[key]
   write('progress',progress)
  }else{
   delete seen[key]
   visits=visits.map(v=>v.key===key?{...v,status:'Played'}:v)
   write('history',visits)
  }
  write('finished',seen)
  if(saved.has(c.id)){
   const all=!c.eps?done:c.eps.every((_,n)=>seen[progressKey(c,n)])
   changeStatus(c,all?'completed':'watching')
  }
 }
 function remembered(c,i,event){
  if(event==='Finished')complete(c,i)
  if(event==='Played'){
   if(status(c)==='planned')changeStatus(c,'watching')
   if(active&&!active.counted){
    active.counted=true
    metric('play',{id:c.id,label:c.title.slice(0,250)})
   }
  }
 }
 const spoiler=c=>read('spoilers',false)&&!!c.eps&&status(c)!=='completed'
 function episodeName(c,ep,i){
  if(!read('spoilers',false)||finished(c,i))return esc(ep.title)
  return (c.group==='series'?'S'+Number(ep.season||1)+' · ':'')+'Episode '+Number(ep.n||i+1)
 }
 function rows(){
  const suggestions=window.discovery?.recommendations(12)||[]
  const pins=(site.featured||[]).map(find).filter(Boolean)
  const trends=(info.trending||[]).map(v=>find(v.item)).filter(Boolean)
  return row('Featured on Jayi',pins)+row('For you',suggestions)+row('Trending on Jayi',trends)
 }
 const libraryPages=[
  ['list','Saved','list'],['list/history','Watch history','history'],['stats','Statistics','chart']
 ]
 function links(){
  const current=location.hash==='#list/history'?'list/history':page
  return '<div class="library-nav" role="navigation" aria-label="My library">'+libraryPages.map(([href,title,symbol])=>
   `<a href="#${href}" ${current===href?'aria-current="page"':''}>${icon(symbol)}<span>${title}</span></a>`).join('')+'</div>'
 }
 function filters(count){
  const current=location.hash.split('/')[1]||'all'
  return `<div class="library-filter"><strong>${count} ${count===1?'title':'titles'}</strong>
   <select id="list-filter" aria-label="Filter saved titles">${Object.entries({all:'All saved',...labels}).map(([k,v])=>option(k,v,current)).join('')}</select></div>`
 }
 const filterList=c=>!hidden(c)&&(location.hash==='#list'||status(c)===location.hash.split('/')[1])
 const action=(key,text,id='',extra='')=>`<button type="button" class="chip" data-hub="${key}" data-item="${esc(id)}" ${extra}>${esc(text)}</button>`
 const link=(path,label)=>`<a href="#${path}" class="chip">${label}</a>`
 const field=(label,input)=>`<label>${esc(label)}${input}</label>`
 const input=(name,placeholder='',type='text',max=100)=>`<input name="${name}" type="${type}" maxlength="${max}" placeholder="${esc(placeholder)}" required>`
 const submit=label=>`<button class="btn gold" type="submit">${esc(label)}</button>`
 const option=(key,value,sel)=>`<option value="${esc(key)}" ${key===sel?'selected':''}>${esc(value)}</option>`
 const form=(name,inner,id='')=>`<form class="hub-form" data-hform="${name}" data-item="${esc(id)}">${inner}</form>`
 const date=at=>new Date(at).toLocaleDateString()
 function box(title,content){
  modal(`<div class="box hub-box"><div class="split"><h2>${esc(title)}</h2>${closeBtn}</div>${content}<p role="status" class="hub-note"></p></div>`)
 }
 const isMovie=c=>c.group==='movies'||c.group==='anime'&&c.format==='MOVIE'
 function tools(c){
  const movie=isMovie(c)
  return `<div class="hub-detail" data-title="${c.id}"><div class="hub-tools">
   <select aria-label="Watchlist status" data-shelf="${c.id}">${Object.entries({'':'Watchlist status',...labels}).map(([k,v])=>option(k,v,status(c))).join('')}</select>
   ${action('reviews','Ratings & reviews',c.id)}
   ${movie?action('comments','Comments',c.id,'aria-expanded="false" aria-controls="detail-comments"'):''}
   </div>${movie?'<div id="detail-comments" hidden></div>':''}${c.group==='anime'&&window.discovery?discovery.order(c):''}</div>`
 }
 function changeSeason(c){
  const el=panel.querySelector('.hub-detail')
  if(el&&el.dataset.title!==c.id)el.outerHTML=tools(c)
 }
 const avatar=name=>`<span aria-hidden="true" class="profile-initial">${esc(Array.from(name.trim())[0]?.toUpperCase()||'?')}</span>`
 const profiles=()=>signed()?account.profiles:guest()
 const viewer=()=>profiles().find(p=>p.id===(cloud?.id||local))||profiles()[0]
 const credentials=()=>field('Username','<input name="name" autocomplete="username" placeholder="Jayi username" required maxlength="28">')+
  field('Password','<input name="password" type="password" autocomplete="current-password" placeholder="At least 12 characters" required maxlength="128">')
 function manageProfiles(){
  const current=viewer()
  const rows=profiles().map(p=>`<button class="profile-entry" data-hub="person" data-item="${esc(p.id)}" aria-pressed="${p.id===current.id}">
   ${avatar(p.label)}<span>${esc(p.label)}</span>${p.id===current.id?icon('check'):''}</button>`).join('')
  const add=signed()&&profiles().length>=8?'<p>This account has all eight profiles.</p>':
   form('person',field('New profile',input('label','Profile name','text',24))+submit('Add profile'))
  box('Manage profiles',`<p>Choose who’s watching. Each profile has its own list, history and preferences.</p><div class="profile-choices">${rows}</div>${add}`)
 }
 function accountPanel(){
  if(signed())return `<h2>Account</h2><p>Signed in as <b>${esc(account.name)}</b>. Your library syncs across devices.</p>
   <div class="account-controls"><button class="btn" data-hub="sync">${icon('sync')}Sync now</button>
   <button data-hub="logout">${icon('logout')}Sign out</button></div>`
  if(!online)return '<h2>Guest mode</h2><p>Your library is saved in this browser. Reconnect to the Jayi server to sign in and sync across devices.</p>'+action('reload','Try again')
  return `<h2>Sign in to Jayi</h2><p>Sync your library across devices. Guest history stays separate.</p>
   ${form('login',credentials()+submit('Sign in')+'<button type="button" data-hub="auth-mode">Create account</button>')}`
 }
 function profile(){
  const who=viewer()
  const shortcuts=[['list','Saved',saved.size],['list/history','Watch history',visits.length]]
  const tools=[['stats','chart','Viewing statistics'],['discover','compass','Discover'],
   ['request','send','Request a title']]
  const menu=`<div class="hub-card profile-tools">${tools.map(([href,symbol,title])=>{
   const line=icon(symbol)+title+icon('right')
   return href==='request'?`<button data-hub="${href}">${line}</button>`:`<a href="#${href}">${line}</a>`
  }).join('')}</div>`
  const preference=`<label class="hub-card preference"><span><b>Hide episode spoilers</b><small>Hide titles of unwatched episodes and the show’s description.</small></span>
   <input id="spoil" type="checkbox" role="switch" ${read('spoilers',false)?'checked':''}></label>`
  return `<div class="profile-layout">
   <div class="profile-primary">
    <div class="hub-card profile-summary">
     <div class="profile-banner">
      <div class="profile-person">${avatar(who.label)}<div><h2>${esc(who.label)}</h2><span>${signed()?'Active profile':'On this device'}</span></div></div>
      <button data-hub="profiles">${icon('people')}Manage profiles</button>
     </div>
     <div class="profile-shortcuts">${shortcuts.map(([href,text,n])=>`<a href="#${href}" aria-label="${text}"><strong>${n}</strong>${text}</a>`).join('')}</div>
    </div>
    ${signed()?preference:menu}
   </div>
   <div class="profile-options">
    <div class="hub-card account-panel">${accountPanel()}</div>
    ${signed()?menu:preference}
   </div>
  </div><p class="profile-privacy">Reviews and comments show your username. Jayi counts visits, plays and player errors in aggregate.</p>`
 }
 function stats(){
  const seen=read('finished',{}),times=read('minutes',{})
  const seconds=Object.values(times).reduce((sum,v)=>sum+v,0)
  const groups={}
  for(const [id,t] of Object.entries(times)){
   const c=find(id)
   if(!c)continue
   for(const genre of c.genre.split(', '))groups[genre]=(groups[genre]||0)+t
  }
  const ranked=Object.entries(groups).sort((a,b)=>b[1]-a[1]).slice(0,6)
  const chart=ranked.map(([label,t])=>`<div class="genre-stat">${esc(label)}<progress aria-label="${esc(label)}" value="${t}" max="${ranked[0][1]}"></progress></div>`).join('')
  const shelf=read('shelf',{})
  const watching=[...saved].filter(id=>shelf[id]==='watching').length
  return links()+numbers([['Hours played',(seconds/3600).toFixed(1)],['Finished titles & episodes',Object.keys(seen).length],['Saved titles',saved.size],['Watching',watching]])+
   '<div class="hub-card"><h2>Favorite genres</h2>'+(chart?chart+'<p>Viewing time is estimated from player activity.</p>':
    emptyPanel('chart','No viewing data yet','Watch a title to start tracking your favorite genres.'))+'</div>'
 }
 const numbers=items=>'<div class="hub-metrics">'+items.map(([k,v])=>`<div><strong>${esc(v)}</strong><span>${esc(k)}</span></div>`).join('')+'</div>'
 function commentComposer(data){
  if(!data.viewer)return `<div class="comment-guest"><span>Want to join the discussion?</span><a class="btn gold" href="#profile">Sign in to comment</a></div>`
  if(data.posted)return `<p class="comment-posted">${icon('check')}${data.removed?'Comment removed. The one-comment limit still applies.':'You’ve commented on this movie.'}</p>`
  return `<form class="hub-form comment-form">
   <label>Comment as <b>${esc(data.viewer)}</b>
    <textarea name="body" rows="3" required maxlength="500" placeholder="What did you think of the movie?" aria-describedby="comment-help"></textarea>
   </label>
   <div class="comment-actions"><span id="comment-help">One comment per movie. No links.</span>
    <span class="comment-length">0 / 500</span><button class="btn gold" type="submit" disabled>Post comment</button>
   </div></form>`
 }
 function commentRows(data){
  return data.comments.map(row=>`<article class="comment-row">
   ${avatar(row.author)}<div><div class="comment-meta"><b>${esc(row.author)}</b><span>${date(row.created)}</span>
   ${row.author===data.viewer||data.admin?`<button type="button" data-remove-comment="${row.id}">Remove</button>`:''}</div>
   <p>${esc(row.body)}</p></div></article>`).join('')
 }
 function mountComments(root,id){
  root.classList.add('movie-comments')
  root.setAttribute('role','region')
  root.setAttribute('aria-label','Movie comments')
  root.innerHTML=`<h3>${icon('review')}Comments</h3><div class="comment-compose"></div>
   <p class="comment-feedback" role="status"></p><div class="comment-list"></div>
   <button class="chip comment-more" type="button" hidden>Show more comments</button>`
  const composer=root.querySelector('.comment-compose'),list=root.querySelector('.comment-list')
  const feedback=root.querySelector('.comment-feedback'),more=root.querySelector('.comment-more')
  let busy=false,before
  // The thread is independent of the player and of any title opened afterwards.
  async function refresh(append=false){
   feedback.textContent=append?'Loading more comments…':'Loading comments…'
   more.hidden=true
   try{
    const data=await rpc('readComments',{id,before:append?before:undefined})
    if(!root.isConnected)return
    if(!append){
     composer.innerHTML=commentComposer(data)
     list.replaceChildren()
    }
    list.insertAdjacentHTML('beforeend',commentRows(data))
    if(!list.children.length)list.innerHTML='<p class="comment-empty">No comments yet.</p>'
    before=data.comments.at(-1)?.id
    more.hidden=!data.more
    feedback.textContent=''
   }catch(error){
    if(!root.isConnected)return
    if(append){
     feedback.textContent='Could not load more comments. Try again.'
     more.hidden=false
    }else{
     // Reading is public. Older servers treat unknown actions as private requests.
     const outdated=error.status===401||error.message==='Administrator access required.'||error.message==='Invalid action.'
     const local=['127.0.0.1','localhost'].includes(location.hostname)
     const message=outdated?(local?'This Jayi server needs a restart. Close the old server window and reopen '+(location.port==='4391'?'Start for Wi-Fi.cmd':'Start jayi.cmd')+'.':'The site owner needs to update the Jayi server to enable comments.'):
      error.status===503?'Comment storage is unavailable.':'Could not load comments. Check your connection.'
     feedback.innerHTML=esc(message)+' <button type="button" data-retry-comments>Try again</button>'
    }
   }
  }
  root.oninput=e=>{
   if(e.target.name!=='body')return
   composer.querySelector('.comment-length').textContent=e.target.value.length+' / 500'
   composer.querySelector('button').disabled=!e.target.value.trim()
  }
  root.onsubmit=async e=>{
   e.preventDefault()
   const field=e.target.elements.body,button=e.target.querySelector('button')
   if(busy||!field.value.trim())return
   busy=true
   button.disabled=true
   field.readOnly=true
   feedback.textContent='Posting…'
   try{
    await rpc('comment',{id,body:field.value})
    composer.replaceChildren()
    await refresh()
   }catch(error){
    if(error.status===409||error.status===401){
     composer.replaceChildren()
     await refresh()
    }else feedback.textContent=error.status?error.message:'Could not post your comment. Try again.'
   }finally{
    busy=false
    field.readOnly=false
    button.disabled=false
   }
  }
  root.onclick=async e=>{
   const button=e.target.closest('button[type=button]')
   if(!button||busy)return
   const remove=button.dataset.removeComment
   if(remove&&!confirm('Remove this comment? The author cannot post again on this movie.'))return
   busy=true
   button.disabled=true
   try{
    if(remove){
     await rpc('removeComment',{commentId:Number(remove)})
     button.closest('.comment-row').remove()
    }
    await refresh(button===more)
   }catch(error){
    feedback.textContent=error.status?error.message:'Could not remove this comment. Try again.'
   }finally{
    busy=false
    button.disabled=false
   }
  }
  refresh()
 }
 async function reviews(c){
  box(c.title,'<div id="reviews">Loading reviews…</div>')
  const target=$('#reviews')
  const result=await rpc('readReviews',{id:c.id})
  if(!target.isConnected)return
  const rows=result.reviews,own=rows.find(r=>r.author===account?.name)
  target.innerHTML=`<p>${rows.length?(rows.reduce((n,r)=>n+r.rating,0)/rows.length).toFixed(1)+' / 5 · '+rows.length+' ratings':'No ratings yet'}</p>`+
   (signed()?form('review',field('Your rating','<select name="rating">'+[5,4,3,2,1].map(n=>option(n,n+' / 5',own?.rating)).join('')+'</select>')+
   field('Public review','<textarea name="body" maxlength="650" placeholder="Optional">'+esc(own?.body||'')+'</textarea>')+submit('Publish')+(own?action('remove-review','Delete mine',c.id):''),c.id):link('profile','Sign in to review'))+
   rows.map(r=>`<details class="review"><summary>${esc(r.author)} · ${r.rating} / 5</summary><p>${esc(r.body||'Rating only')}</p></details>`).join('')
 }
 const adminPages=[
  ['overview','Overview','grid'],['catalog','Catalog','movies'],['inbox','Inbox','inbox'],
  ['reviews','Reviews','review'],['settings','Settings','settings']
 ]
 const adminDraft={}
 const emptyPanel=(symbol,title,hint)=>`<div class="hub-empty">${icon(symbol)}<strong>${title}</strong><p>${hint}</p></div>`
 function overview(d){
  const total=kind=>d.totals.filter(r=>r.kind===kind).reduce((s,r)=>s+r.hits,0)
  const value=(kind,item)=>d.totals.find(r=>r.kind===kind&&r.item===item)?.hits||0
  const leaders=d.trending.slice(0,5).map((t,i)=>`<li>
   <span>${String(i+1).padStart(2,'0')}</span><div>${esc(t.label)}<progress value="${t.hits}" max="${d.trending[0].hits}"></progress></div>
   <strong>${t.hits}</strong></li>`).join('')
  const players=Object.entries(modes).map(([key,label])=>`<tr><th scope="row">${label}</th><td>${value('success',key)}</td><td>${value('error',key)}</td></tr>`).join('')
  const open=d.queue.filter(q=>!q.closed)
  return `<div class="hub-heading"><h2>Overview</h2><span>${icon('calendar')}Last 7 days</span></div>
   ${numbers([['Page visits',total('visit')],['Title plays',total('play')],['Player errors',total('error')],['Total accounts',d.members]])}
   <div class="hub-columns">
    <div class="hub-card"><h3>Most played</h3>${leaders?'<ol class="top-titles">'+leaders+'</ol>':emptyPanel('movies','No plays yet','Your top five titles will appear here.')}
     ${d.trending.length>5?'<details class="more-plays"><summary>More titles</summary>'+d.trending.slice(5).map(t=>'<div class="hub-line"><div>'+esc(t.label)+'</div>'+t.hits+'</div>').join('')+'</details>':''}</div>
    <div class="hub-card"><h3>Player activity</h3><table class="player-stats">
    <thead><tr><th>Player</th><th>Starts</th><th>Errors</th></tr></thead><tbody>${players}</tbody></table>
    <p>Counts come from playback events. No events means availability is unknown.</p></div>
   </div>
   <a href="#admin/inbox" class="hub-card inbox-link">${icon('inbox')}<span>${open.length?open.length+' open '+(open.length===1?'item':'items'):'Inbox clear'}<small>Title requests and playback reports</small></span>${icon('right')}</a>`
 }
 function inbox(d){
  const closed=location.hash.split('/')[2]==='resolved'
  const entries=d.queue.filter(q=>!!q.closed===closed)
  return `<div class="hub-heading"><h2>Inbox</h2>
   <div class="inbox-tabs"><a href="#admin/inbox" ${closed?'':'aria-current="page"'}>Open</a>
   <a href="#admin/inbox/resolved" ${closed?'aria-current="page"':''}>Resolved</a></div></div>
   <div class="hub-card">${entries.map(q=>`<div class="hub-line"><div>
    <small>${q.kind==='report'?'Playback report':'Title request'} · ${date(q.created)}</small>
    <h3>${esc(q.title)}</h3>${q.detail?'<p>'+esc(q.detail)+'</p>':''}</div>
    ${action('resolve',closed?'Reopen':'Resolve',q.id,'data-closed="'+Number(closed)+'"')}</div>`).join('')||
    (closed?emptyPanel('history','No resolved items','Resolved items will appear here.'):emptyPanel('check','Inbox clear','No open requests or playback reports.'))}</div>`
 }
 function reviewQueue(d){
  const comments=location.hash.split('/')[2]==='comments'
  const rows=comments?d.comments||[]:d.reviews
  const tabs=`<div class="inbox-tabs"><a href="#admin/reviews" ${comments?'':'aria-current="page"'}>Reviews</a>
   <a href="#admin/reviews/comments" ${comments?'aria-current="page"':''}>Comments</a></div>`
  return `<div class="hub-heading moderation-heading"><h2>Moderation</h2>${tabs}</div>
   <div class="hub-card">${rows.map(r=>`<div class="hub-line"><div>
    <small>${esc(r.author)} · ${date(r.created)}${comments?'':' · '+r.rating+' / 5'}</small>
    <h3>${esc(find(r.title)?.title||r.title)}</h3><p>${esc(r.body||'Rating only')}</p></div>
    ${comments?action('moderate-comment','Remove',r.id):action('moderate','Remove',r.title,'data-author="'+esc(r.author)+'"')}</div>`).join('')||
    (comments?emptyPanel('review','No comments yet','New movie comments will appear here.'):
     emptyPanel('review','No reviews yet','New ratings and reviews will appear here.'))}</div>`
 }
 function settings(d){
  const draft=adminDraft.settings||d.site
  return `<div class="hub-heading"><h2>Site settings</h2></div>
   <div class="hub-card">${form('site',field('Announcement',`<textarea name="announcement" maxlength="360" placeholder="Write a message for viewers">${esc(draft.announcement||'')}</textarea>`)+
   '<p>Shown at the top of the site. Clear this field to remove the message.</p>'+
   `<label class="preference"><span><b>Maintenance mode</b><small>Show a maintenance screen to viewers. Owners can still access the site.</small></span>
   <input type="checkbox" role="switch" name="maintenance" ${draft.maintenance?'checked':''}></label>`+
   submit('Save site settings'),'settings')}</div>`
 }
 function catalogEditor(){
  return `<div class="hub-heading"><h2>Catalog</h2><span id="catalog-status" role="status"></span></div>
   <div class="hub-card catalog-edit">
    <label for="admin-search">Find a movie, series or anime</label>
    <div class="catalog-lookup">${icon('search')}<input type="search" id="admin-search" placeholder="Search by title or catalog ID" autocomplete="off"></div>
    <div id="admin-results"></div>
    ${form('site','<div id="catalog-picks"></div><div class="catalog-save">'+submit('Save catalog')+
    '<button type="button" data-edit="discard">Discard changes</button></div>','catalog')}
   </div>`
 }
 function editCatalog(settings){
  const initial={featured:settings.featured||[],hidden:settings.hidden||[]}
  let lists=adminDraft.catalog||structuredClone(initial)
  const input=$('#admin-search'),results=$('#admin-results'),selected=$('#catalog-picks')
  const edit=(kind,id,name)=>`<button class="chip" type="button" data-edit="${kind}" data-id="${esc(id)}">${name}</button>`
  const row=(id,controls)=>{
   const c=find(id)
   return `<div class="hub-line"><div><b>${esc(c?.title||id)}</b>${c?`<small>${esc([c.year,c.group,id].filter(Boolean).join(' · '))}</small>`:''}</div>${controls}</div>`
  }
  function search(){
   const text=input.value.trim().toLowerCase()
   if(!text){results.innerHTML='';return}
   const ids=catalog.filter(c=>c.title.toLowerCase().includes(text)||c.id===text).slice(0,8).map(c=>c.id)
   if(!ids.length&&/^(tt\d{4,12}|(?:ani|mal)-\d{1,10})$/.test(text))ids.push(text)
   results.innerHTML=ids.map(id=>row(id,edit('featured',id,lists.featured.includes(id)?'Unfeature':'Feature')+
    edit('hidden',id,lists.hidden.includes(id)?'Restore':'Hide'))).join('')||'<p>No matching titles. Try a catalog ID.</p>'
  }
  function draw(){
   search()
   selected.innerHTML=['featured','hidden'].map(key=>{
    const featured=key==='featured'
    return `<div class="pick-group"><h3>${featured?'Featured on Home':'Hidden titles'} <span>${lists[key].length}</span></h3>
     ${lists[key].map(id=>row(id,edit(key,id,featured?'Remove':'Restore'))).join('')||
     (featured?'<p>Feature a title to show it on the homepage.</p>':'<p>No titles are hidden.</p>')}</div>`
   }).join('')
   const changed=JSON.stringify(initial)!==JSON.stringify(lists)
   if(changed)adminDraft.catalog=lists
   else delete adminDraft.catalog
   $('#catalog-status').textContent=changed?'Unsaved changes':''
   $('.catalog-save [type=submit]').disabled=!changed
   $('.catalog-save [data-edit]').hidden=!changed
  }
  input.oninput=search
  $('.catalog-edit').onclick=e=>{
   const b=e.target.closest('[data-edit]')
   if(!b)return
   const {edit:key,id}=b.dataset
   if(key==='discard')lists=structuredClone(initial)
   else if(lists[key].includes(id))lists[key]=lists[key].filter(v=>v!==id)
   else{
    if(lists[key].length>=300){notify('Each list holds up to 300 titles.');return}
    const other=key==='featured'?'hidden':'featured'
    lists[other]=lists[other].filter(v=>v!==id)
    lists[key].push(id)
   }
   const fromSearch=results.contains(b)
   draw()
   const next=fromSearch?[...results.querySelectorAll('[data-edit]')].find(n=>n.dataset.id===id&&n.dataset.edit===key):null
   ;(next||input).focus({preventScroll:true})
  }
  draw()
 }
 function dashboard(target,d,code){
  const section=adminPages.some(([path])=>path===code)?code:'overview'
  const tabs=adminPages.map(([path,title,symbol])=>{
   const count=path==='inbox'?d.queue.filter(q=>!q.closed).length:0
   return `<a href="#admin${path==='overview'?'':'/'+path}" ${section===path?'aria-current="page"':''}>${icon(symbol)}${title}${count?'<span>'+count+'</span>':''}</a>`
  }).join('')
  const view={overview,catalog:catalogEditor,inbox,reviews:reviewQueue,settings}[section]
  target.innerHTML=`<div class="admin-layout"><aside>
   <div class="admin-nav" role="navigation" aria-label="Administration">${tabs}</div>
   <div class="admin-identity">${avatar(account.name)}<div>${esc(account.name)}<small>Owner</small></div></div>
   </aside><div class="admin-body">${view(d)}</div></div>`
  if(section==='catalog')editCatalog(d.site)
  if(section==='settings'){
   const form=$('[data-hform=site]')
   form.oninput=()=>{adminDraft.settings={announcement:form.elements.announcement.value,maintenance:form.elements.maintenance.checked}}
  }
 }
 function ownerAccess(){
  if(!online)return `<div class="hub-card owner-access"><h2>Administration is offline</h2>
   <p>Jayi couldn't reach the account service. Reconnect to the server and reload this page.</p>
   ${action('reload','Reload page')}</div>`
  const guest=!signed()
  const key=field('Owner key','<input id="owner-key" name="key" type="password" autocomplete="off" placeholder="Paste your owner key" required maxlength="256" aria-describedby="owner-key-help">')
  const create=guest?'<button class="owner-create" type="submit" name="signup">Create account and unlock</button>':''
  return `<div class="hub-card owner-access"><h2>${icon('shield')}Owner access</h2>
   <p>${guest?'Enter your Jayi account details and owner key.':'Signed in as <b>'+esc(account.name)+'</b>.'}</p>
   ${form('elevate',(guest?credentials():'')+key+'<p id="owner-key-help">On the desktop server, find the key in <code>%USERPROFILE%&#92;.jayi&#92;owner-key.txt</code></p>'+
    submit(guest?'Sign in and unlock':'Unlock administration')+create)}
   </div>`
 }
 async function renderRoute(){
  const route=page
  if(route==='discover'&&window.discovery)return discovery.render()
  const admin=route==='admin'&&online&&signed()&&account.admin
  const back=route==='profile'?'<a href="#admin">'+icon('shield')+'Administration</a>':
   route==='admin'?'<a href="#profile">'+icon('left')+'Profile</a>':''
  main.innerHTML=`<div class="content page hub-page hub-${route}${route==='admin'&&!admin?' hub-access':''}">
   <div class="hub-title"><h1>${pages[route]}</h1>${back}</div>
   <p role="status" id="hub-feedback"></p><div id="hub-view"></div></div>`
  const target=$('#hub-view')
  if(!ready){target.innerHTML='<p>Connecting…</p>';return}
  const code=location.hash.split('/')[1]
  try{
   if(route==='profile')target.innerHTML=profile()
   if(route==='stats')target.innerHTML=stats()
   if(route==='admin'){
    if(!admin){target.innerHTML=ownerAccess();return}
    target.innerHTML='<p role="status">Loading administration…</p>'
    const data=await rpc('admin')
    if(!target.isConnected)return
    site=data.site
    dashboard(target,data,code)
    target.insertAdjacentHTML('afterbegin','<span class="hub-sr">Administration unlocked for '+esc(account.name)+'.</span>')
   }
  }catch(e){if(target.isConnected){target.innerHTML=route==='admin'?action('reload','Try again'):'';warn(e)}}
 }
 function playerMode(){return $('#players [data-mode][aria-pressed="true"]')?.dataset.mode}
 function currentVideo(){return $('#surface video')}
 function watchTools(c,i){
  const mode=playerMode()
  const native=mode==='anime'||mode==='direct'
  const el=$('#watch-features')
  if(!el)return
  el.innerHTML=`<div class="hub-tools">
    ${action('finish',finished(c,i)?'Mark unwatched':'Mark watched',c.id)}
    ${action('remember',read('players',{})[c.id]===mode?'Use default player':'Remember '+(modes[mode]||'player'),c.id)}
    ${native&&document.pictureInPictureEnabled?action('pip','Picture-in-picture'):''}
    ${native?action('markers','Skip times'):''}
    ${action('report','Report a problem',c.id)}
   </div><p id="watch-note" role="status"></p>`
 }
 function beforePlayer(c){
  const preferred=read('players',{})[c.id]
  if(!preferred)return
  if(preferred==='hosted'||preferred==='anime'&&c.group==='anime'||preferred==='stellar'&&c.id==='tt4158110'||preferred==='direct'&&directSources(c,c.eps?.[0]).length)playerChoice={id:c.id,mode:preferred}
 }
 function endWatch(){
  if(active){
   active.tick(true)
   active.observer.disconnect()
   active.controller.abort()
   active=null
  }
 }
 function watch(c,i){
  const key=progressKey(c,i),ep=c.eps?.[i]
  const surface=$('#surface'),stage=$('#stage')
  const controller=new AbortController()
  const {signal}=controller
  const el=document.createElement('div')
  el.id='watch-features'
  $('#controls').after(el)
  const skip=document.createElement('button')
  skip.className='skip-segment'
  skip.hidden=true
  stage.append(skip)
  let intervals=[],requested=false,mode=playerMode(),last,elapsed=0
  let sent=''
  function tick(force=false){
   const video=currentVideo()
   const time=video?.currentTime??pos(c,i)?.t
   if(typeof time==='number'&&time!==last){
    const delta=time-last
    if(delta>0&&delta<12)elapsed+=delta
    last=time
   }
   if(elapsed>=10||force&&elapsed>0){
    const totals=read('minutes',{})
    totals[c.id]=(totals[c.id]||0)+elapsed
    write('minutes',totals)
    elapsed=0
   }
   if(!video||video.hidden){skip.hidden=true;return}
   const manual=read('markers',{})[key]
   const segment=(manual||intervals).find(v=>time>=v.from&&time<v.to&&v.to<=video.duration)
   skip.hidden=!segment
   if(segment){skip.textContent=segment.name;skip.onclick=()=>{video.currentTime=segment.to;skip.hidden=true}}
   if(!requested&&c.mal&&ep&&Number.isFinite(video.duration)&&video.duration>0){
    requested=true
    api('https://api.aniskip.com/v2/skip-times/'+numberId(c.mal)+'/'+Number(ep.n||i+1)+'?types=op&types=ed&episodeLength='+Math.round(video.duration)).then(data=>{
     if(signal.aborted||!data.found)return
     intervals=data.results.map(v=>({from:Number(v.interval.startTime),to:Number(v.interval.endTime),name:v.skipType==='op'?'Skip intro':'Skip outro'}))
    }).catch(()=>{})
   }
  }
  function health(kind){
   if(!mode||sent===kind)return
   sent=kind
   metric(kind,{mode})
  }
  const observer=new MutationObserver(()=>{
   if(mode!==playerMode()){
    mode=playerMode();last=undefined;sent=''
    watchTools(c,i)
   }
   const text=$('#player-state')?.textContent||''
   if(/unavailable|could not|server failed|no playable|no nova match/i.test(text)||surface.querySelector('#retry-stream')){
    health('error')
    const note=$('#watch-note')
    if(note&&!note.children.length)note.innerHTML='Having trouble? '+action('recover','Retry playback')
   }
  })
  for(const node of [surface,$('#players')])observer.observe(node,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-pressed']})
  active={c,i,key,controller,observer,tick,health}
  surface.addEventListener('playing',()=>health('success'),{capture:true,signal})
  surface.addEventListener('error',e=>{if(e.target.tagName==='VIDEO')health('error')},{capture:true,signal})
  const clock=setInterval(()=>tick(),500)
  signal.addEventListener('abort',()=>clearInterval(clock))
  watchTools(c,i)
  if(isMovie(c)){
   const comments=document.createElement('div')
   el.closest('.watch-column').append(comments)
   mountComments(comments,c.id)
  }
 }
 function markers(){
  const values=read('markers',{})[active.key]||[]
  box('Skip times',`<p>Set start and end times in seconds for this episode. Clear both pairs to use available automatic timings.</p>`+
   form('markers',['intro','outro'].map(k=>{
    const v=values.find(v=>v.name==='Skip '+k)
    return ['from','to'].map(n=>field(k+' '+n,`<input type="number" name="${k+n}" min="0" step="0.1" value="${v?.[n]??''}">`)).join('')
   }).join('')+submit('Save timings')))
 }
 async function click(button){
  const {hub:key,item:id}=button.dataset,c=find(id)
  if(key==='surprise')return discovery.surprise()
  if(key==='reload'){location.reload();return}
  if(key==='profiles'){manageProfiles();return}
  if(key==='auth-mode'){
   const form=button.form,submit=form.querySelector('[type=submit]')
   const create=submit.name!=='signup'
   submit.name=create?'signup':''
   submit.textContent=create?'Create account':'Sign in'
   button.textContent=create?'Back to sign in':'Create account'
   form.elements.password.autocomplete=create?'new-password':'current-password'
   const card=form.closest('.account-panel')
   card.querySelector('h2').textContent=create?'Create an account':'Sign in to Jayi'
   card.querySelector('p').textContent=create?'Use 3–28 letters, numbers or underscores for your username.':'Sync your library across devices. Guest history stays separate.'
   $('#hub-feedback').textContent=''
   form.elements.name.focus()
   return
  }
  if(key==='comments'){
   const root=panel.querySelector('#detail-comments')
   root.hidden=!root.hidden
   button.setAttribute('aria-expanded',String(!root.hidden))
   if(!root.hidden&&!root.hasChildNodes())mountComments(root,id)
   return
  }
  if(key==='reviews')return reviews(c)
  if(key==='remove-review'){await rpc('review',{id,rating:0});return reviews(c)}
  if(key==='person'){
   if(signed())await selectProfile(id)
   else{local=id;put('local-current',id);hydrate()}
   panel.close()
   renderRoute()
   return
  }
  if(key==='sync'){await sync();await selectProfile(cloud.id,true);notify('Library synced.');return}
  if(key==='logout'){await sync();await rpc('logout');location.reload();return}
  if(key==='request'||key==='report'){
   const label=key==='report'?active.c.title+' · '+(active.c.eps?.[active.i]?.title||'Movie')+' · '+modes[playerMode()]:''
   box(key==='request'?'Request a title':'Report a playback issue',form(key,field('Title',`<input name="title" required maxlength="300" value="${esc(label)}">`)+field('Details','<textarea name="detail" maxlength="800" placeholder="Do not include personal information"></textarea>')+submit('Send to site owner')))
   return
  }
  if(key==='finish'){
   const done=!finished(c,active.i)
   complete(c,active.i,done);button.textContent=done?'Mark unwatched':'Mark watched'
   const el=$('.entry.playing span')
   if(el)el.innerHTML=episodeName(c,c.eps[active.i],active.i)+(done?'<small>Watched</small>':'')
   return
  }
  if(key==='remember'){
   const list=read('players',{}),mode=playerMode()
   if(list[id]===mode){delete list[id];playerChoice=null}
   else list[id]=mode
   write('players',list);watchTools(c,active.i);return
  }
  if(key==='recover'){$('#next-server:not([hidden]),.refresh-player')?.click();return}
  if(key==='markers'){markers();return}
  if(key==='pip'){
   const v=currentVideo()
   if(!v||!v.readyState||v.hidden)return notify('Wait until the video starts.')
   try{if(document.pictureInPictureElement)await document.exitPictureInPicture();else await v.requestPictureInPicture()}catch{notify('Picture-in-picture is unavailable for this video.')}
   return
  }
  if(key==='resolve'){await rpc('resolve',{id:Number(id),closed:button.dataset.closed==='0'});if(button.isConnected)renderRoute()}
  if(key==='moderate'&&confirm('Remove this review and its rating?')){
   await rpc('moderate',{id,author:button.dataset.author})
   if(button.isConnected)renderRoute()
  }
  if(key==='moderate-comment'&&confirm('Remove this comment? The author cannot post again on this movie.')){
   await rpc('removeComment',{commentId:Number(id)})
   if(button.isConnected)renderRoute()
  }
 }
 async function submitted(formEl,button){
  const key=formEl.dataset.hform,id=formEl.dataset.item
  const values=Object.fromEntries(new FormData(formEl))
  if(key==='login'){
   await rpc(button?.name==='signup'?'signup':'login',values)
   formEl.reset()
   await init()
   renderRoute()
   return
  }
  if(key==='person'){
   if(!values.label.trim())return
   if(signed()){
    const profile=await rpc('profileCreate',values)
    account.profiles.push(profile)
    await selectProfile(profile.id)
   }else{
    local=Date.now().toString(36)
    put('local-people',[...guest(),{id:local,label:values.label.trim()}])
    put('local-current',local)
    hydrate()
   }
   panel.close()
   renderRoute();return
  }
  if(key==='review'){await rpc('review',{id,rating:Number(values.rating),body:values.body});return reviews(find(id))}
  if(key==='report'||key==='request'){await rpc('submit',{...values,kind:key});panel.close();notify('Sent to the site owner.');return}
  if(key==='markers'){
   const data=read('markers',{}),segments=[]
   for(const k of ['intro','outro']){
    if(!values[k+'from']&&!values[k+'to'])continue
    const from=Number(values[k+'from']),to=Number(values[k+'to'])
    if(from>=to||to>currentVideo()?.duration){$('.hub-note').textContent='Choose a valid start and end inside the video.';return}
    segments.push({name:'Skip '+k,from,to})
   }
   if(segments.length)data[active.key]=segments
   else delete data[active.key]
   write('markers',data);panel.close();return
  }
  if(key==='elevate'){
   // Keep the owner key out of both account requests and browser storage.
   if(!signed()){
    await rpc(button?.name==='signup'?'signup':'login',{name:values.name,password:values.password})
    formEl.reset()
    await init()
    if(!formEl.isConnected)return
    if(!signed())throw Object.assign(Error('Sign-in did not persist. Allow cookies for Jayi and try again.'),{status:401})
   }
   try{
    await rpc('elevate',{key:values.key})
    account.admin=true
   }finally{
    if(formEl.isConnected)await renderRoute()
   }
   return
  }
  if(key==='site'){
   const changes=id==='catalog'?adminDraft.catalog:{announcement:values.announcement.trim(),maintenance:!!values.maintenance}
   if(!changes)return
   const updated={announcement:'',maintenance:false,featured:[],hidden:[],...site,...changes}
   await rpc('site',updated)
   delete adminDraft[id]
   site=updated;notice()
   if(formEl.isConnected)renderRoute()
   notify(id==='catalog'?'Catalog saved.':'Site settings saved.')
  }
 }
 document.addEventListener('change',event=>{
  const el=event.target
  if(el.id==='spoil')write('spoilers',el.checked)
  if(el.id==='list-filter')location.hash=el.value==='all'?'list':'list/'+el.value
  if(!el.dataset.shelf)return
  const c=find(el.dataset.shelf)
  changeStatus(c,el.value)
  const btn=panel.querySelector('[data-save]')
  if(btn)btn.outerHTML=saveButton(c)
 })
 document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-hub]')
  if(!b||b.disabled)return
  b.disabled=true
  click(b).catch(warn).finally(()=>{b.disabled=false})
 })
 document.addEventListener('submit',e=>{
  if(!e.target.dataset.hform)return
  e.preventDefault()
  const button=e.submitter
  if(button)button.disabled=true
  submitted(e.target,button).catch(warn).finally(()=>{if(button)button.disabled=false})
 })
 return {pages,read,write,boot,renderRoute,links,filters,filterList,hidden,rows,spoiler,episodeName,finished,status,
  savedChange,remembered,tools,changeSeason,watch,endWatch,beforePlayer,gate,locked,notice,
  played:()=>active?.health('success')}
})()
