// All geometry is in decoded image pixels, except normalized archive coordinates.
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
function canvas(w,h){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c
}
function gray(c){
  const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data
  const g=new Uint8Array(d.length/4)
  for(let i=0;i<g.length;i++)g[i]=(d[i*4]*3+d[i*4+1]*6+d[i*4+2])/10
  return g
}
export function findCard(image){
  const W=image.naturalWidth||image.width,H=image.naturalHeight||image.height
  const f=Math.min(1,1400/Math.max(W,H)),w=Math.round(W*f),h=Math.round(H*f)
  const c=canvas(w,h)
  c.getContext('2d').drawImage(image,0,0,w,h)
  const g=gray(c),q=new Int32Array(g.length)
  const hits=[]
  // Search for an isolated closed dark frame at multiple exposure levels.
  for(const threshold of [95,145,185]){
    const seen=new Uint8Array(g.length)
    for(let i=0;i<g.length;i++){
      if(seen[i]||g[i]>threshold)continue
      let n=1,x0=w,x1=0,y0=h,y1=0
      q[0]=i;seen[i]=1
      for(let j=0;j<n;j++){
        const k=q[j],x=k%w,y=(k/w)|0
        x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1)
        for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
          const a=k+dy*w+dx
          if(x+dx>=0&&x+dx<w&&g[a]<=threshold&&!seen[a]){seen[a]=1;q[n++]=a}
        }
      }
      if(n<270||x0<2||y0<2||x1>=w-2||y1>=h-2||x1-x0<75||y1-y0<75||n>.24*(x1-x0)*(y1-y0))continue
      let box,area=Infinity
      for(let angle=0;angle<90;angle+=.5){
        const ca=Math.cos(angle*Math.PI/180),sa=Math.sin(angle*Math.PI/180)
        let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity
        for(let j=0;j<n;j+=Math.max(1,Math.floor(n/3000))){
          const x=q[j]%w,y=(q[j]/w)|0,u=x*ca+y*sa,v=y*ca-x*sa
          l=Math.min(l,u);r=Math.max(r,u);t=Math.min(t,v);b=Math.max(b,v)
        }
        const a=(r-l)*(b-t)
        if(a<area){
          area=a
          box={x:((r+l)*ca-(b+t)*sa)/2,y:((r+l)*sa+(b+t)*ca)/2,
            angle:(angle+(r-l<b-t?90:0))*Math.PI/180,
            width:Math.max(r-l,b-t)+1,height:Math.min(r-l,b-t)+1}
        }
      }
      const {x,y,width,height,angle}=box
      const px=width/30.32,py=height/20.32
      if(px<4||Math.abs(px/py-1)>.055)continue
      const ux=Math.cos(angle),uy=Math.sin(angle)
      const xy=(u,v)=>[x+ux*px*u-uy*py*v,y+uy*px*u+ux*py*v]
      function sample(u,v){
        const [a,b]=xy(u,v)
        return g[Math.round(b)*w+Math.round(a)]??0
      }
      let white=0,total=0
      for(let a=-13;a<=13;a++)for(let b=-8;b<=8;b++){white+=sample(a,b);total++}
      white/=total
      if(white<155)continue
      function line(u,v,du,dv){
        let dark=0
        for(let j=1;j<=24;j++){
          const a=u+du*j/25,b=v+dv*j/25
          const val=Math.min(...[-.42,-.28,-.14,0,.14,.28,.42].map(offset=>sample(a+(dv?offset:0),b+(du?offset:0))))
          if(val<white-55)dark++
        }
        return dark/24
      }
      let valid=true
      for(const sign of [-1,1]){
        if(line(-13,10*sign,26,0)<.8||line(15*sign,-8,0,16)<.8)valid=false
        for(const sy of [-1,1]){
          const a=sign*13.6,b=sy*8.6
          if(line(a,b,-2*sign,0)<.52||line(a,b,0,-2*sy)<.52)valid=false
        }
      }
      if(!valid)continue
      const orientation=[1,-1].find(s=>line(-5.5*s,-5*s,10*s,0)>.7&&line(9*s,-3*s,0,10*s)>.7)
      if(!orientation)continue
      function point(a,b){
        const [u,v]=xy(a*orientation,b*orientation)
        return {x:(u+.5)/w,y:(v+.5)/h}
      }
      const corners={topLeft:point(-15,-10),topRight:point(15,-10),bottomRight:point(15,10),bottomLeft:point(-15,10)}
      if(Object.values(corners).some(p=>p.x<0||p.y<0||p.x>1||p.y>1))continue
      if(!hits.some(hit=>Math.hypot(hit.x-x,hit.y-y)<width*.1))
        hits.push({x,y,scale:{method:'automaticCard',ppm:(px+py)/(2*f),length:30,a:corners.topLeft,b:corners.topRight,corners}})
    }
  }
  return hits.length===1?hits[0].scale:null
}

