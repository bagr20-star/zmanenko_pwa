import {findCard,paintCorners,alignmentUI} from './vision.js'
import {showAnalysis,series,graph,automaticSeries} from './analysis.js'
import {read,write,id,backup,restore,combine} from './store.js'

const $ = s=>document.querySelector(s)
const head=$('#head'), main=$('#main'), nav=$('nav'), modal=$('dialog')
const esc = s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const routes = ['Domů','Přehled těla','Znaménka','Nastavení']
const areas = ['Hlava a krk','Hrudník','Břicho','Záda','Levá ruka','Pravá ruka','Levá noha','Pravá noha','Ruce a prsty','Chodidla','Jiné místo']
const paths = {
  house:'M2 11L12 2l10 9M5 10v11h5v-7h4v7h5V10',
  grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  diary:'M4 3h16v18H4z M8 3v18 M12 8h4 M12 12h3',
  body:'M15 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M3 9l7 2-1 5-2 6m14-13-7 2 1 5 2 6',
  settings:'M3 6h4m4 0h10M3 18h10m4 0h4M7 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  plus:'M4 12h16M12 4v16', back:'M15 5l-7 7 7 7', right:'M9 5l7 7-7 7',
  user:'M16 8a4 4 0 1 0-8 0 4 4 0 1 0 8 0M4 21a8 7 0 0 1 16 0',
  camera:'M2 7h5l2-3h6l2 3h5v13H2zM16 13a4 4 0 1 0-8 0 4 4 0 1 0 8 0',
  pair:'M2 5h8v14H2zM14 5h8v14h-8z', close:'M6 6l12 12M6 18L18 6',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 15v2',
  photo:'M3 3h18v18H3zM3 17l6-6 5 5 3-3 4 4M16 8h.1',
  ruler:'M2 16L16 2l6 6L8 22zM6 12l3 3m1-7 2 2m2-6 3 3',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  edit:'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4',
}
const icon = k=>k ? `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`:''
const btn = (label,action,k='',cls='soft',data='')=>`<button type="button" class="${cls}" data-do="${action}" data-id="${data}" aria-label="${esc(label)}">${icon(k)}${cls.includes('square')?'':esc(label)}</button>`
const options = (arr,current)=>arr.map(a=>`<option ${a===current?'selected':''}>${esc(a)}</option>`).join('')
const today = ()=>{const d=new Date();return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)}
const date = d=>new Date(d+'T12:00').toLocaleDateString('cs-CZ',{day:'numeric',month:'long',year:'numeric'})
const month = d=>new Date(d+'T12:00').toLocaleDateString('cs-CZ',{month:'long',year:'numeric'})
const note = v=>`<label>Poznámka<textarea name="note" rows="2" maxlength="2000" placeholder="Volitelné">${esc(v)}</textarea></label>`
const submit = label=>`<button class="primary wide" type="submit">${label}</button>`
const safety = 'Aplikace neurčuje diagnózu. Při rychlé nebo znepokojivé změně kontaktujte lékaře a nečekejte na další fotografii.'
let data, active, page=0, selected, tab='overview', stream, messageTimer, busy=false, side='front', guide
const profile = ()=>data.profiles.find(p=>p.id===active)
const marks = ()=>data.marks.filter(m=>m.profile===active)
const mark = ()=>marks().find(m=>m.id===selected)
const photos = (mid=selected)=>data.photos.filter(p=>p.mark===mid).sort((a,b)=>b.date.localeCompare(a.date)||b.created-a.created)
const byID = pid=>photos().find(p=>p.id===pid)
const urls=new Map()
const prefix='znamenka:'+new URL('./',location.href).pathname+':'
const get=k=>JSON.parse(localStorage.getItem(prefix+k)||'null')
const put=(k,v)=>v==null?localStorage.removeItem(prefix+k):localStorage.setItem(prefix+k,JSON.stringify(v))
let photoDraft=null,liveTimer
let filter='',tasks=false,position=0,inRound=false,dirty=false,editing=null,justSaved=null,previousProfile
function dueDate(m){
  const plan=get('plan:'+m.id)??get('plan:'+active)
  const day=photos(m.id)[0]?.date
  if(!plan||!day||!plan.interval)return null
  if(plan.interval===99)return day<plan.date?plan.date:null
  const d=new Date(day+'T12:00Z')
  if(plan.interval===7)d.setUTCDate(d.getUTCDate()+7)
  else {
    const n=d.getUTCDate()
    d.setUTCMonth(d.getUTCMonth()+plan.interval,1)
    const end=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()
    d.setUTCDate(Math.min(n,end))
  }
  return d.toISOString().slice(0,10)
}
const due=m=>!photos(m.id).length||!!dueDate(m)&&dueDate(m)<=today()
const lacks=m=>{const p=photos(m.id)[0];return !!p&&!p.measure&&!p.scale}
function planEditor(){
  const key='plan:'+(selected||active), current=get(key)
  const choices=[...(selected?[[-1,'Podle profilu']]:[]),[0,'Bez plánu'],[7,'Za týden'],[1,'Za měsíc'],[3,'Za tři měsíce'],[6,'Za půl roku'],[99,'Vlastní datum']]
  sheet(selected?'Plán znaménka':'Plán profilu',`<label>Další focení<select name="interval">${choices.map(([i,s])=>`<option value="${i}" ${(current?.interval??(selected?-1:0))===i?'selected':''}>${s}</option>`).join('')}</select></label>
  <label id="custom">Datum<input type="date" name="date" value="${esc(current?.date||today())}"></label>
  <p>Interval se počítá od poslední fotografie. Vlastní datum platí jednou. Plán jednotlivého znaménka má přednost. Termíny se zobrazují v tomto prohlížeči bez oznámení.</p>${submit('Uložit plán')}`,f=>{
    const interval=Number(f.get('interval'))
    put(key,interval===-1?null:{interval,date:f.get('date')})
    close();render()
  })
  const menu=$('[name=interval]')
  menu.onchange=()=>{$('#custom').hidden=menu.value!=='99';$('#custom input').required=menu.value==='99'}
  menu.onchange()
}
function dashboard(list){
  const count=list.filter(due).length,missing=list.filter(lacks).length
  return `<section class="card agenda"><h2>Co je potřeba udělat</h2>
  <div class="bar"><span>K focení</span><strong>${count}</strong></div>
  <div class="bar"><span>Příznaky k pozornosti</span><strong>${list.filter(flags).length}</strong></div>
  <div class="bar"><span>Bez měřítka</span><strong>${missing}</strong></div>
  ${btn(get('round:'+active)?'Pokračovat v kontrole':count?'Začít kontrolu':'Projít všechna znaménka','round','camera','primary wide')}
  ${btn('Plán profilu','plan','','plain wide')}</section>
  <div class="tabs">${btn('Všechna','all','',tasks?'plain':'on')}${btn('Ke kontrole','tasks','',tasks?'on':'plain')}</div>`
}
function round(){
  const key='round:'+active
  const todo=marks().filter(due)
  const r=get(key)||{ids:(todo.length?todo:marks()).map(m=>m.id),done:[],skip:0}
  r.ids=r.ids.filter(id=>marks().some(m=>m.id===id))
  put(key,r)
  inRound=false
  selected=r.ids[0];page=0;tab='overview'
  render()
  const n=r.done.length+r.skip
  if(!selected){
    const scaled=data.photos.filter(p=>r.done.includes(p.id)&&(p.measure||p.scale)).length
    sheet('Souhrn kontroly',`<p>Nové fotografie · ${r.done.length}</p><p>S měřítkem · ${scaled}</p><p>Bez měřítka · ${r.done.length-scaled}</p><p>Přeskočeno · ${r.skip}</p>${btn('Dokončit','finish','','primary wide')}`)
    return
  }
  const m=mark(),last=photos()[0]
  sheet(`Kontrola ${n+1} z ${n+r.ids.length}`,`<progress value="${n}" max="${n+r.ids.length}"></progress>
    <h2>${esc(m.name)}</h2><p>${esc(profile().name)} · ${esc(m.area)} ${esc(m.location)}</p>
    ${m.point?`<div class="mini">${map(m.side,[{point:m.point,name:m.name}])}</div>`:''}
    ${last?`<div class="preview">${image(last)}<span>${date(last.date)}</span></div>`:''}
    ${btn(last?'Vyfotit znovu':'Přidat první fotku','roundShot','camera','primary wide')}
    ${btn('Přeskočit prozatím','skipRound','','plain wide')}
    ${btn('Pokračovat později','pause','','soft wide')}`)
}
function advance(photo){
  const key='round:'+active,r=get(key)
  if(!r||r.ids[0]!==selected)return
  r.ids.shift()
  if(photo)r.done.push(photo.id)
  else r.skip++
  put(key,r)
}
function stamp(k){
  const value=get(k)
  return value?new Date(value).toLocaleString('cs-CZ'):'zatím neproběhlo'
}
function quality(canvas){
  const c=document.createElement('canvas')
  c.width=192;c.height=144
  const ctx=c.getContext('2d')
  ctx.drawImage(canvas,0,0,192,144)
  const a=ctx.getImageData(0,0,192,144).data
  let sum=0,edges=0
  for(let i=1;i<a.length;i+=4){
    sum+=a[i]
    if(i>4)edges+=Math.abs(a[i]-a[i-4])
  }
  const avg=sum/27648
  return [avg<55?'Tmavý záběr':avg>220?'Příliš světlý záběr':'',edges/27648<3?'Zkontrolujte ostrost':''].filter(Boolean).join(' · ')
}

