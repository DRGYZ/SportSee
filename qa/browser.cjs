const assert = require('node:assert/strict')
const path = require('node:path')
const engine = process.argv[2] ?? 'chromium'
const motion = process.argv.includes('--motion')
assert(['chromium', 'firefox', 'webkit'].includes(engine), 'Unknown browser engine')
const browserType = require('playwright-core')[engine]

const origin = 'http://localhost'
const root = path.resolve(__dirname, '../frontend/dist')

const pages = require('node:fs').readFileSync(path.join(root, 'index.html'), 'utf8').includes('/SportSee/assets/')
const base = pages ? '/SportSee' : ''

// Chromium emits readable page dictionaries. Check pagination without
// writing files or adding a PDF parser to the project.
async function checkPaper(page, label, expected = 1) {
  if (engine !== 'chromium' || page.viewportSize().width !== 320) return
  await page.evaluate(() => document.fonts.ready)
  // Check scroll restoration around actual printing. In WebKit focus
  // alone can scroll a frame later, even though no PDF was requested.
  const position = await page.evaluate(() => scrollY)
  for (const format of ['A4', 'Letter']) {
    const pdf = await page.pdf({
      format, margin: { top: '12mm', bottom: '12mm', left: '12mm', right: '12mm' },
    })
    const count = pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length
    assert.equal(count, expected, label + ' on ' + format)
    assert.equal(await page.evaluate(() => scrollY), position, label + ' scroll after ' + format)
    console.log(format, label, count)
  }
}

async function audit(page, state) {
  if (!process.argv.includes('--axe')) return
  if (!await page.evaluate(() => Boolean(window.axe))) {
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') })
  }
  const issues = await page.evaluate(async () => {
    const { violations } = await window.axe.run()
    return violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => [node.target, node.failureSummary]) }))
  })
  console.log(engine, page.viewportSize().width, state, 'axe', issues.length)
  assert.deepEqual(issues, [])
}

async function check(page) {
  await checkStartupRecovery(page)
  await checkPreferences(page)
  await checkReports(page)
  const pin = page.locator('.activity-pin')
  const current = page.locator('.sidebar-icon-link[aria-current=location]')
  await checkDashboard(page, pin, current)
  await checkCommunity(page, pin, current)
  await checkRosterLinks(page)
  await checkLightMode(page)
  await checkChartFailure(page)
}

async function checkStartupRecovery(page) {
  await page.route('**/assets/index-*.js', route => route.abort(), { times: 1 })
  const direct = origin + base + '/user/12/#activity'
  await page.goto(direct)
  await page.getByRole('button', { name: 'Recharger la page' }).click()
  await page.locator('#activity:focus').waitFor()
  assert.equal(page.url(), direct)
  if (page.viewportSize().width === 320) {
    // Keep the date controls under the same finger while the heading swaps fonts.
    let releaseFont
    const fontPending = new Promise(resolve => { releaseFont = resolve })
    await page.route('**/*.woff2', async route => {
      await fontPending
      await route.fallback()
    }, { times: 1 })
    const controls = page.locator('.day-scrubber-group')
    let top
    try {
      await page.goto(origin + base + '/user/12/', { waitUntil: 'domcontentloaded' })
      await controls.waitFor()
      top = await controls.evaluate(el => el.offsetTop)
    } finally {
      releaseFont()
    }
    await page.evaluate(() => document.fonts.ready)
    // Local fallback faces may be unavailable under privacy restrictions.
    if (await page.evaluate(() => Array.from(document.fonts).some(face =>
      face.family.includes('Barlow Fallback') && face.status === 'loaded'))) {
      assert(Math.abs(await controls.evaluate(el => el.offsetTop) - top) <= 1)
    }
    await page.goto(direct)
    await page.locator('#activity:focus').waitFor()
    let resume
    const pendingEntry = new Promise(resolve => { resume = resolve })
    await page.route('**/assets/index-*.js', async route => {
      await pendingEntry
      await route.fallback()
    }, { times: 1 })
    try {
      await page.reload({ waitUntil: 'commit' })
      await page.getByText(/Le chargement prend/).waitFor({ timeout: 7000 })
      assert(await page.locator('#startup-retry').isVisible())
    } finally {
      resume()
    }
    await page.locator('#activity:focus').waitFor()
    assert.equal(await page.locator('#startup-retry').count(), 0)
    assert.equal(page.url(), direct)
  }
}

async function checkPreferences(page) {
  // Simulate denied access before the layout even reads preferences.
  await page.addInitScript(() => {
    if (location.search === '?blocked') Object.defineProperty(window, 'localStorage', {
      get() { throw new DOMException('Unavailable', 'SecurityError') },
    })
  })
  await page.goto(origin + base + '/settings/?blocked')
  await page.getByText('Choix temporaires', { exact: false }).waitFor()
  await page.locator('select').selectOption('18')
  await page.locator('.view-choice ~ a').click()
  await page.locator('#activity').waitFor()
  assert.match(await page.locator('main').innerText(), /Cecilia/)
  const closed = page.locator('.readings:not([open]) summary')
  await closed.focus()
  await closed.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await checkPaper(page, 'unopened report')
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')))
  await page.emulateMedia({ media: 'print' })
  assert.equal(await page.title(), 'Bilan individuel · SportSee')
  assert.equal(await page.locator('.print-report table:visible').count(), 4)
  assert.doesNotMatch(await page.locator('body').innerText(), /Karl|Cecilia|[0-9] ans/i)
  await page.emulateMedia({ media: 'screen' })
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')))
  await page.locator('.print-report').waitFor({ state: 'detached' })
  assert.equal(await page.title(), 'Cecilia · SportSee')
  assert(await closed.isVisible())
  assert(!await page.evaluate(() => history.state.report))
  await page.goto(origin + base + '/settings/')
  const skip = page.locator('.skip-link')
  await skip.waitFor({ state: 'attached' })
  await audit(page, 'Réglages')
  await page.keyboard.press('Tab')
  await page.locator('.skip-link:focus').waitFor()
  await page.keyboard.press('Enter')
  await page.locator('main:focus').waitFor()
  // A second document on the same origin updates the saved preferences.
  await page.evaluate(async () => {
    const frame = document.createElement('iframe')
    frame.hidden = true
    frame.src = location.href
    const ready = new Promise(resolve => { frame.onload = resolve })
    document.body.append(frame)
    await ready
    frame.contentWindow.localStorage.setItem('sportsee-view', JSON.stringify({ profile: '18', tables: false }))
    frame.remove()
  })
  await page.waitForFunction(() => document.querySelector('select')?.value === '18')
  await page.getByLabel('Ouvrir les tableaux').check()
  await page.reload()
  await page.locator('.view-choice ~ a').click()
  await page.locator('details[open] table').first().waitFor()
  assert.match(await page.locator('main').innerText(), /Cecilia/)
  await page.goto(origin + base + '/')
  await page.locator('#activity').waitFor()
  assert.equal(new URL(page.url()).pathname, base + '/user/18/')
  const toggle = page.locator('.weekly-toggle')
  const details = page.locator('#weekly-details')
  if (page.viewportSize().width <= 820) {
    assert(await details.isHidden())
    await toggle.press('Enter')
    assert.equal(await details.locator('article:visible').count(), 3)
    await toggle.press('Space')
    assert(await details.isHidden())
  } else {
    assert(await toggle.isHidden())
    assert(await details.isVisible())
  }
}

