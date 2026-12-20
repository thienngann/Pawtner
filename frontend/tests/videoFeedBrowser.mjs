import assert from 'node:assert/strict'
const app = process.env.VIDEO_FEED_QA_APP ?? 'http://127.0.0.1:55173'
const chrome = process.env.VIDEO_FEED_QA_CHROME ?? 'http://127.0.0.1:59223'
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
async function until(fn, label) {
  for (let i = 0; i < 100; i++) {
    const value = await fn()
    if (value) return value
    await sleep(120)
  }
  throw Error('Timed out: ' + label)
}
async function connect(url, onEvent = () => {}) {
  const socket = new WebSocket(url)
  const pending = new Map()
  let seq = 0
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true })
    socket.addEventListener('error', reject, { once: true })
  })
  socket.onmessage = ({ data }) => {
    const msg = JSON.parse(data)
    if (msg.method) onEvent(msg)
    if (!pending.has(msg.id)) return
    const { resolve, reject } = pending.get(msg.id)
    pending.delete(msg.id)
    if (msg.error) reject(Error(msg.error.message))
    else resolve(msg.result)
  }
  return {
    close: () => socket.close(),
    send: (method, params = {}) => new Promise((resolve, reject) => {
      const id = ++seq
      pending.set(id, { resolve, reject })
      socket.send(JSON.stringify({ id, method, params }))
      setTimeout(() => { if (pending.delete(id)) reject(Error(method + ': timeout')) }, 15000).unref()
    }),
  }
}
const browserInfo = await (await fetch(chrome + '/json/version')).json()
const root = await connect(browserInfo.webSocketDebuggerUrl)
const contexts = []
async function session(label) {
  const email = 'feed-qa-' + label + '-' + Date.now() + '@example.test'
  const credentials = { email, password: 'FeedBrowserQA2026!' }
  const send = (path, body) => fetch(app + '/api/auth/' + path,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  assert.equal((await send('register', { ...credentials, fullName: 'Video Feed QA ' + label })).status, 201)
  const login = await send('login', credentials)
  assert.equal(login.status, 200)
  return login.headers.getSetCookie()[0].split(';')[0].split('=')[1]
}
async function tab(token, mobile = false, failOpen) {
  const { browserContextId } = await root.send('Target.createBrowserContext')
  contexts.push(browserContextId)
  if (process.env.VIDEO_FEED_QA_MODE === 'playback') {
    await root.send('Browser.grantPermissions', {
      browserContextId, origin: app, permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'],
    })
  }
  const { targetId } = await root.send('Target.createTarget', { url: 'about:blank', browserContextId, background: false })
  const target = await until(async () => (await (await fetch(chrome + '/json/list')).json()).find(item => item.id === targetId), 'Chrome target')
  const seen = { newPages: 0, open: 0, legacyView: 0, watches: 0, transfer: 0, video: 0, actions: [], watchAttempts: [] }
  const requests = new Map()
  const client = await connect(target.webSocketDebuggerUrl, ({ method, params }) => {
    if (method === 'Network.requestWillBeSent') {
      const url = params.request.url
      if (/\/api\/video-feed\/sessions$/.test(url) && params.request.method === 'POST') seen.open++
      if (/\/api\/video-feed\/sessions\/[^/]+\/items\?/.test(url)) seen.newPages++
      if (/\/api\/posts\/[^/]+\/view$/.test(url)) seen.legacyView++
      if (url.endsWith('/watch') && params.request.method === 'PUT') seen.watchAttempts.push(url)
      requests.set(params.requestId, url)
    }
    if (method === 'Network.responseReceived') {
      if (params.response.status === 200 && /\/watch$/.test(params.response.url)) seen.watches++
      if (params.response.status === 200 && /\/api\/posts\/[^/]+\/(like|save|share)$/.test(params.response.url)) {
        seen.actions.push(new URL(params.response.url).pathname)
      }
      if ((params.response.status === 201 && /\/api\/posts\/[^/]+\/comments$/.test(params.response.url))
          || (params.response.status === 200 && /\/api\/posts\/[^/]+\/comments\/[^/]+\/like$/.test(params.response.url))) {
        seen.actions.push(new URL(params.response.url).pathname)
      }
      if (params.type === 'Media') seen.video++
    }
    if (method === 'Network.loadingFinished') {
      if (/\.(?:mp4|webm)$|\/video$/.test(requests.get(params.requestId) ?? '')) seen.transfer += params.encodedDataLength
      requests.delete(params.requestId)
    }
    if (method === 'Network.loadingFailed') requests.delete(params.requestId)
  })
  await client.send('Network.enable')
  await client.send('Page.enable')
  if (failOpen) await client.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `(() => {
      const originalFetch = window.fetch.bind(window)
      let failure = ${JSON.stringify(failOpen)}
      window.fetch = (url, options) => {
        const firstPage = url === '/api/video-feed/sessions' && options?.method === 'POST'
        const nextPage = typeof url === 'string' && url.includes('/items?cursor=')
        if (failure === 'account-switch' && firstPage && !sessionStorage.getItem('qa-held-page')) {
          failure = undefined
          sessionStorage.setItem('qa-held-page', 'true')
          return originalFetch(url, options).then(async response => {
            window.qaOldPage = await response.clone().json()
            window.qaOldSignal = options.signal
            await new Promise(resolve => { window.qaReleaseOldPage = resolve })
            return response
          })
        }
        if (failure && failure !== 'account-switch' && (['page-timeout', 'page-expired'].includes(failure) ? nextPage : firstPage)) {
          const simulate = failure
          failure = undefined
          window.__qaFeedFailure = simulate
          if (simulate === 'page-timeout') {
            window.__qaFailedCursor = url
            return Promise.reject(new DOMException('Simulated page timeout', 'TimeoutError'))
          }
          if (simulate === 'offline') return Promise.reject(new TypeError('Simulated offline request'))
          return Promise.resolve(new Response('{"code":"QA_TRANSIENT"}', {
            status: simulate === 'page-expired' ? 410 : simulate, headers: { 'Content-Type': 'application/json' }
          }))
        }
        if (nextPage && window.__qaFailedCursor) window.__qaRetriedCursor = url
        return originalFetch(url, options)
      }
    })()`,
  })
  if (process.env.VIDEO_FEED_QA_MODE === 'playback') {
    await client.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `(() => {
        const play = HTMLMediaElement.prototype.play
        window.qaRejectPlay = true
        HTMLMediaElement.prototype.play = function () {
          if (window.qaRejectPlay) return Promise.reject(new DOMException('QA autoplay rejection', 'NotAllowedError'))
          return play.call(this)
        }
        const fetchReal = window.fetch.bind(window)
        window.qaReceipts = []
        window.fetch = async (url, options) => {
          const response = await fetchReal(url, options)
          if (typeof url === 'string' && url.endsWith('/watch') && response.ok) {
            window.qaReceipts.push({ url, request: options.body, result: await response.clone().json() })
            if (window.qaReceipts.length === 1) throw new DOMException('QA response lost after commit', 'TimeoutError')
          }
          return response
        }
      })()`,
    })
  }
  await client.send('Performance.enable')
  await client.send('Network.setCookie', { url: app, name: 'pawtner_session', value: token, httpOnly: true, path: '/' })
  await client.send('Emulation.setDeviceMetricsOverride', {
    width: mobile ? 420 : 1366, height: mobile ? 820 : 900, deviceScaleFactor: 1, mobile,
  })
  if (mobile) await client.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 })
  await client.send('Page.navigate', { url: app + '/home' })
  return {
    ...client, seen,
    evaluate: async expression => {
      const out = await client.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
      if (out.exceptionDetails) throw Error(out.exceptionDetails.exception?.description)
      return out.result.value
    },
  }
}
const current = browser => browser.evaluate("document.querySelector('video[src]:not([hidden])')?.currentSrc || ''")
const key = (browser, direction) => browser.send('Input.dispatchKeyEvent', {
  type: 'keyDown', key: direction, code: direction, windowsVirtualKeyCode: direction === 'ArrowDown' ? 40 : 38,
})
async function move(browser, direction) {
  const previous = await current(browser)
  await key(browser, direction)
  return until(async () => {
    const now = await current(browser)
    return now && now !== previous ? now : ''
  }, 'next active video ' + direction)
}
const activeCount = browser => browser.evaluate("Array.from(document.querySelectorAll('video')).filter(v => !v.paused).length")
async function swipe(browser, forward) {
  const bounds = await browser.evaluate("document.querySelector('[class*=snap-mandatory]').getBoundingClientRect().toJSON()")
  const x = Math.round(bounds.x + bounds.width / 2)
  const bottom = Math.round(bounds.y + bounds.height * .79)
  const top = Math.round(bounds.y + bounds.height * .07)
  const [from, to] = forward ? [bottom, top] : [top, bottom]
  await browser.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: from, id: 0 }] })
  for (let step = 1; step <= 12; step++) {
    await browser.send('Input.dispatchTouchEvent', {
      type: 'touchMove', touchPoints: [{ x, y: Math.round(from + (to - from) * step / 12), id: 0 }],
    })
    await sleep(20)
  }
  await browser.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await sleep(470)
}
async function click(browser, label) {
  await browser.evaluate(`document.querySelector('button[aria-label=' + JSON.stringify(${JSON.stringify(label)}) + ']').click()`)
}

