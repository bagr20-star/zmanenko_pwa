// Measurements entered by the user and estimates from the image are kept separate.
const fmt = (n,k=2)=>n.toLocaleString('cs-CZ',{maximumFractionDigits:k})
const signed = (n,k=2)=>(n>0?'+':'')+fmt(n,k)
const date = d=>new Date(d+'T12:00').toLocaleDateString('cs-CZ')
const distance = (a,b,w,h)=>Math.hypot((a.x-b.x)*w,(a.y-b.y)*h)

export function diameterMM(p){
  if(!p.measure)return p.diameter??null
  const {points:[a,b,c,d],mm,ratio}=p.measure
  return mm*distance(c,d,ratio,1)/distance(a,b,ratio,1)
}

export function series(list){
  const days = new Map()
  for(const p of list){
    const value=diameterMM(p)
    if(!Number.isFinite(value)||value<=0)continue
    const old=days.get(p.date)
    if(!old||p.created>old.p.created) days.set(p.date,{p,value})
  }
  return [...days.values()].sort((a,b)=>a.p.date.localeCompare(b.p.date))
}

export function graph(rows){
  const first=rows[0],last=rows.at(-1),prev=rows.at(-2)
  const day=r=>Date.parse(r.p.date)
  const high=Math.max(...rows.map(r=>r.value))*1.12
  const points=rows.map(r=>[16+288*(day(r)-day(first))/(day(last)-day(first)),112-100*r.value/high])
  const delta=r=>`${signed(last.value-r.value)} mm (${signed(100*(last.value/r.value-1),1)} %)`
  return `<div class="trend"><small>Poslední měření · ${date(last.p.date)}</small>
    <strong>${fmt(last.value)} mm</strong>
    <p>${Math.abs(last.value-prev.value)<0.005?'Po zaokrouhlení stejný průměr jako':(last.value>prev.value?'O '+fmt(last.value-prev.value)+' mm více než':'O '+fmt(prev.value-last.value)+' mm méně než')} ${date(prev.p.date)}.</p>
    <svg viewBox="0 0 320 128" role="img" aria-label="Průměr od ${fmt(first.value)} do ${fmt(last.value)} mm">
      <path d="M16 12H304M16 62H304M16 112H304" stroke="#bfd8d1" stroke-width="1" />
      <polyline points="${points.map(v=>v.join(',')).join(' ')}" fill="none" stroke="#176354" stroke-width="3"/>
      ${points.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="4" fill="white" stroke="#176354" stroke-width="2"/>`).join('')}
    </svg>
    <div class="bar"><small>${date(first.p.date)}</small><small>${date(last.p.date)}</small></div></div>
    <div class="bar"><span>Od prvního měření</span><b>${delta(first)}</b></div>
    ${rows.length>2?`<div class="bar"><span>Od minulého měření</span><b>${delta(prev)}</b></div>`:''}
    <details><summary>Hodnoty po dnech</summary>${rows.map(r=>`<p class="bar"><span>${date(r.p.date)}</span><b>${fmt(r.value)} mm</b></p>`).join('')}</details>`
}

// Seeded dark component in a local window. Never infer a physical scale from image content.
export function segment({data,width:w,height:h},seed,ppm){
  const rgb=i=>0.2126*data[i*4]+0.7152*data[4*i+1]+0.0722*data[4*i+2]
  const x=Math.min(w-1,Math.round(seed.x*w)),y=Math.min(h-1,Math.round(seed.y*h))
  const radius=Math.floor(Math.min(w,h)*0.38)
  const fail=reason=>({reason})
  if(radius<24)return fail('Snímek je příliš malý.')
  const base=[],outer=[]
  let clipped=0,total=0
  for(let j=Math.max(0,y-radius);j<=Math.min(h-1,y+radius);j+=2){
    for(let i=Math.max(0,x-radius);i<=Math.min(w-1,x+radius);i+=2){
      const d=Math.hypot(i-x,j-y)/radius
      if(d>1)continue
      const l=rgb(j*w+i)
      total++
      if(l<6||l>249)clipped++
      if(d<0.055)base.push(l)
      if(d>.76)outer.push(l)
    }
  }
  if(!outer.length||!base.length||clipped/total>.25)return fail('Příliš mnoho světlých nebo tmavých pixelů. Zkontrolujte osvětlení.')
  const median=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)]
  const center=median(base),background=median(outer)
  if(background-center<16)return fail('Střed se málo liší od okolí. Klepněte na tmavší střed nebo změňte snímek.')
  const limit=(center+background)/2
  if(rgb(y*w+x)>limit)return fail('Zvolený bod není uvnitř tmavší oblasti.')
  const mask=new Uint8Array(w*h),queue=new Int32Array(w*h)
  queue[0]=y*w+x
  mask[queue[0]]=1
  let count=1,sx=0,sy=0,light=0,light2=0
  for(let n=0;n<count;n++){
    const i=queue[n],u=i%w,v=Math.floor(i/w)
    if(!u||!v||u===w-1||v===h-1||Math.hypot(u-x,v-y)>=radius)
      return fail('Obrys zasahuje za okraj výřezu. Zvolte jiný střed nebo vzdálenější záběr.')
    sx+=u;sy+=v
    const l=rgb(i)
    light+=l;light2+=l*l
    for(const k of [i-1,i+1,i-w,i+w]){
      if(!mask[k]&&rgb(k)<=limit){mask[k]=1;queue[count++]=k}
    }
  }
  if(count<80)return fail('Oblast má příliš málo obrazových bodů.')
  const cx=sx/count,cy=sy/count,edge=[]
  let unmatched=0,gradient=0
  for(let n=0;n<count;n++){
    const i=queue[n],u=i%w,v=Math.floor(i/w)
    const a=Math.round(2*cx-u),b=Math.round(2*cy-v)
    if(a<0||b<0||a>=w||b>=h||!mask[b*w+a])unmatched++
    const outside=[i-1,i+1,i-w,i+w].filter(k=>!mask[k])
    if(outside.length){
      edge.push(i)
      gradient+=Math.max(...outside.map(k=>rgb(k)-rgb(i)))
    }
  }
  if(!edge.length||gradient/edge.length<4)return fail('Okraj není dostatečně ostrý. Zkontrolujte zaostření.')
  return {edge,area:ppm?count/(ppm*ppm):null,asymmetry:100*unmatched/count,
    variation:Math.sqrt(Math.max(0,light2/count-(light/count)**2)),contrast:background-center}
}

async function inspect(p,card,onResult=()=>{}){
  const url=URL.createObjectURL(p.blob)
  const img=new Image()
  try{
    img.src=url
    await img.decode()
    if(!card.isConnected)return
    const canvas=card.querySelector('canvas'),out=card.querySelector('.metrics')
    const ratio=Math.min(1,768/Math.max(img.naturalWidth,img.naturalHeight))
    const w=canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio))
    const h=canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio))
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    ctx.drawImage(img,0,0,w,h)
    const pixels=ctx.getImageData(0,0,w,h)
    const pts=p.measure?.points
    const ppm=pts?distance(pts[0],pts[1],w,h)/p.measure.mm:p.scale?.ppm*ratio
    let seed=pts?{x:(pts[2].x+pts[3].x)/2,y:(pts[2].y+pts[3].y)/2}:p.focus||{x:.5,y:.5}
    function draw(){
      ctx.putImageData(pixels,0,0)
      const r=segment(pixels,seed,ppm)
      onResult(r)
      if(r.reason){
        out.textContent=r.reason
        ctx.strokeStyle='#ffcf49';ctx.lineWidth=2;ctx.beginPath()
        ctx.arc(seed.x*w,seed.y*h,7,0,Math.PI*2);ctx.stroke()
        return
      }
      ctx.fillStyle='#ffdc41'
      for(const i of r.edge)ctx.fillRect(i%w-1,Math.floor(i/w)-1,3,3)
      out.innerHTML=`<div class="bar"><span>Plocha obrysu</span><b>${r.area?fmt(r.area)+' mm²':'Bez měřítka'}</b></div>
        <div class="bar"><span>Neshoda po otočení</span><b>${fmt(r.asymmetry,1)} %</b></div>
        <div class="bar"><span>Proměnlivost jasu</span><b>${fmt(r.variation,1)} / 255</b></div>
        <div class="bar"><span>Kontrast vůči okolí</span><b>${fmt(r.contrast,1)} / 255</b></div>`
    }
    canvas.onclick=e=>{
      const rect=canvas.getBoundingClientRect()
      seed={x:(e.clientX-rect.left)/rect.width,y:(e.clientY-rect.top)/rect.height}
      draw()
    }
    draw()
  } finally { URL.revokeObjectURL(url) }
}


export function automaticSeries(list){
  const days=new Map()
  for(const p of list){
    if(!p.measure&&!p.scale)continue
    if(!days.has(p.date)||p.created>days.get(p.date).created)days.set(p.date,p)
  }
  return [...days.values()].sort((a,b)=>a.date.localeCompare(b.date))
}

function compareAreas(el,list){
  const target=el.querySelector('#series')
  const rows=automaticSeries(list), latest=list[0]
  if(!latest)return
  target.innerHTML='<h2>Porovnání plochy</h2>'
  if(!latest.scale&&!latest.measure){
    target.insertAdjacentHTML('beforeend','<p>Poslední fotka nemá měřítko. Pokud je na snímku pravítko, doplňte měření.</p>')
    return
  }
  if(rows.length<3){
    target.insertAdjacentHTML('beforeend',`<p>Dny s měřítkem: ${rows.length} ze 3. Z každého dne se používá poslední fotka s měřítkem.</p>`)
    return
  }
  const three=[rows[0],rows.at(-2),rows.at(-1)]
  const results=[null,null,null]
  target.insertAdjacentHTML('beforeend',`<p class="fine">První, předchozí a poslední den s měřítkem. Klepnutím na střed můžete každý obrys opravit.</p>
    <div class="triplet">${three.map(p=>`<div><small>${date(p.date)}</small><canvas aria-label="Obrys ${date(p.date)}"></canvas><div class="metrics"></div><small class="area"></small></div>`).join('')}</div>
    <p class="fine" id="status">Počítám obrysy…</p>
    <button type="button" class="soft wide" disabled>Obrysy sedí, porovnat</button><div class="metrics" id="deltas"></div>`)
  const button=target.querySelector('button'),out=target.querySelector('#deltas'),status=target.querySelector('#status')
  const cards=[...target.querySelector('.triplet').children]
  const update=(i,r)=>{
    results[i]=r
    out.replaceChildren();out.snapshot=null
    const bad=results.findIndex(v=>v?.reason)
    button.disabled=results.some(v=>!v?.area)
    status.textContent=bad>=0?date(three[bad].date)+' · '+results[bad].reason:
      button.disabled?'Počítám obrysy…':'Před porovnáním zkontrolujte všechny žluté obrysy.'
    cards[i].querySelector('.area').textContent=r.area?fmt(r.area)+' mm²':'—'
  }
  button.onclick=()=>{
    out.snapshot=three.map((p,i)=>({id:p.id,day:p.date,area:results[i].area}))
    out.innerHTML=[0,1].map(i=>{
      const delta=results[2].area-results[i].area
      return `<div class="bar"><span>Od ${date(three[i].date)}</span><b>${signed(delta)} mm² (${signed(100*delta/results[i].area,1)} %)</b></div>`
    }).join('')+'<small>Rozdíly ovlivňují i osvětlení, vybrané hranice a poloha měřítka. Nejde o diagnózu.</small><button type="button" class="primary wide" data-do="saveResult">Uložit výsledek</button>'
  }
  for(const [i,p] of three.entries())inspect(p,cards[i],r=>update(i,r)).catch(()=>update(i,{reason:'Snímek nelze zpracovat.'}))
}

export function showAnalysis(el,list){
  const rows=series(list)
  el.innerHTML=`<section class="card"><h2>Vývoj průměru</h2>
    ${rows.length>=2?graph(rows):'<p>Pro graf změřte průměr na fotkách alespoň ze dvou různých dnů.</p>'}
    <small>Počítá se poslední ruční měření každého dne. Rozdíly ovlivňuje měřítko, úhel focení a volba okrajů.</small>
    ${!list.length?'':diameterMM(list[0])==null?`<button class="soft wide" data-do="measure" data-id="${list[0].id}">Změřit poslední fotku</button>`:''}
    </section>
    ${list.length?`<section class="card" id="series"></section><section class="card"><h2>Odhad obrysu</h2>
    <label>Fotografie<select id="analyzed">${list.map((p,i)=>`<option value="${i}">${date(p.date)} · #${list.length-i}</option>`).join('')}</select></label>
    <p class="fine">Klepněte na střed znaménka. Ověřte, že žlutý obrys sleduje jeho okraj. Pokud nesedí, hodnoty nepoužívejte.</p>
    <div id="outline"></div>
    <details><summary>Co hodnoty znamenají</summary><p>Výpočet hledá souvislou tmavší oblast kolem zvoleného bodu. Plocha vyžaduje měřítko. Neshoda ukazuje podíl bodů, které po otočení o 180° kolem těžiště leží mimo obrys. Proměnlivost je směrodatná odchylka jasu uvnitř obrysu, kontrast je rozdíl středního jasu okolí a středu (mediány). Stíny, chloupky a odlesky mohou výsledky zkreslit. Změna středu platí jen pro tento náhled.</p></details>
    </section>`:''}
    <p class="fine">Experimentální měření obrazu neurčuje diagnózu ani riziko onemocnění.</p>`
  compareAreas(el,list)
  const choice=el.querySelector('select')
  if(!choice)return
  choice.onchange=()=>{
    const card=document.createElement('div')
    el.querySelector('#outline').replaceChildren(card)
    card.innerHTML='<canvas aria-label="Snímek s odhadnutým obrysem"></canvas><div class="metrics" aria-live="polite">Počítám…</div>'
    inspect(list[Number(choice.value)],card).catch(()=>card.textContent='Snímek nelze zpracovat.')
  }
  choice.onchange()
}