export function paintCorners(canvas,image,scale){
  const ratio=Math.min(1,1000/(image.naturalWidth||image.width))
  canvas.width=(image.naturalWidth||image.width)*ratio;canvas.height=(image.naturalHeight||image.height)*ratio
  const ctx=canvas.getContext('2d')
  ctx.drawImage(image,0,0,canvas.width,canvas.height)
  if(!scale?.corners)return
  const pts=['topLeft','topRight','bottomRight','bottomLeft'].map(k=>scale.corners[k])
  ctx.beginPath()
  for(const p of pts)ctx.lineTo(p.x*canvas.width,p.y*canvas.height)
  ctx.closePath();ctx.strokeStyle='#00dbbf';ctx.lineWidth=canvas.width/170;ctx.stroke()
  for(const p of pts){
    ctx.beginPath();ctx.arc(p.x*canvas.width,p.y*canvas.height,canvas.width/95,0,Math.PI*2)
    ctx.fillStyle='#ffcb38';ctx.fill();ctx.strokeStyle='#142d24';ctx.lineWidth=2;ctx.stroke()
  }
}

function geometry(photo,img){
  const w=img.naturalWidth,h=img.naturalHeight
  const p=photo.measure?.points
  const center=p?{x:(p[2].x+p[3].x)/2,y:(p[2].y+p[3].y)/2}:photo.focus||{x:.5,y:.5}
  const ppm=p?Math.hypot((p[1].x-p[0].x)*w,(p[1].y-p[0].y)*h)/photo.measure.mm:photo.scale?.ppm
  return {x:center.x*w,y:center.y*h,ppm,img,w,h,corners:photo.scale?.corners||photo.mask}
}
// Search for rigid motion in the shared crop. No resizing based on mole diameter.
export function register(photos,images){
  const frame=photos.map((p,i)=>geometry(p,images[i]))
  const calibrated=frame.every(a=>a.ppm>0&&Number.isFinite(a.ppm))
  const span=Math.min(...frame.map(a=>Math.min(a.w,a.h)/(calibrated?a.ppm:1)))
  const N=100
  for(const a of frame){
    a.size=calibrated?span*a.ppm:Math.min(a.w,a.h)
    if(!Number.isFinite(a.size)||a.size<60)throw Error('Měřítka snímků nejsou srovnatelná.')
    const c=canvas(N,N),ctx=c.getContext('2d')
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(a.img,a.x-a.size/2,a.y-a.size/2,a.size,a.size,0,0,N,N)
    a.values=gray(c)
    // Exclude the movable card and its surrounding paper from registration.
    a.excluded=new Uint8Array(N*N)
    if(a.corners){
      const pts=Object.values(a.corners)
      const xs=pts.map(p=>50+(p.x*a.w-a.x)*N/a.size),ys=pts.map(p=>50+(p.y*a.h-a.y)*N/a.size)
      const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys)
      const pad=(r-l)*.16
      for(let y=0;y<N;y++)for(let x=0;x<N;x++){
        if(x>=l-pad&&x<=r+pad&&y>=t-pad&&y<=b+pad)a.excluded[y*N+x]=1
      }
    }
    const inset=2*N/a.size
    a.l=Math.max(0,50-a.x*N/a.size+inset)
    a.r=Math.min(99,50+(a.w-a.x)*N/a.size-inset)
    a.t=Math.max(0,50-a.y*N/a.size+inset)
    a.b=Math.min(99,50+(a.h-a.y)*N/a.size-inset)
  }
  const [a,b]=frame
  const points=[]
  for(let y=-30;y<=30;y+=2)for(let x=-30;x<=30;x+=2){
    if(x*x+y*y>900||50+x<a.l||50+x>a.r||50+y<a.t||50+y>a.b)continue
    if(a.excluded[(50+y)*N+50+x])continue
    points.push([x,y,a.values[(50+y)*N+50+x]])
  }
  function score(dx,dy,angle){
    const c=Math.cos(angle*Math.PI/180),s=Math.sin(angle*Math.PI/180)
    let n=0,sx=0,sy=0,xx=0,yy=0,xy=0
    for(const [x,y,v] of points){
      const u=50+dx+c*x-s*y,t=50+dy+s*x+c*y
      if(u<b.l||u>b.r||t<b.t||t>b.b)continue
      const ix=Math.floor(u),iy=Math.floor(t),fx=u-ix,fy=t-iy,k=iy*N+ix
      if(b.excluded[k])continue
      const w=(b.values[k]*(1-fx)+b.values[k+1]*fx)*(1-fy)+(b.values[k+N]*(1-fx)+b.values[k+N+1]*fx)*fy
      sx+=v;sy+=w;xx+=v*v;yy+=w*w;xy+=v*w;n++
    }
    if(n<300||n<.72*points.length)return -1
    const vx=xx-sx*sx/n,vy=yy-sy*sy/n
    if(Math.min(vx,vy)<36*n)return -1
    return (xy-sx*sy/n)/Math.sqrt(vx*vy)
  }
  const coarse=[]
  let best={score:-1,x:0,y:0,angle:0}
  function test(x,y,angle,save){
    const result={x,y,angle,score:score(x,y,angle)}
    if(save)coarse.push(result)
    if(result.score>best.score)best=result
  }
  for(let angle=-30;angle<=30;angle+=6)
    for(let y=-18;y<=18;y+=3)for(let x=-18;x<=18;x+=3)test(x,y,angle,true)
  const seed=best
  for(let angle=seed.angle-4;angle<=seed.angle+4;angle++)
    for(let y=seed.y-2;y<=seed.y+2;y++)for(let x=seed.x-2;x<=seed.x+2;x++)test(x,y,angle,false)
  const peak=best
  for(let y=peak.y-1;y<=peak.y+1;y+=.25)for(let x=peak.x-1;x<=peak.x+1;x+=.25)test(x,y,peak.angle,false)
  const rival=coarse.some(p=>Math.hypot(p.x-best.x,p.y-best.y)>7&&p.score>best.score-.06)
  const ok=best.score>=.76&&!rival&&Math.abs(best.angle)<31&&Math.max(Math.abs(best.x),Math.abs(best.y))<19
  const uncertain=coarse.some(p=>Math.abs(p.angle-best.angle)>16&&p.score>best.score-.025)
  if(uncertain&&ok){
    let flat={score:-1}
    for(let y=best.y-3;y<=best.y+3;y++)for(let x=best.x-3;x<=best.x+3;x++){
      const v=score(x,y,0)
      if(v>flat.score)flat={score:v,x,y,angle:0}
    }
    if(flat.score<.76)return {ok:false,calibrated,frame}
    best=flat
  }
  return {frame,calibrated,ok,uncertain,...best}
}

