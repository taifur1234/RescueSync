import axios from 'axios'

const signatures={
  'audio/webm': b=>b.readUInt32BE(0)===0x1a45dfa3,
  'audio/ogg': b=>b.toString('ascii',0,4)==='OggS',
  'audio/mp4': b=>b.toString('ascii',4,8)==='ftyp'
}

export async function transcribe(req,res){
  res.set('Cache-Control','no-store')
  const type=req.get('content-type')?.split(';')[0].toLowerCase()
  const language=req.query.language
  if(!['en','hi'].includes(language))return res.sendStatus(400)
  const audio=req.body
  if(!Buffer.isBuffer(audio)||audio.length<64||!Object.hasOwn(signatures,type)||!signatures[type](audio))return res.sendStatus(415)
  const key=process.env.GROQ_API_KEY?.trim()
  if(!key)return res.sendStatus(503)
  const body=new FormData()
  body.append('file',new Blob([audio],{type}),'voice.'+type.split('/')[1])
  body.append('language',language)
  body.append('model','whisper-large-v3-turbo')
  body.append('response_format','verbose_json')
  try{
    const {data}=await axios.post('https://api.groq.com/openai/v1/audio/transcriptions',body,{
      headers:{Authorization:'Bearer '+key},timeout:12000,maxRedirects:0
    })
    const text=typeof data.text==='string'?data.text.trim():''
    if(!text||text.length>1000||data.segments?.every(s=>s.no_speech_prob>0.8))return res.sendStatus(422)
    return res.json({text})
  }catch(e){
    return res.sendStatus(e.response?.status===429?429:502)
  }
}
