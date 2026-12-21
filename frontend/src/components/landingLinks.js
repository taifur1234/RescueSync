export function destination(user,intent){
  if(!user)return (intent==='volunteer'?'/signup':'/login')+'?intent='+intent
  if(intent==='guides')return '/guides'
  const dashboard='/dashboard/'+user.role
  if(intent==='sos'&&user.role!=='admin')return dashboard+'#sos'
  if(intent==='volunteer'&&user.role==='citizen')return dashboard+'#apply'
  if(['weather','community','family'].includes(intent))return dashboard+'#'+intent
  return dashboard
}