async function checkReports(page) {
  await page.goto(origin + base + '/user/12/#sessions')
  await page.locator('#sessions:focus').waitFor()
  assert.equal(await page.title(), 'Karl · SportSee')
  const breakdown = page.locator('.fuel-details')
  await breakdown.locator('summary').press('Enter')
  assert((await breakdown.innerText()).includes('155 g × 4 kcal/g = 620 kcal'))
  assert.match(await breakdown.innerText(), /2\s230 kcal/)
  await breakdown.locator('summary').press('Enter')
  await page.emulateMedia({ forcedColors: 'active' })
  const ticks = page.locator('#activity .day-scrub-btn')
  await ticks.last().waitFor()
  assert.deepEqual(await ticks.allTextContents(), ['Mer', 'Jeu', 'Ven', 'Sam', 'Dim', 'Lun', 'Mar'])
  assert(await ticks.evaluateAll(nodes => nodes.every((tick, index) =>
    !index || tick.getBoundingClientRect().left >= nodes[index - 1].getBoundingClientRect().right)))
  const barColor = selector => page.locator(selector).first().evaluate(path => getComputedStyle(path).fill)
  assert.notEqual(await barColor('.mass-bars path'), await barColor('.energy-bars path'))
  await page.emulateMedia({ forcedColors: 'none' })
  const download = page.waitForEvent('download')
  await page.locator('.readings a[download]').click()
  const csv = await download
  assert.equal(csv.suggestedFilename(), 'sportsee-12-2020-07-01.csv')
  const lines = require('node:fs').readFileSync(await csv.path(), 'utf8').trim().split('\r\n')
  assert.equal(lines.length, 8)
  const range = page.locator('.report-range select')
  await range.first().selectOption('1')
  await range.last().selectOption('3')
  assert.match(await page.locator('.report-total').innerText(), /3 relevés sur 3 jours · 790 kcal au total · Écart de poids \+1 kg/)
  assert.equal(await page.locator('.reading-grid time').count(), 3)
  // Equal scores need the same fraction of the radar on both profiles,
  // even when the responsive container changes size.
  async function checkSpeed(points) {
    const panel = page.locator('.performance-radar-panel')
    await panel.getByText('Échelle de 0 à 250 pts').waitFor()
    const dot = panel.locator('.recharts-dot').nth(1)
    const fraction = await dot.evaluate(el => {
      const ring = el.closest('svg').querySelector('.recharts-polar-grid-concentric-polygon:last-child')
      const dx = Number(el.getAttribute('cx')) - Number(ring.getAttribute('cx'))
      const dy = Number(el.getAttribute('cy')) - Number(ring.getAttribute('cy'))
      return Math.hypot(dx, dy) / Number(ring.getAttribute('radius'))
    })
    assert(Math.abs(fraction - points / 250) < .001)
  }
  await checkSpeed(200)
  const filtered = page.waitForEvent('download')
  await page.locator('.readings a[download]').click()
  const extract = await filtered
  assert.equal(extract.suggestedFilename(), 'sportsee-12-2020-07-02_2020-07-04.csv')
  assert.deepEqual(require('node:fs').readFileSync(await extract.path(), 'utf8').trim().split('\r\n').slice(1), lines.slice(2, 5))
  await page.emulateMedia({ media: 'print' })
  assert(await page.locator('.report-range').isHidden())
  assert(await page.locator('.report-total').isVisible())
  await page.emulateMedia({ media: 'screen' })
  await page.locator('.profile-switcher a[href$="/user/18"]').click()
  await page.locator('.dashboard-first-name').filter({ hasText: 'Cecilia' }).waitFor()
  await checkSpeed(220)
  await breakdown.locator('summary').click()
  assert.match(await breakdown.innerText(), /2\s040 kcal/)
  await breakdown.locator('summary').click()
  assert.equal(await range.first().inputValue(), '0')
  await page.evaluate(() => {
    const outgoing = document.querySelector('.readings')
    window.addEventListener('popstate', () => outgoing.dispatchEvent(new Event('toggle')),
      { capture: true, once: true })
  })
  await page.goBack()
  await page.locator('.dashboard-first-name').filter({ hasText: 'Karl' }).waitFor()
  assert.deepEqual(await range.evaluateAll(nodes => nodes.map(node => node.value)), ['1', '3'])
  await page.reload()
  await page.locator('.readings[open]').waitFor()
  assert.equal(await page.locator('.reading-grid time').count(), 3)
  await page.goto(origin + base + '/settings/')
  await page.goBack()
  await page.locator('.readings[open]').waitFor()
  assert.equal(await range.first().inputValue(), '1')
  assert.equal(await range.last().inputValue(), '3')
  assert.equal(await page.locator('.reading-grid time').count(), 3)
  assert.deepEqual(await page.evaluate(() => history.state.report),
    { id: 12, from: '2020-07-02', to: '2020-07-04' })
  // A chart shortcut keeps the athlete mounted across history entries.
  await page.locator('.sidebar-icon-link[href$="#activity"]').click()
  await page.locator('#activity:focus').waitFor()
  assert.equal(await range.first().inputValue(), '1')
  await range.first().selectOption('2')
  await page.waitForFunction(() => history.state.report?.from === '2020-07-03')
  await page.goBack()
  await page.waitForFunction(() => document.querySelector('.report-range select')?.value === '1')
  assert.equal(await page.evaluate(() => history.state.report.from), '2020-07-02')
  await page.goForward()
  await page.waitForFunction(() => document.querySelector('.report-range select')?.value === '2')
  assert.equal(await page.evaluate(() => history.state.report.from), '2020-07-03')
  await page.goBack()
  await page.waitForFunction(() => document.querySelector('.report-range select')?.value === '1')
  await range.first().selectOption('5')
  assert.equal(await range.last().inputValue(), '5')
  assert.equal(await page.locator('.report-total').innerText(), '1 relevé · 162 kcal')
  await range.first().evaluate(async select => {
    for (let i = 0; i < 130; i++) {
      select.value = String(i === 129 ? 4 : 1 + i % 3)
      select.dispatchEvent(new Event('change', { bubbles: true }))
      await Promise.resolve()
    }
  })
  assert.equal(await page.locator('.reading-grid time').count(), 2)
  await page.waitForFunction(() => history.state.report?.from === '2020-07-05')
  await range.last().selectOption('6')
  await page.getByRole('button', { name: 'Comparer à la période précédente' }).press('Enter')
  const pair = page.locator('#period-pair')
  await audit(page, 'Périodes consécutives')
  await page.emulateMedia({ forcedColors: 'active' })
  assert.deepEqual(await pair.locator('.period-track span').evaluateAll(bars =>
    bars.map(bar => getComputedStyle(bar).borderTopStyle)), ['none', 'double'])
  await page.emulateMedia({ forcedColors: 'none' })
  assert.deepEqual(await pair.locator('strong').allTextContents(), ['-78 kcal', '-5 kg', '790 kcal', '712 kcal'])
  assert(await pair.evaluate(el => {
    const [before, now] = el.querySelectorAll('.period-track span')
    return el.scrollWidth <= el.clientWidth &&
      Math.abs(now.getBoundingClientRect().width / before.getBoundingClientRect().width - 712 / 790) < .01
  }))
  const exportRows = await page.locator('.readings a[download]').getAttribute('href')
  assert.deepEqual(decodeURIComponent(exportRows).trim().split('\r\n').slice(1), lines.slice(5, 8))
  await page.emulateMedia({ media: 'print' })
  assert(await pair.isHidden())
  assert.equal(await page.locator('.reading-grid time').count(), 3)
  await page.emulateMedia({ media: 'screen' })
  await page.getByRole('button', { name: 'Toute la période' }).click()
  assert(await pair.isHidden())
  assert.equal(await page.locator('.reading-grid time').count(), 7)
  assert.equal(lines[1], '2020-07-01;80;240;45')
  await page.emulateMedia({ media: 'print' })
  assert.equal(await page.locator('.reading-grid table:visible').count(), 4)
  assert(await page.locator('.dashboard').isHidden())
  assert(await page.locator('.reading-actions').isHidden())
  assert.match(await page.locator('.report-heading').innerText(), /12 %/)
  assert.doesNotMatch(await page.locator('body').innerText(), /Karl|Cecilia/i)
  await checkPaper(page, 'individual report')
  await page.emulateMedia({ media: 'screen' })
}

