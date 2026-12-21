export function located(point) {
  return Number.isFinite(point?.latitude) && Number.isFinite(point.longitude) &&
    (!point.expiresAt || point.expiresAt>Date.now())
}

export function distance(a,b) {
  if (!located(a)||!located(b)) return Infinity
  const rad=Math.PI/180
  const h=Math.sin((a.latitude-b.latitude)*rad/2)**2+
    Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.sin((a.longitude-b.longitude)*rad/2)**2
  return 12742*Math.asin(Math.sqrt(Math.min(1,h)))
}

export function rank(row,available) {
  return available.filter(u=>u._id!==row.owner)
    .map(u=>({...u,km:distance(row,u.point)})).sort((a,b)=>a.km-b.km)
}

export const kmLabel=km=>km<1?Math.round(km*1000)+' m':km.toFixed(1)+' km'
