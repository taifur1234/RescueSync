import {writeFileSync} from 'node:fs'

const origin=process.env.VITE_RENDER_ORIGIN
const revision=process.env.COMMIT_REF
if(/^[a-f0-9]{40}$/i.test(revision||'')){
  writeFileSync(new URL('../dist/revision.txt',import.meta.url),revision.slice(0,12))
}
if(!/^https:\/\/[a-z0-9-]+\.onrender\.com$/.test(origin)){
  throw Error('Set VITE_RENDER_ORIGIN to the Render HTTPS origin without /api or a trailing slash.')
}
if(process.env.VITE_API_URL && process.env.VITE_API_URL!=='/api')throw Error('Netlify needs same-origin /api')
writeFileSync(new URL('../dist/_redirects',import.meta.url),[
  '/api/*  '+origin+'/api/:splat  200!',
  '/*  /index.html  200',
  ''
].join('\n'))
