/* Local raster worker. Match the radius to the picture, not the display.
   Receives {data,width,height,settings,id}; posts {progress,id} while it
   works and {image,id} (an ImageData) when the paint is done. */
const clamp=(v,n)=>Math.min(Math.max(0,v),n)
function noise(x,y){
 let k=Math.imul(x,19349663)^Math.imul(y,73856093)
 k=Math.imul(k^(k>>>16),0x45d9f3b);k=Math.imul(k^(k>>>16),0x45d9f3b)
 return ((k^(k>>>16))>>>0)/4294967296-.5
}
function cloud(x,y){
 const a=x|0,b=y|0,u=x-a,v=y-b
 return (noise(a,b)*(1-u)+noise(a+1,b)*u)*(1-v)+(noise(a,b+1)*(1-u)+noise(a+1,b+1)*u)*v
}
function paint({data,width:w,height:h,settings,id}){
 const p=new Uint8ClampedArray(data)
 const wash=settings.wash/100,detail=settings.detail/100,texture=settings.texture/100,ink=settings.ink==='on'
 const s=Math.max(.45,Math.max(w,h)/950), radius=Math.max(1,Math.round(s*(1+wash*5)*(1.35-detail)))
 const luma=new Uint8Array(w*h),soft=new Uint8ClampedArray(p.length)
 for(let i=0;i<w*h;i++) luma[i]=(p[i*4]*3+p[i*4+1]*6+p[i*4+2])*.1
 // Two perpendicular guided passes pool paint on each side of a strong edge.
 const threshold=18+wash*38-detail*14,weights=Float32Array.from({length:256},(_,i)=>Math.exp(-i*i/(threshold*threshold)))
 const field=new Uint8ClampedArray(p.length)
 for(let pass=0;pass<2;pass++){
  const src=pass?soft:p,dst=pass?field:soft,step=Math.max(1,Math.ceil(radius/7))
  for(let y=0;y<h;y++){
   if(y%96===0)postMessage({progress:5+pass*21+Math.floor(21*y/h),id})
   for(let x=0;x<w;x++){
    const i=y*w+x
    let r=0,g=0,b=0,total=0
    for(let d=-Math.floor(radius/step)*step;d<=radius;d+=step){
     const j=pass?clamp(y+d,h-1)*w+x:y*w+clamp(x+d,w-1),k=j*4
     const wt=weights[Math.abs(luma[j]-luma[i])]*(1-.6*Math.abs(d)/radius)*(p[k+3]?1:.001)
     r+=src[k]*wt;g+=src[k+1]*wt;b+=src[k+2]*wt;total+=wt
    }
    dst[i*4]=r/total;dst[i*4+1]=g/total;dst[i*4+2]=b/total
   }
  }
 }
 const span=Math.max(1,Math.round(s)),mix=wash**.5*(1-.18*detail)
 for(let y=0;y<h;y++){
  if(y%48===0)postMessage({progress:47+Math.floor(50*y/h),id})
  for(let x=0;x<w;x++){
   const i=y*w+x,k=i*4,X=x/s,Y=y/s,grain=noise(x,y),fiber=cloud(X*.66,Y*.93),mottle=cloud(X*.12,Y*.12),tide=cloud(X*.037,Y*.037)
   const shift=s*wash*(2.8-detail*2)
   const a=clamp(Math.round(x+(fiber+mottle)*shift),w-1),b=clamp(Math.round(y+(cloud(Y*.55,X*.6)+tide)*shift),h-1)
   const j=p[4*(b*w+a)+3]?4*(b*w+a):k
   const rim=(luma[y*w+clamp(x-span,w-1)]+luma[y*w+clamp(x+span,w-1)]+luma[clamp(y-span,h-1)*w+x]+luma[clamp(y+span,h-1)*w+x])/4-luma[i]
   const light=(field[j]*3+field[j+1]*6+field[j+2])*.1
   const pool=(mottle*19+tide*27+fiber*8)*wash
   const bands=Math.sin((light+pool)*.255)*wash*(7-detail*4)
   const paper=texture*(grain*34+fiber*44+cloud(X*.31,Y*.31)*13)
   const outline=Math.min(1,Math.max(0,rim-2)/38)*(ink?.92:.24*wash)
   for(let c=0;c<3;c++){
    const pigment=light+(field[j+c]-light)*(1.22+.14*wash)
    const lifted=pigment+(253-pigment)*(.16+.16*light/255)+pool+bands
    const base=p[k+c]*(1-mix)+lifted*mix+paper
    p[k+c]=base*(1-outline)+(19+c*6)*outline
   }
  }
 }
 postMessage({image:new ImageData(p,w,h),id},[p.buffer])
}
onmessage=e=>{const id=e.data&&e.data.id;try{paint(e.data)}catch{postMessage({error:true,id})}}