async function checkDashboard(page, pin, current) {
  assert.equal(await page.locator('.keydata-bar').count(), 3)
  assert.match(await page.locator('.keydata-card').first().innerText(), /1\s930/)
  const radar = page.locator('.performance-radar-chart')
  await radar.locator('text tspan').first().waitFor()
  assert.equal(await radar.getAttribute('aria-label'),
    'Intensité 90, Vitesse 200, Force 50, Endurance 140, Énergie 120, Cardio 80')
  assert.deepEqual(await radar.locator('text tspan').allTextContents(), ['90', '200', '50', '140', '120', '80'])
  const spacing = await page.addStyleTag({ content:
    'html{font-size:150%!important} *{letter-spacing:.12em!important;line-height:1.5!important;word-spacing:.16em!important}' })
  await page.waitForFunction(() => getComputedStyle(document.documentElement).fontSize === '24px')
  for (const selector of ['.top-header', '.reading-grid', '.macro-cards-list', '.profile-switcher']) {
    assert(await page.locator(selector).evaluate(el => el.scrollWidth <= el.clientWidth + 1), selector)
  }
  assert(await radar.evaluate(chart => {
    const bounds = chart.getBoundingClientRect()
    return [...chart.querySelectorAll('text')].every(tick => {
      const rect = tick.getBoundingClientRect()
      return rect.left >= bounds.left && rect.right <= bounds.right &&
        rect.top >= bounds.top && rect.bottom <= bounds.bottom
    })
  }))
  await spacing.evaluate(el => el.remove())
  const activity = page.locator('.day-scrubber-group button[tabindex="0"]')
  const session = page.locator('.session-days button[tabindex="0"]')
  await audit(page, 'Activité')
  const measures = page.getByRole('group', { name: 'Mesures du graphique' })
  await page.evaluate(() => window.scrollTo(0, 0))
  const chartArea = page.locator('.activity-chart-content')
  const activityBox = await chartArea.boundingBox()
  // Scrolling can dispatch mousemove under a stationary cursor in WebKit.
  await page.mouse.move(activityBox.x + activityBox.width * .3, page.viewportSize().height / 2 - 40)
  const before = await page.locator('.day-summary').innerText()
  await chartArea.evaluate(node => node.scrollIntoView({ block: 'center' }))
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  assert.equal(await page.locator('.day-summary').innerText(), before)
  for (const [label, mass, energy, tick] of [
    ['Calories (kcal)', 0, 7, '390'],
    ['Poids (kg)', 7, 0, '82'],
    ['Les deux', 7, 7, activityBox.width >= 500 ? '82 kg' : '82'],
  ]) {
    const button = measures.getByRole('button', { name: label })
    await button.press('Enter')
    assert.equal(await button.getAttribute('aria-pressed'), 'true')
    await page.locator('#activity svg').getByText(tick, { exact: true }).first().waitFor()
    assert.equal(await page.locator('.mass-bars path').count(), mass)
    assert.equal(await page.locator('.energy-bars path').count(), energy)
    // A hidden second axis used to push the visible tick labels outside the SVG.
    const dual = activityBox.width >= 500 && mass && energy
    const axis = page.locator('#activity svg text:is([orientation="right"], [orientation="left"])')
    assert.equal(await axis.count(), dual ? 6 : 3)
    if (dual) assert.deepEqual(await axis.allTextContents(), ['75 kg', '78,5 kg', '82 kg', '0 kcal', '195 kcal', '390 kcal'])
    assert(await axis.evaluateAll(labels => labels.every(label => {
      const bounds = label.ownerSVGElement.getBoundingClientRect()
      const box = label.getBoundingClientRect()
      return box.left >= bounds.left && box.right <= bounds.right && box.bottom <= bounds.bottom + 1
    })))
    assert(await page.locator('#activity').evaluate(chart => {
      const centers = selector => Array.from(chart.querySelectorAll(selector), el => {
        const rect = el.getBoundingClientRect()
        return rect.left + rect.width / 2
      })
      const weights = centers('.mass-bars path')
      const calories = centers('.energy-bars path')
      return centers('.day-scrubber-group button').every((button, i) => {
        const middle = weights.length && calories.length
          ? (weights[i] + calories[i]) / 2
          : (weights[i] ?? calories[i])
        return Math.abs(button - middle) < 2
      })
    }))
    assert.equal(await page.locator('.day-summary').innerText(), before)
  }
  for (const modifier of ['altKey', 'shiftKey']) {
    assert(await activity.evaluate((button, key) => button.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'ArrowLeft', [key]: true, cancelable: true, bubbles: true,
    })), modifier))
  }
  await activity.press('Home')
  assert(await activity.evaluate(el => el.matches(':first-child:focus')))
  const secondDay = await page.locator('.day-scrubber-group button').nth(1).boundingBox()
  const bars = await chartArea.boundingBox()
  await page.mouse.move(secondDay.x + secondDay.width / 2, bars.y + bars.height / 2)
  await page.locator('.activity-tooltip').waitFor()
  await page.keyboard.press('End')
  await page.locator('.activity-tooltip').waitFor({ state: 'hidden' })
  assert.match(await page.locator('.day-summary').innerText(), /07\/07\/2020/)
  await page.mouse.move(0, 0)
  await activity.press('Home')
  assert.deepEqual(await page.locator('.session-days button').allTextContents(), ['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di'])
  assert.equal(await page.getByRole('button', { name: /^Mercredi · 45 min/ }).count(), 1)
  // A mouse hover changes selection without stealing focus. The next
  // arrow must still advance if it lands on that already-selected day.
  const monday = page.locator('.session-days button').first()
  await monday.focus()
  const tuesday = page.locator('.session-days button').nth(1)
  await tuesday.scrollIntoViewIfNeeded()
  const plot = page.locator('.average-sessions-content')
  await plot.scrollIntoViewIfNeeded()
  const box = await plot.boundingBox()
  const dayBox = await tuesday.boundingBox()
  const centre = dayBox.x + dayBox.width / 2
  await page.mouse.move(centre, box.y + box.height / 2)
  await page.locator('.session-days button:nth-child(2).is-active').waitFor()
  const dot = await plot.locator('.session-point circle').boundingBox()
  assert(Math.abs(dot.x + dot.width / 2 - centre) < 2)
  assert(await monday.evaluate(el => el.matches(':focus')))
  await page.keyboard.press('ArrowRight')
  assert(await tuesday.evaluate(el => el.matches(':focus')))
  await session.press('End')
  assert.equal(await plot.innerText(), '60 min')
  assert.match(await page.getByTestId('sessions-day-readout').innerText(), /Dim.*60 min/)
  const sunday = await page.locator('.session-days button').last().boundingBox()
  const selectedDot = await plot.locator('.session-point circle').boundingBox()
  assert(Math.abs(selectedDot.x + selectedDot.width / 2 - sunday.x - sunday.width / 2) < 2)
  await page.mouse.move(0, 0)
  assert.match(await page.locator('.day-summary').innerText(), /05\/07\/2020/)
  await session.press('ArrowRight')
  assert.match(await page.locator('.day-summary').innerText(), /06\/07\/2020/)
  await activity.press('Home')
  assert.match(await page.locator('.day-summary').innerText(), /01\/07\/2020.*45 min/s)
  assert.match(await page.getByTestId('sessions-day-readout').innerText(), /Mer.*45 min/)

  await pin.press('Enter')
  await page.locator('.day-scrub-btn[data-pinned]:focus').waitFor()
  await page.keyboard.press('End')
  assert.match(await page.locator('.activity-difference').innerText(), /01\/07\/2020.*-4 kg · \+150 kcal/s)
  const guide = page.locator('.pinned-level line')
  for (const [label, bars, value] of [
    ['Poids (kg)', '.mass-bars path', '80 kg'], ['Calories (kcal)', '.energy-bars path', '240 kcal'],
  ]) {
    await measures.getByRole('button', { name: label }).press('Enter')
    assert.equal(await page.locator('.activity-reference').innerText(), '01/07/2020 · ' + value)
    const top = (await page.locator(bars).first().boundingBox()).y
    const line = await guide.boundingBox()
    assert(Math.abs(line.y + line.height / 2 - top) < 0.5)
  }
  await measures.getByRole('button', { name: 'Les deux' }).press('Enter')
  assert.equal(await guide.count(), 0)
  await activity.press('ArrowLeft')
  await page.locator('.activity-report').press('Enter')
  await page.locator('.readings[open] summary:focus').waitFor()
  assert.equal(await page.locator('.reading-grid time').count(), 6)
  assert.equal(await page.locator('.readings a[download]').getAttribute('download'), 'sportsee-12-2020-07-01_2020-07-06.csv')
  await pin.press('Enter')
  assert.equal(await page.locator('.activity-difference').count(), 0)
  const inspectRange = page.locator('.inspect-range')
  const bounds = page.locator('.report-period select')
  await bounds.first().selectOption('2')
  await bounds.last().selectOption('4')
  await inspectRange.press('Enter')
  await page.locator('#activity .day-scrub-btn:focus[aria-pressed=true]').waitFor()
  assert.match(await pin.innerText(), /03\/07\/2020/)
  assert.match(await page.locator('.day-summary strong').innerText(), /05\/07\/2020/)
  assert.match(await page.getByTestId('sessions-day-readout').innerText(), /Dim.*60 min/)
  await bounds.last().selectOption('2')
  await inspectRange.click()
  await page.locator('#activity .day-scrub-btn:focus[aria-pressed=true]').waitFor()
  assert.match(await page.locator('.day-summary strong').innerText(), /03\/07\/2020/)
  assert.equal(await page.locator('.activity-report').count(), 0)
  assert.equal(await page.locator('.activity-difference').count(), 0)
  await activity.press('Home')
  await page.locator('a[href$="#score"]').click()
  await page.waitForFunction(() => document.activeElement.id === 'score')

  assert.equal(await current.innerText(), 'Objectif')
  assert(await current.locator('.sidebar-shortcut-label').isVisible())
}