function image(p){
  if(!urls.has(p.id)) urls.set(p.id,URL.createObjectURL(p.blob))
  return `<img loading="lazy" src="${urls.get(p.id)}" alt="Fotografie ${date(p.date)}">`
}
function message(text){
  const el=modal.open ? $('#problem') : $('#toast')
  el.textContent=text
  if(modal.open) { el.scrollIntoView({block:'nearest'}); return }
  clearTimeout(messageTimer)
  messageTimer=setTimeout(()=>el.textContent='',4500)
}
function safe(fn){
  return async (...args)=>{try {await fn(...args)} catch(e){console.error(e);message(e.message||'Operace se nezdařila.')}}
}
function stop(){
  clearInterval(liveTimer)
  stream?.getTracks().forEach(t=>t.stop())
  stream=null
  guide=null
}
function abandon(){
  if(dirty&&!confirm('Zahodit rozpracované změny?'))return
  if(photoDraft){
    const draft=photoDraft
    photoDraft=null
    photo(draft)
    dirty=true
    return
  }
  const wasRound=inRound
  close()
  if(wasRound)round()
}
function close(){
  dirty=false;editing=null;inRound=false;photoDraft=null
  stop()
  modal.close()
  modal.replaceChildren()
}
function sheet(title,body,save,css=''){
  stop()
  dirty=false
  modal.className=css
  modal.innerHTML=`<div class="bar"><h2>${esc(title)}</h2>${btn('Zavřít','close','close','square')}</div><form>${body}<div id="problem" role="alert"></div></form>`
  modal.querySelector('form').onsubmit=safe(async e=>{
    e.preventDefault()
    if(busy||!save) return
    busy=true
    const button=e.submitter
    if(button)button.disabled=true
    try { await save(new FormData(e.target)) }
    finally {busy=false;if(button)button.disabled=false}
  })
  if(!modal.open)modal.showModal()
  modal.scrollTop=0
  for(const field of modal.querySelectorAll('input,textarea'))field.autocomplete='off'
}
async function commit(next,after,info='Uloženo'){
  await write(next)
  data=next
  close()
  const previousSave=justSaved
  after?.()
  render()
  if(previousSave===justSaved||!selected||info!=='Uloženo')message(info)
}
function render(){
  if(previousProfile!==active){region=null;justSaved=null;filter='';tasks=false;position=0;previousProfile=active;put('active',active)}
  stop()
  urls.forEach(url=>URL.revokeObjectURL(url))
  urls.clear()
  const back=btn('Zpět','home','back','plain')
  head.innerHTML=`<div class="bar">${selected||page===1&&region?back:'<span></span>'}${btn(profile().name,'profile','user','pill')}</div>`
  nav.innerHTML=routes.map((r,i)=>btn(r,'route',['house','body','grid','settings'][i],page===i?'current':'plain',String(i))).join('')
  if(selected) detail()
  else if(page===3) settings()
  else if(page===1) bodyPage()
  else home()
  window.scrollTo(0,!selected&&page!==3?position:0)
}
function markCard(m){
  const list=photos(m.id), latest=list[0]
  return `<article class="card record"><button type="button" class="plain row" data-do="detail" data-id="${m.id}">
  <span class="thumb">${latest?image(latest):icon('photo')}</span><span class="meta"><b>${esc(m.name)}</b><small>${esc(areaTitle(m.area))} · ${latest?date(latest.date):'Bez fotky'}</small><small class="state">${flags(m)?'Příznaky k pozornosti':due(m)?'K focení':lacks(m)?'Bez měřítka':dueDate(m)?'Další focení · '+date(dueDate(m)):'V deníku'}</small></span></button>
  ${btn('Přidat fotku','quick','camera','square',m.id)}</article>`
}
const photoCount=n=>n+' '+(n===1?'fotografie':n>=2&&n<=4?'fotografie':'fotografií')
function home(){
  const list=marks().sort((a,b)=>(photos(b.id)[0]?.date||'').localeCompare(photos(a.id)[0]?.date||''))
  const directory=page===2
  main.innerHTML=`<div class="bar"><h1>${directory?'Znaménka':'Domů'}</h1>${directory?btn('Přidat znaménko','add','plus','square dark'):''}</div>
  ${list.length?`${directory?'<input type="search" aria-label="Hledat" placeholder="Název nebo umístění">':`<div class="bar"><h2>${esc(profile().name)}</h2><small>${photoCount(list.reduce((n,m)=>n+photos(m.id).length,0))}</small></div>${btn('Přidat znaménko','add','plus','primary wide')}${dashboard(list)}`}<div class="stack" id="list"></div>`:
  `<section class="card hero"><div class="lens">${icon('camera')}</div><h2>První fotka do deníku</h2>
  <p>Uložte polohu a fotografii znaménka. Příště vám původní snímek pomůže zopakovat stejný záběr.</p>
  ${btn('Přidat první znaménko','add','plus','primary wide')}
  <details><summary>Jak správně fotografovat</summary><p>Držte telefon kolmo ke kůži při podobném rozptýleném světle. Pro měření přiložte do stejné roviny pravítko. Překrytí slouží jen jako vodítko.</p></details></section>`}
  <aside>${icon('lock')}<span>Data zůstávají v tomto prohlížeči. Pravidelně si v nastavení uložte šifrovanou zálohu.</span></aside>
  <p class="fine">${safety}</p>`
  if(list.length){
    const search=$('input[type=search]')
    if(!directory){
      $('#list').innerHTML=list.filter(m=>!tasks||due(m)||lacks(m)||flags(m)).map(markCard).join('')||'<p>Žádné úkoly</p>'
      return
    }
    search.value=filter
    search.oninput=()=>{
      filter=search.value
      const results=list.filter(m=>(m.name+' '+areaTitle(m.area)+' '+(m.location||'')).toLowerCase().includes(search.value.trim().toLowerCase()))
      $('#list').innerHTML=results.map(markCard).join('')||'<p>Nic nenalezeno.</p>'
    }
    search.oninput()
  }
}
function map(side,points=[]){
  return `<div class="anatomy"><img src="assets/${side}.png" alt="Mapa těla">${points.map(m=>`<button type="button" class="pin" aria-label="${esc(m.name)}" data-do="${m.id?'detail':'noop'}" data-id="${m.id||''}" style="left:${m.point.x*100}%;top:${m.point.y*100}%"></button>`).join('')}</div>`
}
const drawings=['HeadNeckBase','ChestBase','AbdomenBase','BackBase','ArmBase','ArmBase','LegBase','LegBase','HandBase','FootBase','front']
const areaTitle=a=>a===areas[8]?'Dlaně a hřbety rukou':a===areas[9]?'Chodidla a nárty':a
const regionalPhotos=(area,face)=>data.overviews.filter(p=>p.profile===active&&p.area===area&&(!face||p.side===face)).sort((a,b)=>b.date.localeCompare(a.date)||b.created-a.created)
const partImage=(a,face='front')=>`<img class="${[4,6].includes(areas.indexOf(a))?'mirror':''}" src="assets/${a===areas[10]?face:drawings[areas.indexOf(a)]||'front'}.png" alt="${esc(areaTitle(a))}">`
const regionMap=(area,face,items)=>`<div class="region">${partImage(area,face)}${items.filter(m=>m.region).map(m=>`<button type="button" class="pin" aria-label="${esc(m.name)}" data-do="${m.id?'detail':'noop'}" data-id="${m.id||''}" style="left:${m.region.x*100}%;top:${m.region.y*100}%"></button>`).join('')}</div>`
let region=null,whole=false
function bodyPage(){
  const tabs=`<div class="tabs">${btn('Oblasti','regions','',whole?'plain':'on')}${btn('Celá postava','whole','',whole?'on':'plain')}</div>`
  if(region){
    const records=marks().filter(m=>m.area===region&&(m.regionSide||m.side)===side)
    const pictures=regionalPhotos(region,side)
    main.innerHTML=`<h1>${esc(areaTitle(region))}</h1>
      ${region===areas[3]?'':sides(region)}
      <section class="card"><h2>Regionální přehled oblasti</h2>
      ${pictures.length?`<button class="preview" data-do="viewWide" data-id="${pictures[0].id}">${image(pictures[0])}<span>${date(pictures[0].date)}</span></button>`:regionMap(region,side,records)}
      ${btn('Přidat přehledovou fotografii','widePhoto','camera','soft wide')}
      ${pictures.length>1?`<details><summary>Historie přehledových fotek</summary>${pictures.slice(1).map(p=>btn(date(p.date),'viewWide','photo','plain wide',p.id)).join('')}</details>`:''}</section>
      <h2>Kožní útvary v této oblasti</h2>${records.map(markCard).join('')||'<p>Zatím bez záznamů.</p>'}
      ${btn('Přidat znaménko','add','plus','primary wide')}`
    return
  }
  const mapped=marks().filter(m=>m.point&&m.side===side)
  main.innerHTML=`<h1>Přehled těla</h1>${tabs}`+(whole?
    `${sides()}<section class="card">${map(side,mapped)}<small>Polohu na celé postavě nastavíte v úpravách znaménka.</small></section>${mapped.map(markCard).join('')}`:
    `<div class="regions">${areas.map((a,i)=>{
      const pics=regionalPhotos(a)
      return `<button type="button" class="card" data-do="region" data-id="${i}"><div>${pics.length?image(pics[0]):partImage(a,a==='Záda'?'back':'front')}</div><b>${areaTitle(a)}</b><small>${icon('diary')} ${marks().filter(m=>m.area===a).length} ${icon('photo')} ${pics.length}</small></button>`
    }).join('')}</div>`)
}
function sides(area){
  const names=area===areas[8]?['Dlaň','Hřbet ruky']:area===areas[9]?['Nárt','Ploska']:['Zepředu','Zezadu']
  return `<div class="tabs">${['front','back'].map((s,i)=>btn(names[i],'side','',s===side?'on':'plain',s)).join('')}</div>`
}
function widePhoto(){
  sheet('Přehledová fotografie',`<p>${esc(profile().name)} · ${areaTitle(region)}</p>
    <label class="picker">${icon('camera')}Vyfotit<input type="file" capture="environment" accept="image/*"></label>
    <label class="picker">${icon('photo')}Vybrat z galerie<input type="file" accept="image/*"></label>`)
  for(const picker of modal.querySelectorAll('input'))picker.onchange=safe(async()=>{
    if(!picker.files.length)return
    const img=new Image(),url=URL.createObjectURL(picker.files[0])
    try{
      img.src=url;await img.decode()
      const canvas=document.createElement('canvas'),ratio=Math.min(1,2400/Math.max(img.naturalWidth,img.naturalHeight))
      canvas.width=Math.round(img.naturalWidth*ratio);canvas.height=Math.round(img.naturalHeight*ratio)
      canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
      const blob=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',.93))
      if(!blob)throw Error('Snímek nelze zpracovat.')
      if(picker.isConnected)viewWide(null,{id:id(),date:today(),created:Date.now(),profile:active,area:region,side,blob,note:''})
    } finally {URL.revokeObjectURL(url)}
  })
}
function viewWide(key,draft){
  const p=draft||data.overviews.find(v=>v.id===key&&v.profile===active)
  sheet('Přehledová fotografie',`<div class="preview">${image(p)}</div>${photoFields(p)}
    ${draft?'<label class="row"><input type="checkbox" required>Datum odpovídá pořízení snímku</label>':''}
    ${submit('Uložit')}${draft?'':btn('Smazat fotografii','eraseWide','','danger wide',key)}`,
    f=>commit({...data,overviews:[...data.overviews.filter(v=>v.id!==p.id),{...p,date:f.get('date'),note:f.get('note')}]}))
  dirty=!!draft
}
function symptomEditor(){
  const m=mark(),s=m.symptoms||{}
  const initial=s.firstNoticedAt==null?'':new Date((s.firstNoticedAt+978307200)*1000).toISOString().slice(0,10)
  sheet('Příznaky a pozorování',`<h3>${esc(m.name)}</h3>
    ${Object.entries(symptomNames).map(([k,label])=>`<label class="row"><input type="checkbox" name="${k}" ${s[k]?'checked':''}>${label}</label>`).join('')}
    <label>Poprvé pozorováno<input type="date" name="since" max="${today()}" value="${initial}"></label>
    ${note(s.note)}${submit('Uložit')}`,f=>{
      const symptoms=Object.fromEntries(Object.keys(symptomNames).map(k=>[k,f.has(k)]))
      symptoms.note=f.get('note')
      if(f.get('since'))symptoms.firstNoticedAt=f.get('since')===initial?s.firstNoticedAt:Date.parse(f.get('since')+'T12:00Z')/1000-978307200
      return commit({...data,marks:data.marks.map(v=>v===m?{...m,symptoms}:v)})
    })
}
const conclusions={notSpecified:'Bez závěru',benign:'Lékař označil jako nezhoubné',monitor:'Doporučeno sledování',dermoscopyFollowUp:'Kontrolní dermatoskopie',biopsyRecommended:'Doporučena biopsie',removed:'Odstraněno',pathologyBenign:'Histopatologie · benigní',pathologyAtypical:'Histopatologie · atypický nález',pathologyMalignant:'Histopatologie · maligní nález',inconclusive:'Nejednoznačný závěr',other:'Jiný závěr'}
const visits=key=>data.visits.filter(v=>v.mark===key).sort((a,b)=>b.date.localeCompare(a.date))
function clinical(){
  sheet('Odborné vyšetření',btn('Přidat vyšetření','visit','plus','primary wide')+visits(selected).map(v=>btn(date(v.date)+' · '+conclusions[v.conclusion],'visit','','soft wide',v.id)).join(''))
}
function visit(key){
  const v=visits(selected).find(x=>x.id===key)
  const fields={specialty:'Odbornost',dermoscopy:'Dermatoskopie',pathology:'Histopatologie',note:'Poznámka'}
  sheet('Odborné vyšetření',`<p>Opište závěr ze zprávy lékaře.</p>
    <label>Datum vyšetření<input name="date" type="date" required max="${today()}" value="${v?.date||today()}"></label>
    <label>Závěr<select name="conclusion">${Object.entries(conclusions).map(([k,label])=>`<option value="${k}" ${v?.conclusion===k?'selected':''}>${label}</option>`).join('')}</select></label>
    ${Object.entries(fields).map(([k,label])=>`<label>${label}<textarea name="${k}">${esc(v?.[k]??(k==='specialty'?'Dermatologie':''))}</textarea></label>`).join('')}
    ${submit('Uložit')}${v?btn('Smazat vyšetření','eraseVisit','','danger wide',v.id):''}`,f=>
    commit({...data,visits:[...data.visits.filter(item=>item!==v),{...Object.fromEntries(f),id:v?.id||id(),mark:selected}]}))
}
function removeExtra(type,key){
  const entry=data[type].find(v=>v.id===key)
  if(!entry||!confirm('Opravdu smazat záznam z '+date(entry.date)+'?'))return
  return commit({...data,[type]:data[type].filter(v=>v!==entry)},null,'Smazáno')
}
function report(){
  const group=selected?[mark()]:marks()
  sheet('Zpráva pro tisk',`<p>Obsahuje soukromé údaje vybraného profilu. V dialogu tisku můžete zvolit uložení do PDF.</p>
    ${btn('Tisk / uložit PDF','printReport','download','primary wide')}
    <div id="report"><h2>${esc(profile().name)} · ${date(today())}</h2>
    ${group.map(m=>{
      const list=photos(m.id)
      return `<section><h2>${esc(m.name)}</h2><p>${esc([areaTitle(m.area),m.location,m.note].filter(Boolean).join(' · '))}</p>
      ${m.symptoms?`<p>Příznaky · ${esc(symptomText(m.symptoms))}</p>`:''}
      ${visits(m.id).map(v=>`<p>${esc([date(v.date),v.specialty,conclusions[v.conclusion],v.dermoscopy,v.pathology,v.note].filter(Boolean).join(' · '))}</p>`).join('')}
      ${list.map(p=>`<div class="row">${image(p).replace('lazy','eager')}<p>${date(p.date)} · ${p.diameter||p.measure?diameter(p):'Bez měření'}<br>${esc(p.note)}</p></div>`).join('')}</section>`
    }).join('')}<small>${safety}</small></div>`,null,'large')
}
async function printReport(){
  const report=$('#report')
  await Promise.all([...report.querySelectorAll('img')].map(img=>img.decode()))
  if(!report.isConnected)return
  const copy=report.cloneNode(true)
  copy.id='printCopy';document.body.append(copy)
  window.addEventListener('afterprint',()=>copy.remove(),{once:true})
  window.print()
}
function symptomText(s){
  const names=symptomNames
  return [...Object.keys(names).filter(k=>s[k]).map(k=>names[k]),s.note].filter(Boolean).join(' · ')||'Bez záznamu'
}
const symptomNames={bleeding:'Krvácení',itching:'Svědění',painOrTenderness:'Bolest',crustingOrOozing:'Strup nebo mokvání',rapidGrowth:'Rychlý růst',looksDifferent:'Odlišný vzhled',nonHealingSore:'Nehojící se ranka',inflammationOrRedness:'Zarudnutí',alteredSensation:'Změna čití',newlyAppeared:'Nové znaménko'}
const flags=m=>Object.keys(symptomNames).some(k=>m.symptoms?.[k])
function detail(){
  const m=mark(), list=photos(), last=list[0]
  const overview=tab==='overview', analytical=tab==='analysis'
  const eligible=new Set(automaticSeries(list).map(p=>p.id))
  const visible=list,rows=series(list),next=dueDate(m),roundState=get('round:'+active)
  const saved=list.find(p=>p.id===justSaved)
  main.innerHTML=`<div class="bar"><div><small>${esc(m.area)}</small><h1>${esc(m.name)}</h1></div>${btn('Upravit','edit','edit','square')}</div>
  <div class="tabs">${btn('Přehled','tab','',overview?'on':'plain','overview')}${btn('Historie','tab','',tab==='timeline'?'on':'plain','timeline')}${btn('Analýza','tab','',analytical?'on':'plain','analysis')}</div>
  ${overview?`<section class="card">
  ${last?`<button data-do="photo" data-id="${last.id}" class="preview">${image(last)}<span>${date(last.date)}</span></button>`:'<p>Zatím bez fotografie.</p>'}
  ${saved?`<p class="state">Fotografie uložena · ${date(saved.date)}</p>${!saved.measure&&!saved.diameter?btn('Změřit průměr','measure','ruler','soft wide',saved.id):''}`:''}
  ${saved&&roundState?.done.includes(justSaved)?btn(roundState.ids.length?'Další znaménko':'Souhrn kontroly','round','','primary wide'):''}
  ${m.location?`<p class="fine">${esc(m.location)}</p>`:''}
  ${flags(m)?'<p class="warn">Při těchto příznacích nečekejte na výsledek aplikace a objednejte kontrolu.</p>':''}
  ${last&&!last.measure&&!last.scale?`<p class="fine">Bez měřítka zůstane fotka v deníku, ale nezapočítá se do automatického porovnání.</p>${!saved?btn('Nastavit měřítko','photo','ruler','plain wide',last.id):''}`:last?`<small>Dny s měřítkem · ${new Set(list.filter(v=>v.measure||v.scale).map(v=>v.date)).size} (minimum 3)</small>`:''}
  ${m.note?`<p class="notes">${esc(m.note)}</p>`:''}
  ${btn(last?'Vyfotit znovu':'Přidat fotku','source','camera',saved&&roundState?.done.includes(justSaved)?'soft wide':'primary wide')}
  ${list.length>1?btn('Porovnat fotografie','compare','pair','soft wide',list.at(-1).id):''}
  </section>`:''}
  <div id="analysis"></div>
  ${overview?`<section class="card">
  ${btn('Příznaky a pozorování','symptoms','','plain wide')}
  ${m.symptoms?`<p class="fine">${esc(symptomText(m.symptoms))}</p>`:''}
  ${btn('Další focení · '+(next?date(next):'Nastavit'),'plan','','soft wide')}
  ${next?btn('Přidat termín do kalendáře','calendar','','plain wide'):''}
  <h2>Vývoj průměru</h2>${rows.length>=2?graph(rows):rows.length?`<p>${date(rows[0].p.date)} · ${diameter(rows[0].p)}</p>`:'<p>Zatím bez měření průměru.</p>'}
  <small>Rozdíl ovlivňuje i úhel záběru a označení okrajů.</small>
  ${last&&!saved&&!last.measure&&!last.diameter?btn('Změřit poslední fotku','measure','ruler','soft wide',last.id):''}</section>`:''}
  ${overview?`<section class="card"><details><summary>Další možnosti</summary>${btn('Odborné vyšetření','clinical','','plain wide')}${btn('Vytvořit detailní PDF zprávu','report','','plain wide')}</details>
    <details><summary>Mapa polohy</summary>${regionMap(m.area,m.regionSide||m.side,[m])}${m.point?map(m.side,[m]):''}${btn('Upravit znaménko','edit','','plain wide')}</details></section>`:''}
  ${tab==='timeline'&&list.length>1?`<label class="row"><input id="seriesOnly" type="checkbox" ${eligible.size?'':'disabled'}>Jen snímky pro automatické porovnání</label>`:''}
  ${analytical||overview?'':visible.map((p,i)=>`${!i||visible[i-1].date.slice(0,7)!==p.date.slice(0,7)?`<h3>${month(p.date)}</h3>`:''}
  <article class="card record" data-eligible="${eligible.has(p.id)}"><button type="button" class="plain row" data-do="photo" data-id="${p.id}">
  <span class="thumb">${image(p)}</span><span class="meta"><b>${date(p.date)}</b>
  <small>${p.measure||p.diameter?diameter(p):p.scale?'S měřítkem':'Bez měření'}${p.id===last.id?' · Poslední':''}</small>${p.note?`<small>${esc(p.note)}</small>`:''}</span></button>
  ${p!==last?btn('Porovnat s poslední','compare','pair','square',p.id):''}</article>`).join('')||'<p>Zatím bez fotografie.</p>'}
  <p class="fine">${safety}</p>`
  if($('#seriesOnly'))$('#seriesOnly').onchange=e=>{
    for(const row of main.querySelectorAll('[data-eligible=false]'))row.hidden=e.target.checked
    for(const h of main.querySelectorAll('h3')){
      let node=h.nextElementSibling
      while(node?.classList.contains('record')&&node.hidden)node=node.nextElementSibling
      h.hidden=!node?.classList.contains('record')
    }
  }
  if(analytical){
    const panel=$('#analysis')
    showAnalysis(panel,list)
    const saved=(data.results||[]).filter(v=>v.mark===selected)
    panel.insertAdjacentHTML('beforeend',`<section class="card"><h2>Uložené výsledky</h2>${saved.length?saved.map(v=>`<details><summary>${new Date(v.created).toLocaleString('cs-CZ')}</summary>
      <p class="fine">Hodnoty při uložení · ${v.values.length} snímky</p>
      ${v.values.map(r=>`<p>${date(r.day)} · ${r.area.toFixed(2)} mm²</p>`).join('')}
      ${btn('Smazat výsledek','removeResult','','danger wide',v.id)}</details>`).join(''):'<p>Po kontrole obrysů můžete porovnání uložit.</p>'}</section>`)
  }
}
function settings(){
  main.innerHTML=`<h1>Nastavení</h1><section class="card"><h2>Aktivní osoba</h2>${btn(profile().name,'profile','user','wide soft')}
  <p class="fine">Profily třídí záznamy. Každý s přístupem k aplikaci může otevřít kterýkoli profil.</p></section>
  <section class="card"><h2>Přenos mezi iOS a PWA</h2><p>Soubor obsahuje i vyšetření a přehledové fotografie. Výsledky analýz se mezi iOS a webem nepřenášejí.</p><p>Fotografie a poznámky všech profilů jsou v tomto prohlížeči. Smazáním dat webu o ně můžete přijít.</p>
  <p class="fine">V iOS otevřete Nastavení → Přenos mezi iOS a PWA. Stejný soubor .znam funguje oběma směry. Při sloučení se nic nemaže.</p>
  <p class="fine">Poslední žádost o stažení · ${stamp('download')}${get('subset')?' (jeden profil)':''}<br>Poslední import · ${stamp('import')}</p>
  ${btn('Vytvořit zálohu','backup','download','primary wide')}${btn('Sloučit se souborem .znam','merge','','wide soft')}
  <details><summary>Úplná obnova</summary>${btn('Obnovit ze souboru','restore','','wide soft')}</details></section>
  <section class="card"><h2>Zprávy a dokumentace</h2>${btn('Vytvořit PDF zprávu celé osoby','report','download','soft wide')}<h3>Kalibrační kartička</h3><p>Vytiskněte arch ve skutečné velikosti (100 %). Ověřte pravítkem délku kontrolní úsečky a položte kartičku vedle znaménka ve stejné rovině.</p><a class="soft wide" href="assets/card.pdf" download>Stáhnout kartičku k tisku</a></section>
  <section class="card"><h2>Instalace na iPhone</h2><p>V Safari otevřete nabídku Sdílet a zvolte Přidat na plochu. Před prvním použitím otevřete aplikaci z plochy online.</p>
  <small id="offline">${navigator.serviceWorker?.controller?'Aplikace je připravena offline.':'Offline režim zatím není aktivní.'}</small></section>
  <section class="card"><h2>O deníku</h2><p>Analýza ukazuje vývoj měření a odhad obrysu. Přenos s iOS probíhá ručně přes šifrovaný soubor. Výsledky iOS se nepřenášejí.</p>
  <p>${safety}</p><small>Znaménka · PWA 0.22.0</small></section>`
}

