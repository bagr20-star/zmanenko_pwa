// One atomic snapshot. Blob bodies are not decoded by IndexedDB reads.
const scope = new URL('./', location.href).pathname
let db, revision = 0
export const id = () => crypto.randomUUID()
export function read() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('znamenka:' + scope, 1)
    req.onupgradeneeded = () => req.result.createObjectStore('journal')
    req.onerror = () => reject(req.error)
    req.onsuccess = () => {
      db = req.result
      const record = db.transaction('journal').objectStore('journal').get('data')
      record.onerror = () => reject(record.error)
      record.onsuccess = () => {
        revision = record.result?.revision || 0
        resolve({results:[],overviews:[],visits:[],...(record.result?.data || {profiles:[{id:id(),name:'Já'}],marks:[],photos:[]})})
      }
    }
  })
}
export function write(data) {
  return new Promise((resolve,reject) => {
    const tx = db.transaction('journal','readwrite')
    const store = tx.objectStore('journal')
    const req = store.get('data')
    let conflict = false
    req.onsuccess = () => {
      if ((req.result?.revision || 0) !== revision) {
        conflict = true
        tx.abort()
        return
      }
      store.put({revision:revision+1,data},'data')
    }
    tx.oncomplete = () => { revision++; resolve() }
    tx.onabort = () => reject(new Error(conflict
      ? 'Deník se změnil v jiném okně. Obnovte stránku a zkuste to znovu.'
      : 'Uložení selhalo. Zkontrolujte volné místo a oprávnění prohlížeče.'))
  })
}