async function checkCommunity(page, pin, current) {
  await page.locator('a[href$="/community"]').click()
  await page.locator('.member-stats').nth(1).waitFor()
  const largeType = await page.addStyleTag({ content: 'html{font-size:200%!important}' })
  const groups = page.locator('.member-stats:visible')
  await groups.first().waitFor()
  assert(await groups.evaluateAll(nodes => nodes.every(node => node.scrollWidth <= node.clientWidth)))
  await largeType.evaluate(el => el.remove())
  assert.equal(await page.title(), 'Communauté · SportSee')
  const wednesday = page.locator('.week-table tbody tr').nth(2).locator('td').first()
  assert.match(await page.locator('.comparison-gap').innerText(), /50 min.*Samedi/s)
  assert.equal(await wednesday.innerText(), '45 min')
  const pairedBars = () => page.locator('.week-table tbody tr').evaluateAll(rows => rows.every(row => {
    const [a, b] = Array.from(row.querySelectorAll('.week-track'), el => el.getBoundingClientRect())
    const rect = row.getBoundingClientRect()
    return a.width > 0 && Math.abs(a.width - b.width) < 1 && Math.abs(a.x - b.x) < 1 &&
      a.top >= rect.top && a.bottom < b.top && b.bottom <= rect.bottom
  }))
  assert(await pairedBars(), 'Both profiles must use the same baseline and scale')
  await page.emulateMedia({ forcedColors: 'active' })
  assert(await page.locator('.week-table').evaluate(table => {
    const keys = [...table.querySelectorAll('thead th')].slice(1)
    const bars = [...table.querySelectorAll('tbody tr:first-child .week-track span')]
    return keys.length === 2 && keys.every((key, index) => {
      const symbol = getComputedStyle(key, '::before')
      const bar = getComputedStyle(bars[index])
      return symbol.backgroundColor === bar.backgroundColor &&
        symbol.borderTopStyle === bar.borderTopStyle && bar.borderTopStyle === (index ? 'double' : 'none')
    })
  }))
  await page.emulateMedia({ forcedColors: 'none' })
  assert.equal(await page.locator('.week-table tfoot td').first().innerText(), '208 min')
  assert.match(await page.locator('.week-table caption').innerText(), /7 jours communs/)
  await page.getByRole('button', { name: 'Performance', exact: true }).click()
  const performance = page.locator('.week-table[data-measure=performance]')
  await performance.waitFor()
  assert(await page.locator('.comparison-gap').isHidden())
  const communityType = await page.addStyleTag({ content:
    'html{font-size:200%!important} *{letter-spacing:.12em!important;line-height:1.5!important;word-spacing:.16em!important}' })
  assert(await page.locator('.page-title').evaluate(title => title.scrollWidth <= title.clientWidth))
  assert(await page.evaluate(() => document.querySelector('.brand-mark').getBoundingClientRect().right <=
    document.querySelector('.source-pill').getBoundingClientRect().left))
  await communityType.evaluate(el => el.remove())
  assert(await pairedBars())
  assert.equal(await performance.locator('tbody tr').count(), 6)
  assert.equal(await performance.locator('tfoot').count(), 0)
  assert.equal(await performance.locator('tbody th').first().innerText(), 'Intensité')
  assert.equal(await performance.locator('td').first().innerText(), '90 pts')
  assert.equal(await performance.locator('.week-track span').first().evaluate(bar => bar.style.width), '36%')
  assert.match(page.url(), /mesure=performance/)
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  const score = await performance.locator('a').last().innerText()
  await performance.locator('a').last().click()
  await page.locator('#performance:focus').waitFor()
  assert.match(page.url(), /#performance:Cardio$/)
  assert.equal(await page.locator('.axis-notice').innerText(), 'Cardio · ' + score)
  await page.locator('text[data-selected]').waitFor()
  assert.match(await page.locator('text[data-selected]').textContent(), /Cardio/)
  await page.goBack()
  await performance.locator('a:focus').waitFor()
  assert(await performance.locator('a').last().evaluate(el => el === document.activeElement))
  await page.getByRole('button', { name: 'Calories brûlées' }).click()
  const gap = page.locator('.comparison-gap')
  assert.match(await gap.innerText(), /210 kcal.*4 juil/s)
  await gap.locator('button').press('Enter')
  assert.equal(await page.locator('.week-table a:focus').innerText(), '290 kcal')
  await page.keyboard.press('Tab')
  assert.equal(await page.locator('.week-table a:focus').innerText(), '500 kcal')
  await page.keyboard.press('Shift+Tab')
  assert.equal(await page.locator('.week-table a:focus').innerText(), '290 kcal')
  if (page.viewportSize().width === 320) {
    const view = page.viewportSize()
    await page.setViewportSize({ ...view, width: 481 })
    const large = await page.addStyleTag({ content:
      'html{font-size:200%!important} *{letter-spacing:.12em!important;word-spacing:.16em!important}' })
    assert(await page.locator('.week-table :is(td, th)').evaluateAll(cells => cells.every(cell => cell.scrollWidth <= cell.clientWidth + 1)))
    await large.evaluate(el => el.remove())
    await page.setViewportSize(view)
  }
  const julyFirst = page.locator('.week-table tr').filter({ has: page.locator('time[datetime="2020-07-01"]') })
  assert.equal(await julyFirst.locator('td').first().innerText(), '240 kcal')

  // Exercise an element that really transitions, then restore the run's preference.
  const transition = () => page.locator('.top-nav-link').first().evaluate(el =>
    getComputedStyle(el).transitionDuration.split(',').some(time => parseFloat(time) > 0))
  assert.equal(await transition(), motion)
  await page.emulateMedia({ reducedMotion: motion ? 'reduce' : 'no-preference' })
  assert.equal(await transition(), !motion)
  await page.emulateMedia({ reducedMotion: motion ? 'no-preference' : 'reduce' })
  const numbers = page.locator('.comparison-numbers input')
  const originalLink = page.url()
  const csv = page.locator('.week-compare a[download]')
  const originalCsv = await csv.getAttribute('href')
  await numbers.press('Space')
  assert.deepEqual(await page.locator('.week-table thead th').allTextContents(), ['Date', 'Profil 12', 'Profil 18'])
  assert.doesNotMatch(await page.locator('main').innerText(), /Karl|Cecilia/)
  assert.match(await julyFirst.locator('a').first().getAttribute('aria-label'), /Profil 12/)
  assert.equal(page.url(), originalLink)
  assert.equal(await csv.getAttribute('href'), originalCsv)
  await audit(page, 'Comparaison')
  await page.emulateMedia({ media: null })
  await page.getByText('Imprimer le comparatif').focus()
  await checkPaper(page, 'comparison')
  await page.emulateMedia({ media: 'print' })
  assert.match(await page.locator('.report-heading').innerText(), /Calories brûlées par date/)
  assert(await page.locator('.week-table').isVisible())
  assert(await page.locator('.profile-picker').isHidden())
  assert(await page.locator('.week-compare .reading-actions').isHidden())
  assert.doesNotMatch(await page.locator('body').innerText(), /Karl|Cecilia|Remplacer les prénoms/)
  assert.match(await page.locator('body').innerText(), /Profil 12/)
  await page.emulateMedia({ media: 'screen' })
  assert(await page.getByText('Imprimer le comparatif').isVisible())
  const exported = page.waitForEvent('download')
  await page.locator('.week-compare a[download]').click()
  const file = await exported
  assert.equal(file.suggestedFilename(), 'sportsee-comparatif-calories.csv')
  const rows = require('node:fs').readFileSync(await file.path(), 'utf8').trim().split('\r\n')
  assert.equal(rows[0], 'Date;Profil 12 (kcal);Profil 18 (kcal);Jour commun')
  assert.match(rows[1], /^2020-07-01;240;[0-9]+;Oui$/)

  const larger = await page.addStyleTag({ content:
    'html{font-size:150%!important} *{letter-spacing:.12em!important;line-height:1.5!important;word-spacing:.16em!important}' })
  await page.waitForFunction(() => getComputedStyle(document.documentElement).fontSize === '24px')
  assert(await page.locator('.week-table').evaluate(table => table.scrollWidth <= table.clientWidth))
  await larger.evaluate(el => el.remove())

  const reading = await julyFirst.locator('a').first().getAttribute('href')
  assert(reading.endsWith('/user/12/#activity:2020-07-01'))
  await julyFirst.locator('a').first().click()
  await page.locator('#activity:focus').waitFor()
  assert.match(await page.locator('.day-summary').innerText(), /01\/07\/2020.*240 kcal/s)
  await pin.press('Enter')
  await page.locator('.day-scrub-btn[data-pinned]:focus').waitFor()
  await page.keyboard.press('ArrowRight')
  const pinnedDifference = await page.locator('.activity-difference').innerText()
  await page.locator('.sidebar-icon-link[href$="#sessions"]').press('Enter')
  await page.locator('#sessions:focus').waitFor()
  assert.match(await page.locator('.day-summary').innerText(), /02\/07\/2020/)
  assert.equal(await page.locator('.activity-difference').innerText(), pinnedDifference)
  await page.goBack()
  await page.locator('#activity:focus').waitFor()
  assert.match(await page.locator('.day-summary').innerText(), /01\/07\/2020/)
  assert.match(await pin.innerText(), /Détacher/)
  await page.goBack()
  await julyFirst.locator('a:focus').waitFor()
  assert(await numbers.isChecked())
  assert.doesNotMatch(await page.locator('main').innerText(), /Karl|Cecilia/)
  await numbers.uncheck()
  assert.match(await page.locator('.week-table thead').innerText(), /Karl/)
  await page.getByRole('button', { name: 'Durée moyenne' }).click()
  // Open the bare link without React Router history state.
  await wednesday.locator('a[href*="#sessions:"]').waitFor()
  const sessionHref = await wednesday.locator('a').getAttribute('href')
  assert(sessionHref.endsWith('/user/12/#sessions:3'))
  await page.goto(new URL(sessionHref, page.url()).href)
  await page.locator('#sessions:focus').waitFor()
  assert.match(await page.getByTestId('sessions-day-readout').innerText(), /Mer.*45 min/)

  assert.equal(await current.innerText(), 'Sessions')
  assert.equal(await page.locator('.top-nav a[aria-current=page]').innerText(), 'Profil')
  await page.goto(new URL(reading, page.url()).href)
  await page.locator('#activity:focus').waitFor()
  assert.match(await page.locator('.day-summary').innerText(), /01\/07\/2020.*240 kcal/s)
  assert.match(await page.locator('#activity .panel-kicker').textContent(), /Karl/)
  await page.goto(origin + base + '/user/12/#activity:2020-07-01:extra')
  await page.waitForFunction(() => document.querySelector('.day-summary')?.textContent.includes('Aucun relevé'))
  await page.goto(origin + base + '/user/12/#sessions:08')
  await page.locator('#sessions:focus').waitFor()
  assert.match(await page.getByTestId('sessions-day-readout').innerText(), /Jour sans donnée/)
}

async function checkRosterLinks(page) {
  await page.goto(origin + base + '/home/')
  const roster = page.locator('.roster-link')
  await roster.first().waitFor()
  assert.equal(await roster.count(), 2)
  assert.equal(await roster.filter({ hasText: 'Par défaut' }).count(), 1)
  await audit(page, 'Accueil')
  const largeRoster = await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  assert(await page.locator('.roster').evaluate(node => node.scrollWidth <= node.clientWidth))
  await largeRoster.evaluate(node => node.remove())
  for (const [i, metric] of ['minutes', 'calories', 'performance'].entries()) {
    await page.locator('.roster-compare a').nth(i).click()
    await page.locator('.week-table[data-measure=' + metric + ']').waitFor()
    await page.goBack()
    await roster.first().waitFor()
  }
  await roster.last().click()
  await page.locator('#activity').waitFor()
  assert.match(await page.locator('main').innerText(), /Cecilia/)
  await page.goBack()
  await roster.first().waitFor()
  await page.evaluate(path => {
    history.pushState({}, '', path)
    dispatchEvent(new PopStateEvent('popstate'))
  }, base + '/user/0xc')
  await page.getByRole('heading', { name: 'Profil introuvable' }).waitFor()
  assert.equal(await page.locator('.day-summary').count(), 0)
  assert.equal(await page.locator('.top-nav a[href$="/user/18"]').count(), 1)
  assert.equal(await page.locator('.left-sidebar a[href*="/user/18#"]').count(), 4)
  await page.locator('.left-sidebar a[href$="#activity"]').click()
  await page.locator('#activity:focus').waitFor()
  assert.match(await page.locator('main').innerText(), /Cecilia/)

  for (const query of ['mesure=unknown', 'mesure=performance&mesure=calories']) {
    await page.goto(origin + base + '/community/?' + query)
    const warning = page.getByText(/Mesure inconnue/)
    await warning.waitFor()
    await page.locator('.week-table[data-measure=minutes]').waitFor()
    await page.getByRole('button', { name: 'Calories brûlées' }).click()
    await warning.waitFor({ state: 'hidden' })
    assert.deepEqual(new URL(page.url()).searchParams.getAll('mesure'), ['calories'])
  }
}

async function checkLightMode(page) {
  // Simulate a browser's data saver without changing the machine settings.
  await page.addInitScript(() => {
    if (location.search === '?save-data') {
      Object.defineProperty(navigator, 'connection', { value: Object.assign(new EventTarget(), { saveData: true }) })
    }
  })
  const setSaving = value => page.evaluate(enabled => {
    navigator.connection.saveData = enabled
    navigator.connection.dispatchEvent(new Event('change'))
  }, value)
  const saving = origin + base + '/settings/?save-data'
  await page.goto(saving)
  const lightMode = page.getByLabel('Mode léger')
  await lightMode.waitFor()
  assert(await lightMode.isChecked())
  await setSaving(false)
  await page.getByText(/non signalée/).waitFor()
  assert(!await lightMode.isChecked())
  await setSaving(true)
  await page.getByText(/activée par le navigateur/).waitFor()
  await page.locator('select').selectOption('12')
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('sportsee-view')).light), undefined)
  await page.locator('.view-choice ~ a').click()
  await page.getByText('Afficher les graphiques').waitFor()
  assert.equal(await page.locator('.readings[open] table').count(), 4)
  assert(!await page.evaluate(() => performance.getEntriesByType('resource').some(r => r.name.includes('/assets/Dashboard-'))))
  const show = page.getByText('Afficher les graphiques')
  await show.focus()
  await setSaving(false)
  await page.evaluate(() => new Promise(requestAnimationFrame))
  assert(await show.evaluate(button => button === document.activeElement))
  await page.locator('.top-nav-link', { hasText: 'Réglages' }).click()
  await page.getByText(/non signalée/).waitFor()
  await page.locator('.view-choice ~ a').click()
  await page.locator('#activity').waitFor()
  await setSaving(true)
  await page.locator('.top-nav-link', { hasText: 'Réglages' }).click()
  await page.getByText(/activée par le navigateur/).waitFor()
  await page.goto(saving)
  await lightMode.uncheck()
  await setSaving(false)
  await setSaving(true)
  assert(!await lightMode.isChecked())
  await page.reload()
  await lightMode.waitFor()
  assert(!await lightMode.isChecked())
  await page.locator('.view-choice ~ a').click()
  await page.locator('#activity').waitFor()

  await page.goto(saving)
  await page.getByRole('button', { name: 'Suivre le navigateur' }).click()
  await page.getByText(/Choix automatique/).waitFor()
  await page.locator('#light-mode:focus').waitFor()
  assert(await lightMode.isChecked())
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('sportsee-view'))),
    { profile: '12', tables: true })

  // A cold lightweight profile must not request the chart chunk.
  await page.goto(origin + base + '/settings/')
  await page.getByLabel('Mode léger').check()
  const chartRequests = []
  const track = request => {
    if (request.url().includes('/assets/Dashboard-')) chartRequests.push(request.url())
  }
  page.on('request', track)
  await page.goto(origin + base + '/user/12/#unrelated')
  await page.getByText('Afficher les graphiques').waitFor()
  assert.deepEqual(chartRequests, [])
  await page.goto(origin + base + '/user/12/')
  await page.getByText('Mode léger', { exact: false }).waitFor()
  assert.equal(await page.locator('.readings[open] table').count(), 4)
  assert.deepEqual(chartRequests, [])
  await page.locator('.profile-switcher a[href$="/user/18"]').click()
  await page.getByText('Bilan de Cecilia').waitFor()
  assert.match(await page.locator('.profile-tab[aria-current]').innerText(), /Cecilia/)
  assert.equal(await page.locator('.readings[open] table').count(), 4)
  assert.deepEqual(chartRequests, [])
  await page.getByText('Afficher les graphiques').click()
  await page.locator('#activity').waitFor()
  assert.equal(chartRequests.length, 1)
  page.off('request', track)
  await page.goto(origin + base + '/user/12/#activity')
  await page.locator('#activity:focus').waitFor()
  await page.goto(origin + base + '/settings/')
  await page.getByLabel('Mode léger').uncheck()

  // A deep link should not pull focus away after the visitor moves on.
  async function holdCharts() {
    let release
    const pending = new Promise(resolve => { release = resolve })
    await page.route('**/assets/Dashboard-*.js', async route => {
      await pending
      await route.fallback()
    }, { times: 1 })
    return release
  }
  const resumeCharts = await holdCharts()
  const otherProfile = page.locator('.profile-switcher a[href$="/user/18"]')
  try {
    await page.goto(origin + base + '/user/12/?delayed#activity:2020-07-01', { waitUntil: 'domcontentloaded' })
    await page.getByText('Lire les chiffres sans attendre').waitFor()
    assert.equal(await page.locator('.linked-reading').innerText(), '01/07/2020 · 80 kg · 240 kcal')
    await otherProfile.focus()
  } finally {
    resumeCharts()
  }
  await page.locator('#activity').waitFor()
  await page.waitForLoadState()
  assert(await otherProfile.evaluate(el => el === document.activeElement))

  // Hold one request open until the independent interaction succeeds.
  const release = await holdCharts()
  try {
    await page.goto(origin + base + '/user/12/#score', { waitUntil: 'domcontentloaded' })
    await page.getByText('Lire les chiffres sans attendre').waitFor()
    assert.equal(await page.locator('.dashboard-first-name').textContent(), 'Karl')
    await page.locator('.profile-switcher a[href$="/user/18"]').click()
    await page.getByText('Cecilia', { exact: true }).waitFor()
    await page.goBack({ waitUntil: 'commit' })
    await page.locator('.dashboard-first-name').filter({ hasText: 'Karl' }).waitFor()
    await page.getByText('Lire les chiffres sans attendre').click()
    await page.locator('.readings summary:focus').waitFor()
    assert.equal(await page.locator('.readings[open] table').count(), 4)
  } finally {
    release()
  }
  await page.getByText('Graphiques prêts').waitFor()
  assert(await page.locator('.readings summary:focus').isVisible())
  await page.getByText('Afficher les graphiques').click()
  await page.locator('#score:focus').waitFor()
}