function profiles(){
  sheet('Vybrat profil',data.profiles.map(p=>btn(data.profiles.some(q=>q.id!==p.id&&q.name===p.name)?p.name+' · '+data.marks.filter(m=>m.profile===p.id).length+' zn. · '+p.id.slice(0,4):p.name,'choose','user',p.id===active?'primary wide':'soft wide',p.id)).join('')+
    btn('Upravit aktuální profil','editProfile','edit','plain wide')+
    btn('Přidat profil','newProfile','plus','soft wide'))
}
function editProfile(p){
  sheet(p?'Upravit profil':'Nový profil',`<label>Jméno nebo přezdívka<input name="name" required maxlength="45" value="${esc(p?.name)}"></label>${submit('Uložit')}${p&&data.profiles.length>1?btn('Smazat profil','delProfile','','danger wide'):''}`,f=>{
    const name=f.get('name').trim()
    if(!name||data.profiles.some(v=>v.id!==p?.id&&v.name.toLowerCase()===name.toLowerCase()))throw new Error('Zadejte jiné jméno.')
    const entry={id:p?.id||id(),name}
    return commit({...data,profiles:[...data.profiles.filter(v=>v!==p),entry]},()=>{active=entry.id;selected=null;page=0})
  })
}
function pointAt(e,el){
  const r=el.getBoundingClientRect()
  return {x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height}
}
function photoFields(p){
  return `<label>Datum pořízení<input type="date" name="date" required max="${today()}" value="${p?.date||today()}"></label>${note(p?.note)}`
}
function edit(m,draft,imported=false){
  let regional=m?.region||null, localSide=m?.regionSide||m?.side||(page===1?side:'front')
  let point=m?.point||null, face=m?.side||(page===1?side:'front')
  sheet(m?'Upravit znaménko':'Nové znaménko',`
    ${draft?`<div class="preview">${image(draft)}</div><label>Datum pořízení<input type="date" name="date" required max="${today()}" value="${draft.date}"></label>`:''}
    ${imported?'<label class="row"><input type="checkbox" required>Datum odpovídá pořízení snímku</label>':''}
    <label>Část těla<select name="area" required><option value="">Vyberte místo</option>${areas.map(a=>`<option value="${a}" ${a===(m?.area||(page===1?region:null))?'selected':''}>${areaTitle(a)}</option>`).join('')}</select></label>
    <label>Název<input name="name" maxlength="70" value="${esc(m?.name)}" placeholder="Doplní se podle místa"></label>
    <label>Slovní upřesnění<input name="location" value="${esc(m?.location)}" placeholder="Volitelné"></label>
    <section id="regionEditor"><h3>Poloha na těle</h3><select aria-label="Strana oblasti" id="localSide"><option value="front">Zepředu</option><option value="back">Zezadu</option></select>
    <div id="localMap"></div><button type="button" class="plain" id="unsetRegion">Vymazat bod</button></section>
    <details><summary>Celá postava</summary>
    <select aria-label="Strana těla" id="face"><option value="front">Zepředu</option><option value="back" ${face==='back'?'selected':''}>Zezadu</option></select>
    <p class="fine">Klepněte na místo znaménka.</p><div id="pin"></div>
    <button class="plain" id="unset" type="button">Odstranit bod</button></details>
    ${note(m?.note)}${submit('Uložit znaménko')}${m?btn('Smazat znaménko','delMark','','danger wide'):''}`,
    async f=>{
      const area=f.get('area')
      let i=1
      while(marks().some(v=>v.name===area+' '+i))i++
      const entry={...m,id:m?.id||id(),profile:active,name:f.get('name').trim()||area+' '+i,area,point,side:face,note:f.get('note').trim()}
      entry.location=f.get('location').trim()
      entry.region=regional;entry.regionSide=localSide
      if(draft) {draft.mark=entry.id;draft.date=f.get('date')}
      await commit({...data,marks:[entry,...data.marks.filter(v=>v!==m)],photos:draft?[...data.photos,draft]:data.photos},
        ()=>{selected=entry.id;tab='overview';justSaved=draft?.id})
    })
  const picker=$('select[name=area]'), facePicker=$('#localSide')
  function refresh(){
    $('#regionEditor').hidden=!picker.value
    if(picker.value==='Záda')localSide='back'
    facePicker.hidden=picker.value==='Záda'
    facePicker.value=localSide
    $('#localMap').innerHTML=regionMap(picker.value,localSide,[{region:regional,name:'Poloha'}])
  }
  picker.onchange=()=>{regional=null;localSide='front';refresh()}
  facePicker.onchange=()=>{regional=null;localSide=facePicker.value;refresh()}
  $('#localMap').onclick=e=>{const el=e.target.closest('.region');if(el){regional=pointAt(e,el);dirty=true;refresh()}}
  $('#unsetRegion').onclick=()=>{regional=null;dirty=true;refresh()}
  refresh()
  dirty=!!draft
  const pin=$('#pin')
  const redraw=()=>pin.innerHTML=map(face,point?[{point,name:'Poloha'}]:[])
  redraw()
  pin.onclick=e=>{const el=e.target.closest('.anatomy');if(el){dirty=true;point=pointAt(e,el);redraw()}}
  $('#face').onchange=e=>{face=e.target.value;point=null;redraw()}
  $('#unset').onclick=()=>{dirty=true;point=null;redraw()}
}
function source(){
  const last=photos()[0]
  sheet(selected?'Další fotka':'První fotka',`<small>${esc(profile().name)}${mark()?' · '+esc(mark().name):''}</small>
  ${last?`<div class="preview">${image(last)}<span>${date(last.date)}</span></div>`:''}
  <p>Foťte kolmo ke kůži. Chcete-li měřit, přiložte do stejné roviny pravítko.</p>
  ${btn(last?'Vyfotit s předlohou':'Vyfotit','camera','camera','primary wide')}
  <label class="picker">${icon('photo')}Vybrat z galerie<input id="gallery" type="file" accept="image/*"></label>
  ${selected?'':btn('Pokračovat bez fotografie','skip','','plain wide')}`)
  $('#gallery').onchange=safe(async e=>{
    const file=e.target.files[0]
    if(!file)return
    const token=e.target
    const url=URL.createObjectURL(file)
    try{
      const img=new Image()
      img.src=url
      await img.decode()
      if(token.isConnected) await prepare(img,true)
    } catch { if(token.isConnected)message('Soubor nelze otevřít. Zkuste JPEG nebo PNG.') }
    finally {URL.revokeObjectURL(url);token.value=''}
  })
}
async function camera(){
  const last=photos()[0]
  sheet('Fotoaparát',`<p class="fine">${esc(profile().name)} · ${esc(mark()?.name||'Nové znaménko')}</p>
    <div class="viewfinder"><div class="sensor"><video autoplay muted playsinline></video>${last?image(last):''}<div class="target"></div></div></div>
    ${last?`<label>Průhledná předloha · ${date(last.date)}<input type="range" min="0" max="90" value="35"></label>`:''}
    <small id="liveHint" aria-live="polite"></small><button id="snap" type="button" class="primary wide" disabled>${icon('camera')}Vyfotit</button>
    ${btn('Zpět k výběru fotografie','source','','plain wide')}`,null,'camera')
  const video=$('video')
  guide=video
  if(last) $('.camera input').oninput=e=>$('.viewfinder img').style.opacity=e.target.value/100
  try{
    const live=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1440}},audio:false})
    if(guide!==video){live.getTracks().forEach(t=>t.stop());return}
    stream=live
    video.srcObject=live
    await video.play()
    if(guide!==video)return
    const fit=()=>{
      if(guide!==video||!video.videoWidth)return
      const sensor=video.parentElement
      const ratio=video.videoWidth/video.videoHeight
      sensor.style.width=Math.min(sensor.parentElement.clientWidth,sensor.parentElement.clientHeight*ratio)+'px'
      sensor.style.aspectRatio=String(ratio)
    }
    fit()
    video.onresize=fit
    liveTimer=setInterval(()=>{if(guide===video&&video.readyState>=2)$('#liveHint').textContent=quality(video)},850)
    $('#snap').disabled=false
    $('#snap').onclick=safe(()=>prepare(video,false))
  } catch {
    if(guide===video){
      stop()
      message('Fotoaparát není dostupný. Zkontrolujte přístup v prohlížeči nebo se vraťte k výběru fotografie z galerie.')
    }
  }
}
function cardOption(scale){
  return scale?`<canvas class="cardcheck" aria-label="Nalezené rohy kartičky"></canvas>
    <p class="fine">Rámeček 30 × 20 mm · ${scale.ppm.toFixed(2)} px/mm. Ověřte všechny čtyři rohy na plném černém rámečku a stejnou rovinu s kůží.</p>
    <label class="row"><input type="checkbox" name="useCard">Rohy sedí, použít měřítko</label>`:''
}
async function prepare(input,imported){
  const canvas=document.createElement('canvas')
  const w=input.videoWidth||input.naturalWidth,h=input.videoHeight||input.naturalHeight
  const factor=Math.min(1,2400/Math.max(w,h))
  canvas.width=Math.round(w*factor); canvas.height=Math.round(h*factor)
  const ctx=canvas.getContext('2d')
  ctx.drawImage(input,0,0,canvas.width,canvas.height)
  const form=$('dialog form')
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.93))
  if(!form.isConnected)return
  if(!blob)throw new Error('Fotografii se nepodařilo načíst.')
  const p={id:id(),date:today(),mark:selected,created:Date.now(),blob,note:''}
  const scale=findCard(canvas)
  sheet('Kontrola fotografie',`${cardOption(scale)||`<div class="preview">${image(p)}</div><small>Kartička nebyla rozpoznána. Po uložení můžete použít pravítko.</small>`}
  <p class="fine">${quality(canvas)||"Zkontrolujte ostrost a světlo před uložením."}</p>
  ${imported?'<p class="fine">Zkontrolujte datum. U fotografie z galerie je předvyplněn dnešek.</p>':''}
  ${selected?photoFields(p):''}
  ${imported&&selected?'<label class="row"><input type="checkbox" required>Datum odpovídá pořízení snímku</label>':''}
  ${submit(selected?'Uložit fotografii':'Vybrat místo na těle')}
  ${btn('Vybrat jinou fotografii','source','','plain wide')}`, f=>{
    if(scale&&f.has('useCard'))p.scale=scale
    if(!selected)return edit(null,p,imported)
    p.date=f.get('date')
    p.note=f.get('note')
    const checking=inRound
    return commit({...data,photos:[...data.photos,p]},()=>{tab='overview';justSaved=p.id;if(checking)advance(p)})
  })
  if(scale)paintCorners($('.cardcheck'),canvas,scale)
  dirty=true
}
function photo(p){
  editing=p.id
  sheet('Fotografie',`<div class="preview">${image(p)}</div>
  <b>${p.measure||p.diameter?diameter(p):p.scale?'S měřítkem':'Bez měření'}</b>
  <div id="cardStatus"></div>
  ${p.scale?.method==='automaticCard'?'<label class="row"><input type="checkbox" name="removeCard">Odebrat kartičku i navázané měření</label>':''}
  ${btn(p.measure||p.diameter?'Upravit měření':'Změřit průměr','measure','ruler','soft wide',p.id)}
  ${photoFields(p)}${submit('Uložit změny')}${btn('Smazat fotografii','delPhoto','','danger wide',p.id)}`,
    f=>replacePhoto({...p,date:f.get('date'),note:f.get('note'),
      ...(f.has('removeCard')?{scale:null,focus:null,ends:null,diameter:null}:f.has('useCard')?{scale:candidate}:{})}))
  const img=$('dialog .preview img'),status=$('#cardStatus')
  let candidate
  if(!p.measure&&(!p.scale||p.scale.corners)){
    img.decode().then(()=>{
      if(!status.isConnected)return
      candidate=p.scale||findCard(img)
      if(!candidate)return
      status.innerHTML=p.scale?'<canvas class="cardcheck"></canvas><small>Uložené měřítko · '+candidate.ppm.toFixed(2)+' px/mm</small>':cardOption(candidate)
      paintCorners(status.querySelector('canvas'),img,candidate)
      img.parentElement.hidden=true
      if(!p.scale)status.querySelector('input').onchange=e=>{$('dialog [data-do=measure]').disabled=e.target.checked;message(e.target.checked?'Nejdřív uložte změny, pak změřte průměr.':'')}
    }).catch(()=>{})
  }

}
const replacePhoto = p=>commit({...data,photos:data.photos.map(v=>v.id===p.id?p:v)})
function compare(pid){
  const pics=photos()
  let last=pics[0]
  const choices=pics.slice(1)
  sheet('Porovnání',`<label>Starší snímek<select id="earlier">${choices.map((p,i)=>`<option value="${p.id}" ${pid===p.id?'selected':''}>${date(p.date)} · #${choices.length-i}</option>`).join('')}</select></label>
  <label>Novější snímek<select id="later">${pics.slice(0,-1).map((p,i)=>`<option value="${p.id}">${date(p.date)} · #${pics.length-i}</option>`).join('')}</select></label>
  <div class="tabs"><button class="on" type="button">Vedle sebe</button><button type="button">Překrytí</button><button type="button">Rozdíl</button></div>
  <button type="button" class="soft wide" id="register">Zarovnat</button>
  <div id="pair"></div><label id="blend" hidden>Krytí novější fotky<input type="range" value="50"></label>
  <p id="normalHint" class="fine">Pro automatický posun a natočení použijte Zarovnat. Originály se nezmění.</p><div id="aligned"></div>`,null,'large')
  const blend=$('#blend'), slider=$('#blend input'), pair=$('#pair')
  let mode=0
  const paint=()=>{
    last=byID($('#later').value)
    let earlier=byID($('#earlier').value)
    for(const option of $('#earlier').options)option.disabled=pics.indexOf(byID(option.value))<=pics.indexOf(last)
    if(pics.indexOf(earlier)<=pics.indexOf(last)){
      earlier=pics[pics.indexOf(last)+1]
      $('#earlier').value=earlier.id
    }
    const panel=$('#aligned')
    panel.replaceChildren()
    pair.hidden=mode>=2
    $('#normalHint').hidden=mode>=2
    if(mode>=2){
      const root=document.createElement('div')
      panel.append(root)
      const pics=[earlier,last]
      const imgs=pics.map(p=>{image(p);const img=new Image();img.src=urls.get(p.id);return img})
      alignmentUI(root,pics,imgs,mode===2)
      return
    }
    pair.innerHTML=[byID($('#earlier').value),last].map(p=>`<figure>${image(p)}<figcaption>${date(p.date)}<br>${p.measure||p.diameter?diameter(p):p.scale?'S měřítkem':'Bez měření'}</figcaption></figure>`).join('')
    slider.oninput()
  }
  slider.oninput=()=>pair.querySelector('figure:last-child img').style.opacity=blend.hidden?1:slider.value/100
  $('#later').onchange=$('#earlier').onchange=paint
  const tabs=modal.querySelectorAll('.tabs button')
  const modes=[...tabs,$('#register')]
  modes.forEach((b,i)=>b.onclick=()=>{
    mode=i;pair.classList.toggle('over',i===1);blend.hidden=i!==1
    modes.forEach(t=>t.classList.toggle('on',b===t))
    paint()
  })
  paint()
}
function diameter(p){
  if(!p.measure)return p.diameter.toLocaleString('cs-CZ',{maximumFractionDigits:2})+' mm'
  const {points:a,mm}=p.measure
  const d=i=>Math.hypot((a[i].x-a[i+1].x)*p.measure.ratio,a[i].y-a[i+1].y)
  return (mm*d(2)/d(0)).toLocaleString('cs-CZ',{maximumFractionDigits:2})+' mm'
}
function measure(p){
  if(editing===p.id&&$('dialog [name=date]')){
    const form=$('dialog form')
    if(!form.reportValidity())return
    const f=new FormData(form)
    p=photoDraft={...p,date:f.get('date'),note:f.get('note')}
  }
  const scaled=!!p.scale&&!p.measure, count=scaled?2:4
  let points=scaled?(p.ends?.slice()||[]):p.measure?.points.slice()||[]
  const mmValue=()=>Math.hypot((points[0].x-points[1].x)*img.naturalWidth,(points[0].y-points[1].y)*img.naturalHeight)/p.scale.ppm
  sheet('Ruční měření',`<label ${scaled?"hidden":""}>Délka úseku na pravítku (mm)<input type="number" step="any" min="0.1" max="1000" required value="${p.measure?.mm||10}"></label>
    <p id="step"></p><small>Bod posunete tažením. Podržte prst pro lupu.</small><canvas id="loupe" width="216" height="216" hidden></canvas><div id="measure">${image(p)}<svg viewBox="0 0 100 100" preserveAspectRatio="none"></svg></div>
    <div class="row"><button id="undo" type="button" class="soft">Krok zpět</button><button type="button" class="plain" id="reset">Začít znovu</button></div>
    <p class="fine">${scaled?'Uložené měřítko · '+p.scale.ppm.toFixed(2)+' px/mm.':'Použijte jen snímek s pravítkem ve stejné rovině.'} Měření je orientační.</p>
    ${submit('Uložit měření')}${p.measure||p.diameter?btn('Odstranit měření','unmeasure','','danger wide',p.id):''}`,()=>{
    if(points.length!==count)return
    if(scaled)return replacePhoto({...p,ends:points,diameter:mmValue(),focus:{x:(points[0].x+points[1].x)/2,y:(points[0].y+points[1].y)/2}})
    return replacePhoto({...p,measure:result(),scale:null,focus:null,ends:null,diameter:null})
  },'large')
  const area=$('#measure'),img=$('#measure img'),mm=$('dialog input')
  const result=()=>({points,mm:Number(mm.value),ratio:img.naturalWidth/img.naturalHeight})
  function draw(){
    const instructions=['Označte začátek úseku pravítka.','Označte konec úseku pravítka.','Označte první okraj znaménka.','Označte protilehlý okraj znaménka.']
    $('#step').textContent=points.length<count?instructions[points.length+4-count]:scaled?(img.naturalWidth?'Průměr ≈ '+mmValue().toFixed(2)+' mm':'Načítám…'):mm.checkValidity()?'Průměr ≈ '+diameter({measure:result()}):'Zkontrolujte délku úseku.'
    $('#measure svg').innerHTML=points.map(({x,y},i)=>{
      const color=!scaled&&i<2?'#7df6ff':'#ffce55'
      return (i%2?`<line x1="${points[i-1].x*100}" y1="${points[i-1].y*100}" x2="${x*100}" y2="${y*100}" stroke="${color}" stroke-width=".7"/>`:'')+
      `<circle cx="${x*100}" cy="${y*100}" r="1.25" fill="${color}" stroke="#122" stroke-width=".3"/>`
    }).join('')
    $('dialog button[type=submit]').disabled=points.length!==count||!img.naturalWidth
  }
  const lens=$('#loupe')
  img.draggable=false
  area.oncontextmenu=e=>e.preventDefault()
  let dragging=null,start=null
  function move(e){
    if(dragging==null||e.pointerId!==start.id)return
    const pt=pointAt(e,img)
    pt.x=Math.max(0,Math.min(1,pt.x));pt.y=Math.max(0,Math.min(1,pt.y))
    const other=points[dragging^1]
    if(other&&Math.hypot(pt.x-other.x,pt.y-other.y)<.003)return
    points[dragging]=pt;dirty=true;draw()
    lens.hidden=false
    lens.style.left=e.clientX<innerWidth/2?'auto':'10px'
    lens.style.right=e.clientX<innerWidth/2?'10px':'auto'
    const ctx=lens.getContext('2d'),size=img.naturalWidth*36/img.clientWidth
    ctx.fillStyle='#132620';ctx.fillRect(0,0,216,216)
    ctx.drawImage(img,pt.x*img.naturalWidth-size/2,pt.y*img.naturalHeight-size/2,size,size,0,0,216,216)
    ctx.fillStyle='#ffcf43';ctx.fillRect(107,80,2,56);ctx.fillRect(80,107,56,2)
  }
  area.onpointerdown=e=>{
    if(!e.isPrimary||!img.naturalWidth)return
    e.preventDefault()
    const pt=pointAt(e,img)
    const near=points.findIndex(q=>Math.hypot((q.x-pt.x)*img.clientWidth,(q.y-pt.y)*img.clientHeight)<13)
    dragging=near>=0&&points.length===count?near:points.length
    if(dragging===count){dragging=null;return}
    start={id:e.pointerId,points:points.slice()}
    area.setPointerCapture(e.pointerId);move(e)
  }
  area.onpointermove=move
  area.onpointerup=area.onpointercancel=e=>{
    if(!start||e.pointerId!==start.id)return
    if(e.type==='pointercancel'){points=start.points;draw()}
    lens.hidden=true;dragging=null;start=null
  }
  $('#undo').onclick=()=>{points.pop();dirty=true;draw()}
  $('#reset').onclick=()=>{points=[];dirty=true;draw()}
  img.onload=mm.oninput=draw
  draw()
}

function erase(kind,pid){
  const group=kind==='profile'?marks():kind==='mark'?[mark()]:[]
  const removed=data.photos.filter(p=>kind==='photo'?p.id===pid:group.some(m=>m.id===p.mark))
  const profiles=kind==='profile'?data.profiles.filter(p=>p.id!==active):data.profiles
  if(!profiles.length)return
  sheet('Potvrdit smazání',`<p>${esc(kind==='profile'?profile().name:kind==='mark'?mark().name:date(byID(pid).date))}</p>
  <p>Znaménka: ${group.length} · Fotografie: ${removed.length}. Smazání nelze vrátit.</p>
  ${btn('Zrušit','close','','soft wide')}<button class="danger wide" type="submit">Smazat</button>`,()=>
    commit({profiles,results:(data.results||[]).filter(r=>!group.some(m=>m.id===r.mark)&&!removed.some(p=>r.values.some(v=>v.id===p.id))),visits:data.visits.filter(v=>!group.some(m=>m.id===v.mark)),overviews:data.overviews.filter(p=>kind!=='profile'||p.profile!==active),marks:data.marks.filter(m=>!group.includes(m)),photos:data.photos.filter(p=>!removed.includes(p))},
      ()=>{if(kind==='profile')active=profiles[0].id;if(kind!=='photo')selected=null;tab='overview'},'Smazáno'))
}
function subset(data,id){
  if(!id)return {...data,partial:false}
  const profiles=data.profiles.filter(p=>p.id===id)
  const marks=data.marks.filter(m=>m.profile===id), ids=new Set(marks.map(m=>m.id))
  if(!profiles.length)throw Error('Profil nebyl nalezen.')
  return {profiles,marks,partial:true,results:(data.results||[]).filter(r=>ids.has(r.mark)),visits:data.visits.filter(v=>ids.has(v.mark)),overviews:data.overviews.filter(p=>p.profile===id),photos:data.photos.filter(p=>ids.has(p.mark))}
}
function differences(incoming){
  const diff=[]
  const canonical=v=>v==null?null:typeof v==='object'?
    Object.fromEntries(Object.keys(v).sort().filter(k=>v[k]!=null).map(k=>[k,canonical(v[k])])):v
  const fields={name:'Název',area:'Část těla',note:'Poznámka',side:'Strana',location:'Umístění',regionSide:'Strana detailu',region:'Poloha v detailu',point:'Mapa',symptoms:'Příznaky',date:'Datum',diameter:'Průměr (mm)',scale:'Měřítko',measure:'Ruční měření',focus:'Střed',ends:'Okraje'}
  function show(k,v){
    if(v==null)return '—'
    if(k==='symptoms')return symptomText(v)+(Number.isFinite(v.firstNoticedAt)?' · '+new Date((v.firstNoticedAt+978307200)*1000).toLocaleDateString('cs-CZ'):'')
    if(k==='measure')return diameter({measure:v})+' · '+v.points.map(p=>show('point',p)).join(' / ')
    if(k==='scale')return v.method+' · '+v.ppm.toFixed(3)+' px/mm'+(v.a?' · '+show('point',v.a):'')+(v.b?' → '+show('point',v.b):'')
    if(k==='ends')return v.map(p=>show('point',p)).join(' / ')
    if(typeof v==='object')return [v.x,v.y].map(n=>Number(n).toFixed(4)).join(', ')
    return String(v)
  }
  for(const key of ['profiles','marks','photos']){
    const local=new Map(data[key].map(v=>[v.id,v]))
    for(const entry of incoming[key]){
      const old=local.get(entry.id)
      if(!old)continue
      const changes=Object.keys(fields).filter(k=>JSON.stringify(canonical(old[k]))!==JSON.stringify(canonical(entry[k])))
      if(!changes.length)continue
      const name=entry.name||incoming.marks.find(m=>m.id===entry.mark)?.name+' · '+entry.date
      diff.push(`<details class="change"><summary>${esc(name)} · ${entry.id.slice(0,4)}</summary>
      ${changes.map(k=>`<div><b>${fields[k]}</b><p>Zde · ${esc(show(k,old[k]))}</p><p>V souboru · ${esc(show(k,entry[k]))}</p></div>`).join('')}
      <label class="row"><input type="checkbox" name="take" value="${entry.id}">Použít záznam ze souboru</label></details>`)
    }
  }
  return diff
}
function archive(importing,merge=false){
  sheet(merge?'Sloučit deníky ze souboru':importing?'Obnovit zálohu':'Šifrovaná záloha',
    (importing?'<label>Soubor .znam<input name="file" type="file" required></label>':'<p>Zvolte dlouhé heslo. Bez něj nebude možné obnovit údaje žádného profilu.</p>')+
    (importing?'':`<label>Rozsah exportu<select name="scope"><option value="">Všechny profily</option>${data.profiles.map(v=>`<option value="${v.id}">${esc(v.name)} · ${v.id.slice(0,4)}</option>`).join('')}</select></label>`)+
    `<label>Heslo<input name="pw" autocomplete="off" type="password" minlength="12" placeholder="Alespoň 12 znaků" required></label>
    ${importing?'':'<label>Potvrzení hesla<input name="again" type="password" autocomplete="off" required></label>'}
    ${submit(importing?'Zkontrolovat zálohu':'Vytvořit soubor')}`,async f=>{
      const pw=f.get('pw')
      if(importing){
        const next=await restore(f.get('file'),pw)
        if(!merge&&next.partial)throw Error('Soubor obsahuje výběr profilu. Použijte Sloučit se souborem .znam místo úplné obnovy.')
        if(merge){
          const counts=['profiles','marks','photos'].map(k=>{
            const ids=new Set(data[k].map(v=>v.id))
            return next[k].filter(v=>!ids.has(v.id)).length
          })
          const changes=differences(next)
          const extras=`Přehledové fotografie · ${next.overviews.length}<br>Vyšetření · ${next.visits.length}<br>U těchto položek se přidají jen nové záznamy.`
          const when=next.exportedAt
          sheet('Kontrola importu',`<p>Nové profily · ${counts[0]}<br>Nová znaménka · ${counts[1]}<br>Nové fotografie · ${counts[2]}<br>${extras}</p>
          <p>${when?'Export · '+new Date(when).toLocaleString('cs-CZ'):'Starší formát bez data exportu'}</p>
          ${when&&when<Math.max(get('lastIncomingDate')||0,get('exportStarted')||0)?'<strong>Soubor je starší než poslední přenos.</strong>':''}
          <label>Po importu otevřít<select name="profile">${next.profiles.map(v=>`<option value="${v.id}">${esc(v.name)} · ${v.id.slice(0,4)}</option>`).join('')}<option value="${active}">Ponechat aktivní profil</option></select></label>
          <h3>Rozdílné záznamy · ${changes.length}</h3>
          <small>Nové položky se přidají. Zaškrtnutím přepíšete celý odpovídající záznam ze souboru. Jinak zůstane místní verze.</small>
          ${changes.join('')}${submit('Sloučit deníky')}`,async form=>{
            const merged=await combine(data,next,new Set(form.getAll('take')))
            await commit(merged,()=>{put("import",Date.now());put("lastIncomingDate",Math.max(get("lastIncomingDate")||0,next.exportedAt||0));active=form.get("profile");page=0;selected=null;filter="";tasks=false;position=0},'Import dokončen')
          })
          return
        }
        sheet('Nahradit celý deník?',`<p>Profily: ${next.profiles.length} · Znaménka: ${next.marks.length} · Fotografie: ${next.photos.length}</p>
        <p>Obnovení smaže všechny současné záznamy včetně ostatních profilů. Tento krok nelze vrátit.</p>
        ${btn('Zrušit','close','','soft wide')}<button type="submit" class="danger wide">Nahradit data</button>`,
          ()=>commit(next,()=>{put("import",Date.now());put("lastIncomingDate",Math.max(get("lastIncomingDate")||0,next.exportedAt||0));active=next.profiles[0].id;page=0;selected=null;filter="";tasks=false;position=0},'Záloha obnovena'))
      } else {
        if(pw!==f.get('again'))throw new Error('Hesla se neshodují.')
        const started=Date.now()
        const url=URL.createObjectURL(await backup(subset(data,f.get('scope')),pw))
        sheet('Záloha je připravena',`<p>Uložte soubor na bezpečné místo mimo prohlížeč.</p><a class="primary wide" download="znamenka-${today()}.znam" href="${url}">Stáhnout zálohu</a>`)
        $('dialog a[download]').onclick=()=>{put('download',Date.now());put('exportStarted',started);put('subset',!!f.get('scope'));settings()}
        modal.addEventListener('close',()=>setTimeout(()=>URL.revokeObjectURL(url),2000),{once:true})
      }
    })
}
function calendar(){
  const target=dueDate(mark())
  if(!target)return
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Znamenka//CZ','BEGIN:VEVENT',
    'UID:'+id()+'@local','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z',
    'DTSTART:'+target.replaceAll('-','')+'T180000','DURATION:PT15M','SUMMARY:Soukromá připomínka',
    'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Soukromá připomínka','TRIGGER:-PT15M','END:VALARM','END:VEVENT','END:VCALENDAR','']
  const url=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar;charset=utf-8'}))
  sheet('Připomínka',`<p>${date(target)} · 18.00 · upozornění 15 minut předem</p>
  <p>Soubor obsahuje jediný termín bez jména, fotografie a názvu znaménka. Otevřete jej v kalendáři a potvrďte přidání. Změny plánu se do kalendáře nepřenášejí.</p>
  <a class="primary wide" download="termin.ics" href="${url}">Stáhnout termín (.ics)</a>`)
  modal.addEventListener('close',()=>setTimeout(()=>URL.revokeObjectURL(url),2000),{once:true})
}
const actions={
  removeResult:key=>{if(confirm('Smazat výsledek?'))return commit({...data,results:data.results.filter(r=>r.id!==key)})},
  saveResult:()=>{const values=$('#deltas')?.snapshot;if(values?.length===3)return commit({...data,results:[{id:id(),mark:selected,created:Date.now(),values},...(data.results||[])]})},
  calendar,clinical,visit,report,printReport,widePhoto,viewWide,symptoms:symptomEditor,
  eraseVisit:key=>removeExtra('visits',key),eraseWide:key=>removeExtra('overviews',key),
  regions:()=>{whole=false;region=null;render()},whole:()=>{whole=true;region=null;render()},
  region:key=>{region=areas[Number(key)];side=region==='Záda'?'back':'front';position=0;render()},
  close:abandon,plan:planEditor,round,roundShot:()=>{inRound=true;source()},
  skipRound:()=>{advance();round()},pause:()=>{close();selected=null;render()},
  finish:()=>{put('round:'+active,null);close();selected=null;render()},
  tasks:()=>{position=0;tasks=true;render()},all:()=>{position=0;tasks=false;render()},
  home:()=>{if(!selected)region=null;justSaved=null;selected=null;render()},route:i=>{position=0;region=null;page=Number(i);selected=null;render()},
  profile:profiles,choose:key=>{close();selected=null;active=key;page=0;render()},
  editProfile:()=>editProfile(profile()),newProfile:()=>editProfile(null),delProfile:()=>erase('profile'),
  side:s=>{side=s;render()},add:source,source,skip:()=>edit(null),camera,
  quick:key=>{position=window.scrollY;selected=key;tab='overview';render();source()},
  detail:key=>{justSaved=null;position=window.scrollY;selected=key;tab='overview';render()},
  tab:t=>{tab=t;render();main.querySelector('.tabs').scrollIntoView({block:'start'})},
  edit:()=>edit(mark()),delMark:()=>erase('mark'),delPhoto:key=>erase('photo',key),
  photo:key=>photo(byID(key)),compare,measure:key=>measure(byID(key)),
  unmeasure:key=>replacePhoto({...(photoDraft||byID(key)),measure:null,ends:null,diameter:null}),
  backup:()=>archive(false),restore:()=>archive(true),merge:()=>archive(true,true)
}
document.addEventListener('click',safe(async e=>{
  const button=e.target.closest('button[data-do]')
  if(button&&dirty&&['source','delMark','delPhoto'].includes(button.dataset.do)&&!confirm('Zahodit rozpracované změny?'))return
  if(button&&!busy)await actions[button.dataset.do]?.(button.dataset.id)
}))
modal.addEventListener('input',e=>{if(e.target.type!=='range'&&e.target.type!=='file'&&e.target.type!=='password')dirty=true})
modal.addEventListener('cancel',e=>{e.preventDefault();if(!busy)abandon()})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&guide)close();if(!document.hidden&&!modal.open&&!selected&&page===0){position=window.scrollY;render()}})
window.addEventListener('pagehide',stop)
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>message('Offline režim se nepodařilo připravit.'))
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if($('#offline'))$('#offline').textContent='Aplikace je připravena offline.'})
}
try {
  if(!isSecureContext)throw new Error('Deník vyžaduje HTTPS nebo localhost.')
  data=await read()
  active=data.profiles.find(v=>v.id===get('active'))?.id||data.profiles[0].id
  render()
} catch(e){
  main.innerHTML='<h1>Deník nelze otevřít</h1><p>Zkontrolujte zabezpečené připojení a oprávnění k ukládání dat.</p>'
  console.error(e)
}
