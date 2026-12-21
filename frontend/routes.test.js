import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToReadableStream } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { createServer } from 'vite'

test('shows the shared footer only outside login and signup', async t => {
  const vite = await createServer({
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false },
  })
  t.after(() => vite.close())
  const { default: App } = await vite.ssrLoadModule('/src/App.jsx')
  async function render(path) {
    const stream=await renderToReadableStream(
      createElement(MemoryRouter, { initialEntries: [path] }, createElement(App))
    )
    await stream.allReady
    return new Response(stream).text()
  }
  for (const route of ['/', '/about', '/contact', '/missing']) {
    const markup = await render(route)
    assert.match(markup, /<header/)
    assert.equal(markup.match(/<footer/g)?.length, 1)
    assert.match(markup, /<\/main><footer[\s\S]+Privacy policy/)
  }
  for (const route of ['/login', '/signup', '/login/', '/signup?lang=hi']) {
    assert.doesNotMatch(await render(route), /<header|<footer/)
  }
  const home = await render('/')
  assert.match(home, /Every call matters\..*Teams are limited\./)
  assert.match(home, /Who can reach them first\?/)
  assert.match(await render('/about'), /About RescueSync/)
  assert.match(await render('/contact'), /Contact us/)
  assert.match(await render('/login'), /Welcome back/)
  assert.match(await render('/signup'), /Create your account/)
  assert.match(await render('/missing'), /Page not found.*href="\/"/)
})