async function checkChartFailure(page) {
  for (const [fragment, message] of [
    ['sessions:3', 'Mercredi · 45 min en moyenne'],
    ['performance:Cardio', 'Cardio · 80 pts'],
    ['activity:2020-07-01:extra', 'Aucun relevé pour la date demandée.'],
  ]) {
    await page.goto('about:blank')
    await page.route('**/assets/Dashboard-*.js', route => route.abort(), { times: 1 })
    await page.goto(origin + base + '/user/12/#' + fragment)
    await page.locator('#chart-error:focus').waitFor()
    assert.equal(await page.locator('.linked-reading').innerText(), message)
  }
  // A missing chart chunk must leave the rest of the site usable.
  await page.route('**/assets/Dashboard-*.js', route => route.abort(), { times: 1 })
  await page.goto(origin + base + '/user/18/#score')
  const reload = page.getByRole('button', { name: 'Recharger la page' })
  await reload.waitFor()
  await page.locator('#chart-error:focus').waitFor()
  assert.equal(await page.locator('.inspect-range').count(), 0)
  assert.equal(await page.locator('.readings[open] table').count(), 4)
  assert(await page.locator('.readings a[download]').isVisible())
  assert.match(await page.locator('#chart-error').innerText(), /Cecilia/)
  assert(await page.locator('.top-nav').isVisible())
  await audit(page, 'Module indisponible')
  await reload.click()
  await page.locator('#score:focus').waitFor()
  assert.equal(await page.title(), 'Cecilia · SportSee')
}