if (process.env.VIDEO_FEED_QA_MODE === 'switch') {
  try {
    const a = await session('switch-a')
    const b = await session('switch-b')
    const browser = await tab(a, false, 'account-switch')
    await until(() => browser.evaluate('Boolean(window.qaReleaseOldPage)'), 'response from first account held')
    await browser.send('Network.setCookie', { url: app, name: 'pawtner_session', value: b, httpOnly: true, path: '/' })
    await browser.evaluate(`(async () => {
      const { refreshAuthSession } = await import('/src/features/auth/authSession.ts')
      await refreshAuthSession()
    })()`)
    await until(() => current(browser), 'second account playback')
    const currentVideo = await current(browser)
    assert.equal(browser.seen.open, 2)
    assert.equal(await browser.evaluate('qaOldSignal.aborted'), true)
    assert.equal(await browser.evaluate(`fetch('/api/video-feed/sessions/' + qaOldPage.sessionId + '/items/1')
      .then(response => response.status)`), 404)
    await browser.evaluate('qaReleaseOldPage()')
    await sleep(500)
    assert.equal(await current(browser), currentVideo)
    assert.equal(browser.seen.open, 2)
    await browser.evaluate("setTimeout(() => location.reload(), 0)")
    try {
      await until(() => browser.seen.open > 2, 'reload opens a new session')
      await until(() => current(browser), 'playback after reload')
    } catch (error) {
      console.log('RELOAD_DIAGNOSTICS', browser.seen, await browser.evaluate(
        "({url: location.href, text: document.body.innerText.slice(0, 240)})",
      ))
      throw error
    }
    console.log('ACCOUNT_SWITCH', { oldResponseAborted: true, oldSessionDenied: true, reloadOpenedSession: true })
  } finally {
    for (const id of contexts) await root.send('Target.disposeBrowserContext', { browserContextId: id }).catch(() => {})
    root.close()
  }
  process.exit(0)
}

