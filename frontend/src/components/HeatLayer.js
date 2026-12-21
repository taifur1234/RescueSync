// Accumulate radial kernels in screen space, then map intensity to the legend.
export function heatLayer(map,points){
  const canvas=document.createElement('canvas')
  canvas.className='absolute inset-0 z-[450] pointer-events-none'
  canvas.setAttribute('aria-hidden','true')
  map.getContainer().appendChild(canvas)
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  const palette=document.createElement('canvas')
  palette.width=256
  palette.height=1
  const colors=palette.getContext('2d')
  const ramp=colors.createLinearGradient(0,0,255,0)
  for(const [stop,color] of [[0,'#ffed86'],[.32,'#ffae15'],[.6,'#ef5014'],[1,'#850e30']])ramp.addColorStop(stop,color)
  colors.fillStyle=ramp
  colors.fillRect(0,0,256,1)
  const lut=colors.getImageData(0,0,256,1).data
  function draw(){
    const {x:w,y:h}=map.getSize()
    if(!w||!h)return
    canvas.width=w
    canvas.height=h
    for(const p of points){
      const {x,y}=map.latLngToContainerPoint([p.latitude,p.longitude])
      if(x < -48||x>w+48||y < -48||y>h+48)continue
      const spot=ctx.createRadialGradient(x,y,0,x,y,48)
      spot.addColorStop(0,'rgba(0,0,0,.43)')
      spot.addColorStop(1,'transparent')
      ctx.fillStyle=spot
      ctx.fillRect(x-48,y-48,96,96)
    }
    const image=ctx.getImageData(0,0,w,h)
    const pixels=image.data
    for(let i=0;i<pixels.length;i+=4){
      const a=pixels[i+3]
      if(!a)continue
      pixels[i]=lut[a*4]
      pixels[i+1]=lut[a*4+1]
      pixels[i+2]=lut[a*4+2]
      pixels[i+3]=Math.min(222,a*1.9)
    }
    ctx.putImageData(image,0,0)
    canvas.hidden=false
  }
  function hide(){canvas.hidden=true}
  map.on('movestart',hide).on('moveend resize',draw)
  draw()
  return ()=>{map.off('movestart',hide).off('moveend resize',draw);canvas.remove()}
}