export function alignmentUI(root,photos,images,difference=false){
  root.innerHTML=`<p role="status">Zarovnávám záběry…</p>`
  Promise.all(images.map(img=>img.decode())).then(()=>{
    if(!root.isConnected)return
    const inputsForMatch=photos.map((p,i)=>p.scale?.corners?p:{...p,mask:p.mask||findCard(images[i])?.corners||false})
    const r=register(inputsForMatch,images)
    root.innerHTML=`<p class="fine">${r.ok?r.uncertain?'Automatický posun. Natočení nelze určit.':'Automatický posun a natočení.':'Shoda je nejistá. Náhled je vystředěný, upravte ho ručně.'}
    ${r.calibrated?'Oba snímky mají stejné měřítko v náhledu.':'Chybí měřítko. Velikosti nelze porovnávat.'} Zkontrolujte okolní detaily.</p>
    <details class="anchors"><summary>Upřesnit střed znaménka</summary>
    <p class="fine">Klepněte na stejný bod v obou snímcích a přepočítejte překrytí. Volba platí jen pro tento náhled.</p>
    <div class="row"><canvas aria-label="Starší snímek"></canvas><canvas aria-label="Novější snímek"></canvas></div>
    <button class="soft wide" type="button">Přepočítat zarovnání</button></details>
    <canvas class="result" width="720" height="720" aria-label="Překrytí snímků"></canvas>
    ${[['Krytí novější fotky',0,100,50],['Vodorovně',-40,40,r.ok?r.x:0],['Svisle',-40,40,r.ok?r.y:0],['Natočení',-180,180,r.ok?r.angle:0]].map(([label,min,max,v])=>`<label>${label}<input type="range" min="${min}" max="${max}" step="0.25" value="${v}"></label>`).join('')}
    <button type="button" class="soft wide resetMatch">Obnovit návrh</button>`
    const inputs=[...root.querySelectorAll('input')],ctx=root.querySelector('.result').getContext('2d')
    if(difference){
      inputs[0].parentElement.hidden=true
      root.querySelector('p').textContent='Rozdíl jasu a barev po zarovnání. Světlá místa může způsobit i osvětlení nebo nepřesné překrytí. '+root.querySelector('p').textContent
    }
    const anchors=inputsForMatch.map(p=>({...p}))
    root.querySelectorAll('.anchors canvas').forEach((el,i)=>{
      const a=r.frame[i],ctx=el.getContext('2d')
      el.width=450;el.height=Math.round(450*a.h/a.w)
      function draw(x,y){
        ctx.drawImage(a.img,0,0,el.width,el.height)
        ctx.beginPath();ctx.arc(x*el.width,y*el.height,14,0,Math.PI*2)
        ctx.strokeStyle='#ffce55';ctx.lineWidth=6;ctx.stroke()
      }
      draw(a.x/a.w,a.y/a.h)
      el.onclick=e=>{
        const box=el.getBoundingClientRect()
        const x=clamp((e.clientX-box.left)/box.width,0,1),y=clamp((e.clientY-box.top)/box.height,0,1)
        anchors[i]={...anchors[i],measure:null,focus:{x,y},scale:anchors[i].scale||(a.ppm?{ppm:a.ppm}:null)}
        draw(x,y)
      }
    })
    root.querySelector('.anchors button').onclick=()=>alignmentUI(root,anchors,images,difference)
    function paint(){
      const [opacity,x,y,angle]=inputs.map(i=>Number(i.value))
      ctx.fillStyle='#132620';ctx.fillRect(0,0,720,720)
      r.frame.forEach((f,i)=>{
        ctx.save();ctx.translate(360,360)
        if(!i){ctx.translate(x*7.2,y*7.2);ctx.rotate(angle*Math.PI/180)}
        else if(difference)ctx.globalCompositeOperation='difference'
        else ctx.globalAlpha=opacity/100
        ctx.scale(720/f.size,720/f.size)
        ctx.drawImage(f.img,-f.x,-f.y);ctx.restore()
      })
    }
    inputs.forEach(i=>i.oninput=paint)
    root.querySelector('.resetMatch').onclick=()=>{inputs.forEach(i=>i.value=i.defaultValue);paint()}
    paint()
  }).catch(()=>root.textContent='Zarovnání není dostupné. Zkontrolujte měřítka nebo použijte běžné překrytí.')
}