if (process.env.VIDEO_FEED_QA_MODE === 'offline-watch') {
  try {
    const browser = await tab(await session('offline-watch'))
    await until(async () => await activeCount(browser) === 1, 'video starts before loss of network')
    const source = await current(browser)
    const network = offline => browser.send('Network.emulateNetworkConditions', {
      offline, latency: 0, downloadThroughput: -1, uploadThroughput: -1,
    })
    await network(true)
    await until(() => browser.evaluate('!navigator.onLine'), 'browser goes offline during playback')
    await until(() => browser.seen.watchAttempts.length > 0, 'buffered playback qualifies while offline')
    assert.equal(browser.seen.watches, 0)
    await network(false)
    await until(() => browser.seen.watches === 1, 'watch retry succeeds when reconnected')
    assert.equal(new Set(browser.seen.watchAttempts).size, 1)
    assert.equal(await current(browser), source)
    assert.equal(browser.seen.legacyView, 0)
    console.log('OFFLINE_WATCH', { attempts: browser.seen.watchAttempts.length, watches: browser.seen.watches, anchorPreserved: true })
  } finally {
    for (const id of contexts) await root.send('Target.disposeBrowserContext', { browserContextId: id }).catch(() => {})
    root.close()
  }
  process.exit(0)
}

if (process.env.VIDEO_FEED_QA_MODE === 'playback') {
  try {
    for (const mobile of [false, true]) {
      const browser = await tab(await session(mobile ? 'play-mobile' : 'play-desktop'), mobile)
      await until(() => current(browser), 'initial source with autoplay rejected')
      await sleep(2300)
      assert.equal(await activeCount(browser), 0)
      assert.equal(await browser.evaluate('qaReceipts.length'), 0)
      await browser.evaluate(`{
        window.qaRejectPlay = false
        const player = document.querySelector('video[src]:not([hidden])')
        Object.defineProperty(document, 'hidden', { configurable: true, value: true })
        document.dispatchEvent(new Event('visibilitychange'))
        player.currentTime = 1.3
      }`)
      await sleep(2300)
      assert.equal(await activeCount(browser), 0)
      assert.equal(await browser.evaluate('qaReceipts.length'), 0)
      await browser.evaluate(`{
        delete document.hidden
        document.dispatchEvent(new Event('visibilitychange'))
      }`)
      await until(async () => await activeCount(browser) === 1, 'resume after tab visibility change')
      try {
        await until(() => browser.evaluate('qaReceipts.length === 2'), 'retry after committed response was lost')
      } catch (error) {
        console.log('WATCH_DIAGNOSTICS', await browser.evaluate('qaReceipts'), browser.seen)
        throw error
      }
      const [first, retry] = await browser.evaluate('qaReceipts')
      assert.deepEqual(first, retry)
      assert.equal(first.result.counted, true)
      assert.equal(browser.seen.legacyView, 0)
      const press = label => browser.evaluate(`(() => {
        const player = document.querySelector('video[src]:not([hidden])')
        const scope = ${mobile} ? player.closest('section') : document
        scope.querySelector('button[aria-label="' + ${JSON.stringify(label)} + '"]').click()
      })()`)
      const targetPath = '/api/posts/' + first.result.postId
      await Promise.all([press('Thích bài đăng'), press('Lưu bài đăng')])
      await until(() => browser.seen.actions.length === 2, 'independent like and save requests')
      assert.deepEqual([...browser.seen.actions].sort(), [targetPath + '/like', targetPath + '/save'])
      await until(() => browser.evaluate(`(() => {
        const player = document.querySelector('video[src]:not([hidden])')
        const scope = ${mobile} ? player.closest('section') : document
        return ['Thích bài đăng', 'Lưu bài đăng'].every(label =>
          scope.querySelector('button[aria-label="' + label + '"]').getAttribute('aria-pressed') === 'true')
      })()`), 'like and save are both selected')
      const actions = ['like', 'save', 'share']
      const labels = ['Thích bài đăng', 'Lưu bài đăng', 'Chia sẻ']
      for (const [i, label] of labels.entries()) {
        await press(label)
        await until(() => browser.seen.actions.length > i + 2, label)
        assert.equal(browser.seen.actions[i + 2], targetPath + '/' + actions[i])
      }
      await until(async () => await activeCount(browser) === 0, 'share dialog pauses media')
      await browser.evaluate(`Array.from(document.querySelectorAll('dialog button')).find(
        button => /sao chép/i.test(button.textContent)
      ).click()`)
      await until(() => browser.evaluate("document.body.innerText.includes('Đã sao chép liên kết.')"), 'clipboard feedback')
      assert.equal(await browser.evaluate('navigator.clipboard.readText()'), app + '/home')
      await browser.evaluate("document.querySelector('dialog[open]').close()")
      await until(async () => await activeCount(browser) === 1, 'playback after share closes')
      await browser.evaluate(`{
        const player = document.querySelector('video[src]:not([hidden])')
        const scope = ${mobile} ? player.closest('section') : document
        scope.querySelector('a[href="/home/comments"]').click()
      }`)
      await until(async () => await activeCount(browser) === 0, 'comments pause media')
      const comment = 'QA feed comment ' + Date.now()
      const reply = 'QA feed reply ' + Date.now()
      async function sendComment(label, message) {
        const selector = `input[aria-label="${label}"]`
        await until(() => browser.evaluate(`Boolean(document.querySelector(${JSON.stringify(selector)}))`), label)
        await browser.evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`)
        await browser.send('Input.insertText', { text: message })
        await browser.evaluate(`document.querySelector(${JSON.stringify(selector)}).form.requestSubmit()`)
      }
      await sendComment('Viết bình luận', comment)
      await until(() => browser.evaluate(`document.body.innerText.includes(${JSON.stringify(comment)})`), 'comment appears')
      const row = `Array.from(document.querySelectorAll('[data-comment-id]')).find(
        element => element.textContent.includes(${JSON.stringify(comment)})
      )`
      const commentId = await browser.evaluate(`${row}.dataset.commentId`)
      await browser.evaluate(`Array.from(${row}.querySelectorAll('button')).find(
        button => button.textContent === 'Trả lời'
      ).click()`)
      await sendComment('Viết phản hồi', reply)
      await until(() => browser.evaluate(`document.body.innerText.includes(${JSON.stringify(reply)})`), 'reply appears')
      await browser.evaluate(`${row}.querySelector('button[aria-label^="Thích bình luận của "]').click()`)
      await until(() => browser.seen.actions.length === 8, 'post and comment interaction requests')
      const commentPath = '/api/posts/' + first.result.postId + '/comments'
      assert.deepEqual(browser.seen.actions.slice(5), [commentPath, commentPath, commentPath + '/' + commentId + '/like'])
      await browser.evaluate('history.back()')
      await until(() => current(browser), 'return to the comment anchor')
      const detail = await browser.evaluate(`fetch('/api/posts/' + ${JSON.stringify(first.result.postId)})
        .then(response => response.json())`)
      const openOptions = () => press(mobile ? 'Tạm dừng' : 'Tùy chọn bài đăng')
      const dialogAction = label => until(() => browser.evaluate(`(() => {
        const label = ${JSON.stringify(label)}
        const button = Array.from(document.querySelectorAll('dialog[open] button')).find(
          button => button.textContent.trim() === label || button.getAttribute('aria-label') === label
        )
        if (!button || button.disabled) return false
        button.click()
        return true
      })()`), label)
      await openOptions()
      await dialogAction('Báo cáo bài đăng')
      await browser.evaluate("document.querySelector('input[name=report-reason]').click()")
      await dialogAction('Gửi báo cáo')
      await until(() => browser.evaluate("document.body.innerText.includes('Đã gửi báo cáo.')"), 'report succeeds')
      const reports = await browser.evaluate("fetch('/api/reports/me').then(response => response.json())")
      assert.ok(reports.some(report => report.targetId === first.result.postId))
      await browser.evaluate("document.querySelector('dialog[open]').close()")
      await browser.evaluate(`{
        window.qaOldPlayer = document.querySelector('video[src]:not([hidden])')
        document.querySelector(${JSON.stringify(mobile ? 'a[href="/search"]' : 'a[aria-label^="Trang cá nhân của "]')}).click()
      }`)
      await until(() => browser.evaluate("location.pathname !== '/home' && qaOldPlayer.paused && !qaOldPlayer.hasAttribute('src')"), 'detached media released')
      await browser.evaluate('history.back()')
      const sourceBeforeBlock = await until(() => current(browser), 'return to the block target')
      await openOptions()
      await dialogAction('Chặn người dùng này')
      await dialogAction('Chặn người dùng')
      await until(async () => {
        const source = await current(browser)
        return source && source !== sourceBeforeBlock
      }, 'active card revalidated after block')
      const postPath = '/api/posts/' + first.result.postId
      assert.equal(await browser.evaluate(`fetch(${JSON.stringify(postPath)}).then(response => response.status)`), 404)
      assert.equal(await browser.evaluate(`fetch('/api/blocks/' + ${JSON.stringify(detail.authorId)}, { method: 'DELETE' })
        .then(response => response.status)`), 204)
      const oldItem = first.url.replace(/\/watch$/, '')
      assert.equal(await browser.evaluate(`fetch(${JSON.stringify(oldItem)}).then(response => response.status)`), 404)
      console.log('PLAYBACK', JSON.stringify({ mobile, ...first, attempts: 2 }))
    }
  } finally {
    for (const id of contexts) await root.send('Target.disposeBrowserContext', { browserContextId: id }).catch(() => {})
    root.close()
  }
  process.exit(0)
}

if (process.env.VIDEO_FEED_QA_MODE === 'retry') {
  try {
    const token = await session('retry')
    for (const failure of ['offline', 401, 429, 503]) {
      const browser = await tab(token, false, failure)
      try {
        await until(() => browser.evaluate("Array.from(document.querySelectorAll('button')).some(button => button.textContent.includes('Thử lại'))"), 'feed retry action')
      } catch (error) {
        console.log('RETRY_DIAGNOSTICS', await browser.evaluate('({ failure: window.__qaFeedFailure, text: document.body.innerText.slice(0, 350) })'))
        throw error
      }
      await browser.evaluate("Array.from(document.querySelectorAll('button')).find(button => button.textContent.includes('Thử lại')).click()")
      await until(() => current(browser), 'media after retry')
      assert.equal(browser.seen.open, 1)
      console.log('RETRY', failure, 'PASS')
    }
    const browser = await tab(token, false, 'page-timeout')
    await until(() => current(browser), 'first video before page timeout')
    let anchor
    for (let i = 0; i < 6; i++) anchor = await move(browser, 'ArrowDown')
    await until(() => browser.evaluate("document.body.innerText.includes('Thử lại')"), 'page retry action')
    assert.equal(await current(browser), anchor)
    await browser.evaluate("Array.from(document.querySelectorAll('button')).find(button => button.textContent.includes('Thử lại')).click()")
    await until(() => browser.evaluate('window.__qaRetriedCursor === window.__qaFailedCursor'), 'retry uses the original cursor')
    assert.equal(await current(browser), anchor)
    for (let i = 0; i < 5; i++) await move(browser, 'ArrowDown')
    assert.equal(browser.seen.open, 1)
    assert.equal(browser.seen.newPages, 1)
    console.log('RETRY page-timeout PASS')
    const expired = await tab(token, false, 'page-expired')
    await until(() => current(expired), 'first video before injected expiry')
    for (let i = 0; i < 5; i++) await move(expired, 'ArrowDown')
    await key(expired, 'ArrowDown')
    await until(() => expired.evaluate("document.body.innerText.includes('Phiên lướt đã hết hạn.')"), 'expiry action')
    assert.equal(expired.seen.open, 1)
    await expired.evaluate("Array.from(document.querySelectorAll('button')).find(button => button.textContent.includes('Tải feed mới')).click()")
    await until(() => expired.seen.open === 2, 'explicit reload after expiry')
    await until(() => current(expired), 'new session playback after expiry')
    console.log('RETRY page-expired PASS')
  } finally {
    for (const id of contexts) await root.send('Target.disposeBrowserContext', { browserContextId: id }).catch(() => {})
    root.close()
  }
  process.exit(0)
}

try {
  const a = await session('a')
  const b = await session('b')
  const desktop = await tab(a)
  const first = await until(() => current(desktop), 'desktop first video')
  const desktopAssets = [first]
  await until(() => desktop.seen.watches > 0, 'qualified watch')
  await click(desktop, 'Thích bài đăng')
  await click(desktop, 'Lưu bài đăng')
  await click(desktop, 'Chia sẻ')
  await until(() => desktop.seen.actions.length >= 3, 'like, save and share responses')
  assert.equal(desktop.seen.actions.length, 3)
  assert.equal(new Set(desktop.seen.actions.map(url => url.split('/')[3])).size, 1)
  await until(async () => await activeCount(desktop) === 0, 'pause on share dialog')
  await desktop.evaluate("document.querySelector('dialog[open]').close()")
  await until(async () => await activeCount(desktop) === 1, 'resume after share dialog')
  await desktop.send('HeapProfiler.collectGarbage')
  const before = await desktop.send('Runtime.getHeapUsage')
  for (let i = 0; i < 24; i++) {
    desktopAssets.push(await move(desktop, 'ArrowDown'))
    assert.ok(await activeCount(desktop) <= 1)
    assert.ok(await desktop.evaluate("document.querySelectorAll('video[src]').length <= 2"))
  }
  assert.equal(new Set(desktopAssets).size, desktopAssets.length)
  assert.ok(desktop.seen.newPages >= 2)
  const anchor = desktopAssets.at(-1)
  for (let i = 0; i < 40; i++) {
    await move(desktop, 'ArrowUp')
    await move(desktop, 'ArrowDown')
  }
  assert.equal(await current(desktop), anchor)
  await desktop.send('HeapProfiler.collectGarbage')
  const after = await desktop.send('Runtime.getHeapUsage')
  assert.equal(desktop.seen.legacyView, 0)
  assert.equal(desktop.seen.open, 1)
  await desktop.evaluate("document.querySelector('a[href=\"/home/comments\"]').click()")
  await until(async () => await activeCount(desktop) === 0, 'pause on comments')
  await desktop.evaluate('history.back()')
  assert.equal(await until(() => current(desktop), 'restored anchor'), anchor)
  console.log('DESKTOP', JSON.stringify({ transitions: 104, unique: desktopAssets.length, ...desktop.seen, heapBefore: before.usedSize, heapAfter: after.usedSize }))
  const replayAccount = await session('replay')
  const replaySeed = await tab(replayAccount)
  assert.equal(await until(() => current(replaySeed), 'first video for replay fixture'), first)
  await until(() => replaySeed.seen.watches === 1, 'one watch before opening the second context')
  await click(replaySeed, 'Tạm dừng')
  const anotherDevice = await tab(replayAccount)
  const rankedFirst = await until(() => current(anotherDevice), 'same account on second browser context')
  assert.notEqual(rankedFirst, first)
  console.log('SECOND_CONTEXT', { first: rankedFirst.split('/').at(-1) })
  const unseen = [rankedFirst]
  for (let i = 1; i < 29; i++) unseen.push(await move(anotherDevice, 'ArrowDown'))
  assert.equal(new Set(unseen).size, 29)
  assert.ok(!unseen.includes(first))
  await until(() => anotherDevice.evaluate("document.body.innerText.includes('Bạn đã xem hết video mới.')"), 'new feed exhausted')
  await anotherDevice.evaluate("Array.from(document.querySelectorAll('button')).find(button => button.textContent === 'Xem lại').click()")
  await until(() => anotherDevice.seen.newPages === 3, 'replay page requested')
  await sleep(300)
  assert.equal(await move(anotherDevice, 'ArrowDown'), first)
  await until(() => anotherDevice.evaluate("document.body.innerText.includes('Bạn đã đến cuối bảng tin.')"), 'replay exhausted')
  console.log('REPLAY', { unseen: unseen.length, replayedFirst: true })
  const mobile = await tab(b, true)
  const mobileFirst = await until(() => current(mobile), 'mobile first video')
  assert.equal(mobileFirst, first)
  const mobileAssets = [mobileFirst]
  await mobile.send('HeapProfiler.collectGarbage')
  const mobileBefore = await mobile.send('Runtime.getHeapUsage')
  for (let i = 0; i < 22; i++) {
    const prev = mobileAssets.at(-1)
    await swipe(mobile, true)
    if(i===0) console.log('MOBILE_SCROLLER', await mobile.evaluate("document.querySelector('[class*=snap-mandatory]').scrollTop"))
    const video = await until(async () => {
      const now = await current(mobile)
      return now && now !== prev ? now : ''
    }, 'mobile swipe ' + i)
    mobileAssets.push(video)
    assert.ok(await activeCount(mobile) <= 1)
  }
  assert.equal(new Set(mobileAssets).size, mobileAssets.length)
  assert.equal(mobile.seen.legacyView, 0)
  assert.ok(mobile.seen.newPages >= 2)
  for (let i = 0; i < 78; i++) {
    const previous = await current(mobile)
    await swipe(mobile, i % 2 === 1)
    await until(async () => {
      const source = await current(mobile)
      return source && source !== previous
    }, 'mobile reverse scroll ' + i)
    assert.ok(await activeCount(mobile) <= 1)
    assert.ok(await mobile.evaluate("document.querySelectorAll('video[src]').length <= 2"))
  }
  assert.equal(await current(mobile), mobileAssets.at(-1))
  await mobile.send('HeapProfiler.collectGarbage')
  const mobileAfter = await mobile.send('Runtime.getHeapUsage')
  console.log('MOBILE', JSON.stringify({
    transitions: 100, swipes: 100, unique: mobileAssets.length, ...mobile.seen,
    heapBefore: mobileBefore.usedSize, heapAfter: mobileAfter.usedSize,
  }))
} finally {
  for (const id of contexts) await root.send('Target.disposeBrowserContext', { browserContextId: id }).catch(() => {})
  root.close()
}