async function checkTouch(page) {
  await page.goto(origin + base + '/community/')
  const reading = page.locator('.reading-link').first()
  await reading.waitFor()
  assert((await reading.boundingBox()).height >= 44)
  assert(await reading.evaluate(link => link.getBoundingClientRect().bottom <=
    link.nextElementSibling.getBoundingClientRect().top))
  await reading.tap()
  await page.locator('#sessions:focus').waitFor()
  assert(await page.locator('.report-period select').first().evaluate(el => parseFloat(getComputedStyle(el).fontSize) >= 16))
  assert.match(await page.getByTestId('sessions-day-readout').innerText(), /Lun.*30 min/)

  // A tablet keeps touch input when the dashboard switches to desktop columns.
  for (const width of [840, 1024, 1366]) {
    await page.setViewportSize({ width, height: 820 })
    const controls = page.locator('.top-nav-link, .profile-tab, .day-scrub-btn')
    assert(await controls.evaluateAll(items => items.every(el => el.offsetHeight >= 44)))
    const days = page.locator('.session-days button')
    await days.last().tap()
    await page.waitForFunction(() => {
      const button = document.querySelector('.session-days button:last-child.is-active')
      const point = document.querySelector('.session-point circle, circle.session-point')
      if (!button || !point) return false
      const center = el => el.getBoundingClientRect().left + el.getBoundingClientRect().width / 2
      return Math.abs(center(button) - center(point)) < 2
    })
    await days.first().tap()
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
}

async function run() {
  const api = process.argv.includes('--api')
  assert(!api || !process.argv.includes('--touch'), 'Use the demo build for the touch scenario')
  const browser = await browserType.launch({
    executablePath: engine === 'chromium' ? process.env.CHROMIUM_PATH : undefined,
  })
  try {
    const cases = process.argv.includes('--touch') ? [] : [{ width: 320 }, { width: 1366 }]
    if (!api) cases.push({ width: 360, touch: true })
    for (const { width, touch = false } of cases) {
      const page = await browser.newPage({
        viewport: { width, height: 820 },
        hasTouch: touch,
        isMobile: touch && engine !== 'firefox',
        reducedMotion: motion ? 'no-preference' : 'reduce',
      })
      page.setDefaultTimeout(5000)
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      // Serve only the checkout. The test never depends on remote services.
      await page.route('**/*', route => {
        const url = new URL(route.request().url())
        if (url.origin !== origin) return route.abort()
        const relative = decodeURIComponent(url.pathname.slice(base.length))
        const file = path.resolve(root, '.' + relative, relative.endsWith('/') ? 'index.html' : '')
        if (!file.startsWith(root + path.sep)) return route.abort()
        return route.fulfill({ path: file })
      })
      if (api) {
        await require('./api.cjs')(page, origin + base, checkPaper)
      } else if (touch) {
        await checkTouch(page)
      } else {
        await check(page)
      }
      assert.deepEqual(errors, [])
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await page.close()
      console.log(engine, width + 'px', api ? 'API OK' : touch ? 'touch OK' : 'OK')
    }
  } finally {
    await browser.close()
  }
}

run().catch(error => {
  console.error(error)
  process.exitCode = 1
})