const utf8 = new TextEncoder()
const magic = utf8.encode('ZNAME01')
async function key(password, salt) {
  const raw = await crypto.subtle.importKey('raw',utf8.encode(password),'PBKDF2',false,['deriveKey'])
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},raw,
    {name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
const asURL = blob => new Promise((resolve,reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(reader.result)
  reader.onerror = () => reject(reader.error)
  reader.readAsDataURL(blob)
})
export async function backup(data,password) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  if([...data.photos,...(data.overviews||[])].reduce((n,p)=>n+p.blob.size,0)>75000000) throw new Error('Soubor překročí limit 100 MB.')
  const photos = []
  for (const p of data.photos) photos.push({...p,blob:await asURL(p.blob)})
  const overviews=[]
  for(const p of data.overviews||[])overviews.push({...p,blob:await asURL(p.blob)})
  const bytes = utf8.encode(JSON.stringify({profiles:data.profiles,marks:data.marks,photos,overviews,visits:data.visits||[],results:data.results||[],partial:data.partial===true,exportedAt:Date.now()}))
  if(bytes.length+51>100000000)throw new Error('Soubor překročí limit 100 MB.')
  const cipher = await crypto.subtle.encrypt({name:'AES-GCM',iv}, await key(password,salt), bytes)
  return new Blob([magic,salt,iv,cipher],{type:'application/octet-stream'})
}
export async function restore(file,password) {
  if(file.size>100000000)throw new Error('Soubor překračuje limit 100 MB.')
  const buffer = new Uint8Array(await file.arrayBuffer())
  if (!magic.every((v,i)=>buffer[i]===v)) throw new Error('Zvolte zálohu Znaménka PWA (.znam).')
  let data
  try {
    const aes = await key(password,buffer.slice(7,23))
    const bytes = await crypto.subtle.decrypt({name:'AES-GCM',iv:buffer.slice(23,35)},aes,buffer.subarray(35))
    data = JSON.parse(new TextDecoder().decode(bytes))
  } catch { throw new Error('Nesprávné heslo nebo poškozená záloha.') }
  const check = ok => { if (!ok) throw new Error('Neplatná struktura zálohy.') }
  const str = s => typeof s === 'string'
  const ids = new Set()
  const claim = obj => {
    check(str(obj.id))
    obj.id=obj.id.toLowerCase()
    check(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(obj.id) && !ids.has(obj.id))
    ids.add(obj.id)
  }
  check([data.profiles,data.marks,data.photos].every(Array.isArray) && data.profiles.length)
  for (const p of data.profiles) { claim(p); check(str(p.name)) }
  const range = a => Number.isFinite(a) && a>=0 && a<=1
  for (const m of data.marks) {
    claim(m)
    m.profile=m.profile.toLowerCase()
    if(m.location!=null)check(str(m.location))
    if(m.regionSide!=null)check(["front","back"].includes(m.regionSide))
    if(m.region)check(range(m.region.x)&&range(m.region.y))
    check(data.profiles.some(p=>p.id===m.profile) && [m.name,m.area,m.note].every(str))
    check(['front','back'].includes(m.side) && (!m.point || (range(m.point.x) && range(m.point.y))))
  }
  data.overviews??=[]
  data.visits??=[]
  check(Array.isArray(data.overviews)&&Array.isArray(data.visits))
  const day=d=>str(d)&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00Z'))&&new Date(d+'T12:00Z').toISOString().slice(0,10)===d
  const allowed=['notSpecified','benign','monitor','dermoscopyFollowUp','biopsyRecommended','removed','pathologyBenign','pathologyAtypical','pathologyMalignant','inconclusive','other']
  for(const v of data.visits){
    claim(v)
    v.mark=v.mark.toLowerCase()
    check(data.marks.some(m=>m.id===v.mark)&&day(v.date)&&allowed.includes(v.conclusion)&&[v.note,v.specialty,v.dermoscopy,v.pathology].every(str))
  }
  for(const p of [...data.photos,...data.overviews]){
    claim(p)
    const wide=data.overviews.includes(p)
    if(wide){
      p.profile=p.profile.toLowerCase()
      check(data.profiles.some(v=>v.id===p.profile)&&['front','back'].includes(p.side)&&str(p.area)&&day(p.date))
    }else p.mark=p.mark.toLowerCase()
    const point=v=>v&&range(v.x)&&range(v.y)
    if(p.ends)check(Array.isArray(p.ends)&&p.ends.length===2&&p.ends.every(point))
    if(p.scale){
      if(p.scale.a)check(point(p.scale.a))
      if(p.scale.b)check(point(p.scale.b))
      if(p.scale.corners)check(['topLeft','topRight','bottomRight','bottomLeft'].every(k=>point(p.scale.corners[k])))
    }
    if(p.focus)check(range(p.focus.x)&&range(p.focus.y))
    if(p.diameter!=null)check(Number.isFinite(p.diameter)&&p.diameter>0)
    if(p.scale)check(Number.isFinite(p.scale.ppm)&&p.scale.ppm>0&&['knownLength','automaticCard','ruler'].includes(p.scale.method))
    check(!isNaN(Date.parse(p.date+'T12:00Z')) && new Date(p.date+'T12:00Z').toISOString().slice(0,10)===p.date)
    check((wide||data.marks.some(m=>m.id===p.mark)) && /^\d{4}-\d\d-\d\d$/.test(p.date) &&
      Number.isFinite(p.created) && str(p.note) && str(p.blob) && p.blob.startsWith('data:image/jpeg;base64,'))
    if (p.measure) check(Number.isFinite(p.measure.mm) && p.measure.mm>0 &&
      Array.isArray(p.measure.points) && p.measure.points.length===4 &&
      p.measure.points.every(v=>range(v.x)&&range(v.y)))
    const raw = atob(p.blob.split(',')[1])
    check(raw.charCodeAt(0)===255 && raw.charCodeAt(1)===216)
    p.blob = new Blob([Uint8Array.from(raw,c=>c.charCodeAt(0))],{type:'image/jpeg'})
    const image = new Image()
    image.src = URL.createObjectURL(p.blob)
    try {
      await image.decode()
      check(image.naturalWidth*image.naturalHeight<=24000000)
      if (p.measure) {
        const {points,mm}=p.measure
        check(mm>=0.1 && mm<=1000 && image.naturalWidth>0 && image.naturalHeight>0)
        p.measure.ratio=image.naturalWidth/image.naturalHeight
        for(const i of [0,2])check(Math.hypot(points[i].x-points[i+1].x,points[i].y-points[i+1].y)>=0.003)
      }
    } finally { URL.revokeObjectURL(image.src) }
  }
  data.results??=[]
  check(Array.isArray(data.results))
  for(const item of data.results){
    claim(item)
    check(Number.isFinite(item.created)&&data.marks.some(m=>m.id===item.mark)&&Array.isArray(item.values)&&item.values.length===3)
    for(const row of item.values)check(day(row.day)&&Number.isFinite(row.area)&&row.area>0&&data.photos.some(p=>p.id===row.id&&p.mark===item.mark))
  }
  if(data.exportedAt!=null)check(Number.isFinite(data.exportedAt)&&data.exportedAt>=0&&data.exportedAt<=253402300799999)
  return {profiles:data.profiles,marks:data.marks,photos:data.photos,results:data.results,overviews:data.overviews,visits:data.visits,exportedAt:data.exportedAt,partial:data.partial===true}
}

export async function combine(local, incoming, update=false) {
  const conflicts = () => { throw new Error('Konflikt ID nebo obsahu fotografie. Deník se nezměnil.') }
  local={overviews:[],visits:[],results:[],...local}
  incoming={overviews:[],visits:[],results:[],...incoming}
  const combined = {}
  const types=new Map()
  for(const key of ['profiles','marks','photos','overviews','visits','results']){
    for(const entry of [...local[key],...incoming[key]]){
      if(types.has(entry.id)&&types.get(entry.id)!==key)conflicts()
      types.set(entry.id,key)
    }
  }
  for(const key of ['profiles','marks','photos','overviews','visits','results']){
    const rows = new Map(local[key].map(v=>[v.id,v]))
    for(const entry of incoming[key]){
      const old=rows.get(entry.id)
      if(old){
        if(old.profile!==entry.profile || old.mark!==entry.mark) conflicts()
        if(key==='photos'||key==='overviews'){
          if(old.blob.size!==entry.blob.size)conflicts()
          const a=new Uint8Array(await old.blob.arrayBuffer()), b=new Uint8Array(await entry.blob.arrayBuffer())
          if(a.some((x,i)=>x!==b[i]))conflicts()
        }
        if(key==="visits"||key==="overviews")continue
        if(update!==true&&!(update instanceof Set&&update.has(entry.id)))continue
      }
      rows.set(entry.id,entry)
    }
    combined[key]=[...rows.values()]
  }
  return combined
}
