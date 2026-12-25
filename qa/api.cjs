const assert = require('node:assert/strict')
const fixtures = require('../frontend/src/services/mock/demoData.json')

const sources = {
  profile: 'users',
  activity: 'activity',
  'average-sessions': 'averageSessions',
  performance: 'performance',
}

// Exercise the compiled HTTP provider without starting Express or modifying
// the shared fixtures. The parent test aborts every other external request.
module.exports = async function checkApi(page, app, checkPaper) {
  let scenario = 'mixed'
  await page.route('http://localhost:3000/user/**', route => {
    const [, , id, metric = 'profile'] = new URL(route.request().url()).pathname.split('/')
    const headers = { 'Access-Control-Allow-Origin': '*' }
    const records = fixtures[sources[metric]]
    const record = records?.find(row => String(row.userId ?? row.id) === id)
    if (!record || scenario === 'missing' || (scenario === 'partial' && metric === 'activity')) return route.fulfill({ status: 404, headers })

    const data = structuredClone(record)
    if (metric === 'activity' && scenario === 'mixed') data.userId = 18
    if (scenario === 'sparse') {
      if (metric === 'activity') data.sessions = data.sessions.filter((_, i) => [0, 1, 5].includes(i))
      if (metric === 'average-sessions') data.sessions = data.sessions.filter(row => [1, 5].includes(row.day))
      if (metric === 'performance') {
        data.data.reverse()
        if (id === '18') data.kind[2] = 'ENERGY'
        if (id === '18') data.data = data.data.filter(axis => axis.kind !== 4)
      }
    }
    if (scenario === 'separate' && metric === 'activity' && id === '18') {
      data.sessions = [{ day: '2020-08-01', kilogram: 70, calories: 0 }]
    }
    if (scenario === 'long' && metric === 'activity') {
      data.sessions = Array.from({ length: 365 }, (_, i) => ({
        day: new Date(Date.UTC(2020, 0, i + 1)).toISOString().slice(0, 10),
        kilogram: 79 + i % 3,
        calories: 30 + i % 20,
      }))
    }
    if (scenario === 'custom' && metric === 'performance') {
      data.kind[1] = 'WWWWWWWWWW'
      data.data.find(row => row.kind === 1).value = 121.34
    }
    if (scenario === 'empty') {
      if (metric === 'profile') Object.assign(data.keyData, { proteinCount: 0, carbohydrateCount: 0, lipidCount: 0 })
      if (data.sessions) data.sessions = []
      if (data.data) data.data = []
    }
    if (scenario === 'extended' && id === '12') {
      if (metric === 'profile') data.userInfos.age = -7
      if (metric === 'activity') {
        data.sessions.unshift({ day: '2020-07-08', kilogram: 80.25, calories: 700.75 })
      }
      if (metric === 'average-sessions') data.sessions.find(row => row.day === 3).sessionLength = 45.4
    }
    return route.fulfill({ headers, json: { data } })
  })

  await page.goto(app + '/user/12/#activity:2020-07-08')
  const retry = page.getByRole('button', { name: 'Réessayer' })
  await retry.waitFor()
  assert.equal(await page.locator('.day-summary').count(), 0)
  scenario = 'extended'
  await retry.click()
  await page.locator('#activity:focus').waitFor()
  assert.doesNotMatch(await page.locator('.athlete-meta').innerText(), /ans/)
  const day = page.locator('.day-summary')
  assert.match(await day.innerText(), /08\/07\/2020.*80,25 kg.*700,75 kcal.*45,4 min/s)
  await page.locator('.activity-legend-list').getByRole('button', { name: 'Calories (kcal)' }).press('Enter')
  await page.locator('#activity svg').getByText('702', { exact: true }).waitFor()
  assert.match(await day.innerText(), /700,75 kcal/)
  const selected = page.locator('.session-days .is-active')
  await selected.press('ArrowRight')
  assert.match(await day.innerText(), /02\/07\/2020/)
  await selected.press('ArrowLeft')
  await selected.click()
  assert.match(await day.innerText(), /08\/07\/2020/)
  const period = page.locator('.activity-period select')
  assert.equal(await period.inputValue(), '1')
  const active = page.locator('.dated-days button[tabindex="0"]')
  await page.locator('.activity-pin').press('Enter')
  await active.press('ArrowLeft')
  assert.match(await page.locator('.activity-difference').innerText(), /08\/07\/2020.*-4,25 kg · -310,75 kcal/s)
  assert.equal(await period.inputValue(), '0')
  assert.equal(await page.locator('.activity-reference').innerText(), '08/07/2020 · 700,75 kcal')
  assert.equal(await page.locator('.pinned-level line').getAttribute('y'), '700.75')
  assert.equal(await page.locator('.dated-days button').count(), 7)
  assert(await active.evaluate(button => button.matches(':focus:last-child')))
  await page.locator('.activity-report').press('Enter')
  await page.locator('.readings[open] summary:focus').waitFor()
  assert.equal(await page.locator('.reading-grid time').count(), 2)
  assert.equal(await page.locator('.readings a[download]').getAttribute('download'), 'sportsee-12-2020-07-07_2020-07-08.csv')
  await page.locator('.readings summary').press('Enter')
  await active.press('End')
  assert.equal(await period.inputValue(), '1')
  assert(await active.evaluate(button => button.matches(':focus')))
  await page.locator('.activity-pin').press('Enter')
  assert.equal(await page.locator('.activity-difference').count(), 0)
  await period.selectOption('0')
  assert.match(await day.innerText(), /01\/07\/2020/)
  const dates = page.locator('.dated-days button')
  assert.equal(await dates.count(), 7)
  assert.equal(await dates.last().textContent(), '07 juil')
  assert(await page.locator('#activity').evaluate(chart => {
    const buttons = [...chart.querySelectorAll('.dated-days button')]
    const bars = [...chart.querySelectorAll('.energy-bars path')]
    return buttons.every((button, index) => {
      const box = button.getBoundingClientRect()
      const bar = bars[index].getBoundingClientRect()
      return box.top === buttons[0].getBoundingClientRect().top &&
        Math.abs(box.left + box.width / 2 - bar.left - bar.width / 2) < 2
    })
  }))
  if (page.viewportSize().width === 320) {
    const plot = page.locator('.activity-plot')
    assert(await plot.evaluate(el => el.scrollWidth <= el.clientWidth))
    const bigger = await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
    await page.waitForFunction(() => {
      const plot = document.querySelector('.activity-plot')
      return plot.scrollWidth > plot.clientWidth
    })
    // Cross the page boundary in both directions. Focus alone can
    // succeed while leaving the active date outside the visible plot.
    for (const key of ['Home', 'End', 'ArrowLeft', 'Home', 'End', 'ArrowLeft']) {
      await active.press(key)
      await page.waitForFunction(() => {
        const button = document.querySelector('.dated-days button:focus')
        if (!button) return false
        const bounds = button.closest('.activity-plot').getBoundingClientRect()
        const box = button.getBoundingClientRect()
        return box.left >= bounds.left - 1 && box.right <= bounds.right + 1
      })
    }
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await bigger.evaluate(style => style.remove())
    await active.press('Home')
  }
  await page.locator('.readings summary').click()
  assert.match(await page.locator('.reading-grid').innerText(), /80,25.*700,75.*45,4/s)

  await page.getByRole('button', { name: '7 jours au 08/07/2020' }).click()
  assert.equal(await page.locator('.reading-grid time').count(), 7)
  assert.equal(await page.locator('.reading-grid time').first().textContent(), '02/07/2020')
  await page.getByRole('button', { name: 'Toute la période' }).click()
  assert.equal(await page.locator('.reading-grid time').count(), 8)
  await page.locator('.report-range select').first().selectOption('6')
  assert.match(await page.locator('.report-total').innerText(), /2 relevés sur 2 jours.*1\s090,75 kcal.*\+4,25 kg/)
  assert.equal(await page.locator('.reading-grid time').count(), 2)

  // Hold the second athlete until Back starts another request for the
  // first. The original 7–8 July range no longer exists in the fresh feed.
  let resume
  const pending = new Promise(resolve => { resume = resolve })
  const hold = async route => {
    await pending
    await route.fallback()
  }
  const api = 'http://localhost:3000/user/**'
  await page.route(api, hold)
  try {
    await page.locator('.athlete-controls .profile-tab').last().click()
    const loading = page.getByText('Chargement…', { exact: true })
    await loading.waitFor()
    scenario = 'sparse'
    const returning = page.waitForRequest('http://localhost:3000/user/12')
    await page.goBack()
    await returning
    assert(await loading.isVisible())
    assert.equal(await day.count(), 0)
  } finally {
    resume()
    await page.unroute(api, hold)
  }
  await page.locator('#activity:focus').waitFor()
  const disclosure = page.locator('.readings summary')
  if (!await page.locator('.readings[open]').count()) await disclosure.click()
  assert.equal(await page.locator('.reading-grid time').count(), 3)
  assert.doesNotMatch(await day.innerText(), /08\/07\/2020/)
  scenario = 'extended'

  await page.goto(app + '/community/?mesure=calories')
  const extra = page.locator('tr').filter({ has: page.locator('time[datetime="2020-07-08"]') })
  await extra.waitFor()
  assert.match(await extra.locator('th').innerText(), /Hors total/)
  assert.match(await page.locator('.member-stats').first().innerText(), /Dépense · 8 j/)
  assert.deepEqual(await extra.locator('td').allInnerTexts(), ['700,75 kcal', '—'])
  await extra.locator('a').press('ArrowRight')
  assert(await extra.locator('a').evaluate(link => link.matches(':focus')))
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('End')
  await page.locator('#reading-18-2020-07-07:focus').waitFor()
  assert.match(await page.locator('.week-table caption').innerText(), /7 jours communs/)

  scenario = 'sparse'
  await page.goto(app + '/community/?mesure=performance')
  const strength = page.locator('tbody tr').filter({ hasText: 'Force' })
  await strength.waitFor()
  assert.match(await page.locator('.member-stats').first().innerText(), /2 jours renseignés/)
  assert.deepEqual(await strength.locator('td').allInnerTexts(), ['50 pts', '—'])
  assert.match(await page.locator('.week-table caption').innerText(), /5 axes communs/)
  await page.goto(app + '/user/12/#sessions:1')
  await page.locator('#sessions:focus').waitFor()
  assert.match(await page.locator('.sessions-kicker').textContent(), /2 jours renseignés/)
  const plot = page.locator('.average-sessions-content')
  await plot.locator('.recharts-line-dots circle').first().waitFor()
  assert.equal(await plot.locator('.recharts-line-dots circle').count(), 2)
  assert.equal(await plot.locator('.recharts-line-curve').getAttribute('stroke'), 'none')
  const monday = await page.locator('.session-days button').first().boundingBox()
  const bounds = await plot.boundingBox()
  const centre = monday.x + monday.width / 2
  await page.mouse.move(centre, bounds.y + bounds.height / 2)
  const dot = await plot.locator('.session-point circle').boundingBox()
  assert(Math.abs(dot.x + dot.width / 2 - centre) < 2)

  const weekdays = page.locator('.session-days button')
  assert.equal(await weekdays.count(), 7)
  assert.deepEqual(await page.locator('.session-days button:enabled').allTextContents(), ['Lu', 'Ve'])
  await weekdays.first().press('ArrowRight')
  await page.locator('.session-days button:nth-child(5).is-active:focus').waitFor()
  assert.match(await page.getByTestId('sessions-day-readout').innerText(), /Ven.*0 min/)
  const friday = await plot.locator('.session-point circle').boundingBox()
  assert(Math.abs(friday.x + friday.width / 2 - bounds.x - bounds.width * 4.5 / 7) < 2)
  await page.keyboard.press('ArrowRight')
  await page.locator('.session-days button:first-child.is-active:focus').waitFor()

  const summary = page.locator('.weekly-toggle')
  if (await summary.isVisible()) await summary.click()
  assert.match(await page.locator('.weekly-strip').innerText(), /3 relevés sur 6 jours/i)
  const spark = page.locator('.synth-sparkline')
  assert.equal(await spark.locator('polyline').count(), 1)
  assert.deepEqual(await spark.locator('circle').evaluateAll(nodes => nodes.map(n => Number(n.getAttribute('cx')))), [19.2, 80])
  assert.deepEqual(await page.locator('.dated-days button').allTextContents(), ['01 juil', '02 juil', '06 juil'])

  scenario = 'custom'
  await page.goto(app + '/user/12/?fixture=custom#performance:wwwwwwwwww')
  const custom = page.locator('.performance-list div').filter({ hasText: 'WWWWWWWWWW' })
  await custom.waitFor()
  assert.equal(await custom.locator('dd').innerText(), '121,34')
  assert(await custom.evaluate(row => row.scrollWidth <= row.clientWidth))
  assert.equal(await custom.getAttribute('data-selected'), 'true')
  await page.goto(app + '/user/12/?fixture=custom#performance:%ZZ')
  await page.locator('.axis-notice').filter({ hasText: 'pas disponible' }).waitFor()
  assert.equal(await page.locator('.performance-list [data-selected]').count(), 0)

  scenario = 'partial'
  await page.goto(app + '/user/12/')
  await page.getByRole('heading', { name: 'Tableau de bord indisponible' }).waitFor()
  scenario = 'extended'
  await retry.click()
  await day.waitFor()
  await page.locator('main:focus').waitFor()

  scenario = 'mixed'
  await page.goto(app + '/community/?mesure=calories')
  const retryProfile = page.getByRole('button', { name: /Profil 12 indisponible/ })
  await retryProfile.waitFor()
  await page.getByRole('link', { name: /Voir le profil de Cecilia/ }).waitFor()
  scenario = 'extended'
  await retryProfile.press('Enter')
  await page.locator('.week-table').waitFor()
  await page.locator('main:focus').waitFor()
  await page.keyboard.press('Tab')
  await page.locator('.comparison-numbers input:focus').waitFor()
  await page.keyboard.press('Tab')
  await page.locator('.week-toolbar button:focus').waitFor()

  scenario = 'empty'
  await page.goto(app + '/user/18/')
  await page.locator('#activity').waitFor()
  const toggle = page.locator('.weekly-toggle')
  if (await toggle.isVisible()) await toggle.click()
  await page.locator('.weekly-strip').waitFor()
  assert.match(await page.locator('.weekly-strip').innerText(), /Aucun relevé de poids/)
  assert.equal(await page.locator('.day-summary').count(), 0)
  assert.match(await page.locator('.keydata-column').innerText(), /Répartition indisponible/)
  assert.match(await page.locator('.keydata-value-number').first().innerText(), /2\s500/)
  assert.equal(await page.locator('.fuel-details, .keydata-share, .fuel-split-bar').count(), 0)
  assert.equal(await page.locator('.readings a[download]').count(), 0)
  assert.equal(await page.locator('.report-range').count(), 0)

  await page.goto(app + '/community/?mesure=performance')
  await page.getByText('Aucun score enregistré.').waitFor()
  assert.equal(await page.locator('.week-compare a[download]').count(), 0)
  await page.getByRole('button', { name: 'Durée moyenne' }).click()
  await page.getByText('Aucune durée enregistrée.').waitFor()
  assert.equal(await page.locator('.week-compare a[download]').count(), 0)
  scenario = 'long'
  await page.goto(app + '/user/12/')
  await day.waitFor()
  assert.equal(await page.locator('.reading-grid time').count(), 0)
  await period.selectOption('50')
  await selected.press('ArrowRight')
  assert((await day.innerText()).includes('17/12/2020'))
  assert.equal(await period.inputValue(), '50')
  await selected.press('ArrowLeft')
  assert((await day.innerText()).includes('16/12/2020'))
  await checkPaper(page, 'unopened year', 6)
  await page.locator('.print-report').waitFor({ state: 'detached' })
  assert.equal(await page.locator('.reading-grid time').count(), 0)
  assert(!await page.evaluate(() => history.state.report))
  await active.press('End')
  await page.locator('.activity-pin').press('Enter')
  await active.press('ArrowLeft')
  await page.locator('.activity-report').press('Enter')
  const opened = page.locator('.readings[open] summary:focus')
  await opened.waitFor()
  assert.equal(await page.locator('.reading-grid time').count(), 2)
  await page.waitForFunction(() => {
    const top = document.querySelector('.readings summary:focus')?.getBoundingClientRect().top
    return top >= 0 && top < 160
  })
  await page.getByRole('button', { name: 'Toute la période' }).click()
  await page.locator('.reading-grid time').last().waitFor()
  assert.equal(await page.locator('.reading-grid time').count(), 365)
  const historyPanel = page.getByRole('region', { name: 'Faire défiler les relevés d’activité' })
  await historyPanel.press('End')
  await page.waitForFunction(() => {
    const panel = document.querySelector('.reading-history')
    return panel.scrollTop > 0 && panel.scrollTop + panel.clientHeight >= panel.scrollHeight - 1
  })
  assert(await historyPanel.evaluate(panel => {
    const heading = panel.querySelector('thead th').getBoundingClientRect()
    return Math.abs(heading.top - panel.getBoundingClientRect().top) < 2 &&
      panel.scrollWidth <= panel.clientWidth && panel.clientHeight < innerHeight
  }))
  const csv = await page.locator('.readings a[download]').getAttribute('href')
  assert.equal(decodeURIComponent(csv).trimEnd().split('\n').length, 366)
  const panelPosition = await historyPanel.evaluate(el => el.scrollTop)
  await checkPaper(page, '365 readings', 6)
  assert.equal(await historyPanel.evaluate(el => el.scrollTop), panelPosition)
  const month = page.getByLabel('Par mois')
  await month.selectOption('2020-02')
  assert.equal(await page.locator('.reading-grid time').count(), 29)
  assert.equal(await historyPanel.evaluate(panel => panel.scrollTop), 0)
  await page.locator('.readings summary').click()
  await page.locator('.readings:not([open])').waitFor()
  await page.locator('.readings summary').click()
  await month.waitFor()
  assert.equal(await month.inputValue(), '2020-02')
  assert.equal(await page.locator('.readings a[download]').getAttribute('download'),
    'sportsee-12-2020-02-01_2020-02-29.csv')
  await page.locator('.inspect-range').press('Enter')
  await page.locator('#activity .day-scrub-btn:focus[aria-pressed=true]').waitFor()
  assert.match(await page.locator('.day-summary strong').innerText(), /29\/02\/2020/)
  assert.match(await page.locator('.activity-pin').innerText(), /01\/02\/2020/)
  await page.locator('.activity-report').press('Enter')
  await opened.waitFor()
  assert.equal(await month.inputValue(), '2020-02')
  await page.locator('.report-period select').first().selectOption('32')
  assert.equal(await month.inputValue(), '')
  assert.equal(await page.locator('.reading-grid time').count(), 28)
  await page.getByRole('button', { name: /7 jours au/ }).click()
  assert.equal(await page.locator('.reading-grid time').count(), 7)
  assert.equal(await historyPanel.count(), 0)
  await checkPaper(page, 'recent week', 1)

  await page.goto(app + '/community/?mesure=calories')
  await page.getByText('Valeurs identiques sur les 365 jours communs.').waitFor()
  const comparisonMonth = page.getByLabel('Période comparée')
  await page.getByRole('button', { name: /Aller au CSV/ }).press('Enter')
  await page.locator('.week-compare a[download]:focus').waitFor()
  await page.getByRole('button', { name: /Retour au début du tableau/ }).press('Enter')
  await page.locator('.week-toolbar .table-jump:focus').waitFor()
  const enlargedTable = await page.addStyleTag({ content:
    'html{font-size:200%!important} *{letter-spacing:.12em!important;line-height:1.5!important;word-spacing:.16em!important}' })
  const firstReading = page.locator('#reading-12-2020-01-01')
  await firstReading.press('ArrowRight')
  await page.keyboard.press('End')
  await page.locator('#reading-18-2020-12-30:focus').waitFor()
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowDown')
  await page.locator('#reading-12-2020-01-02:focus').waitFor()
  assert(await page.evaluate(() => {
    const rect = document.activeElement.closest('tr').getBoundingClientRect()
    return rect.top >= document.querySelector('.week-table thead th').getBoundingClientRect().bottom - 1 &&
      rect.bottom <= innerHeight + 1
  }))
  await enlargedTable.evaluate(style => style.remove())
  await page.locator('.week-table tbody tr').nth(160).evaluate(row => row.scrollIntoView({ block: 'center' }))
  await page.waitForFunction(() => Math.abs(document.querySelector('.week-table thead th').getBoundingClientRect().top) < 2)
  await comparisonMonth.selectOption('2020-01')
  await page.locator('.week-table caption').filter({ hasText: '31 jours communs' }).waitFor()
  assert.equal(await page.locator('.week-table tbody tr').count(), 31)
  await checkPaper(page, '31-day comparison')
  await page.emulateMedia({ media: 'print' })
  assert.equal(await page.locator('.week-table tfoot').evaluate(el => getComputedStyle(el).display), 'table-row-group')
  await page.emulateMedia({ media: null })
  // A held arrow should update the report before the address settles.
  await comparisonMonth.focus()
  await comparisonMonth.evaluate(select => {
    for (let i = 0; i < 111; i++) {
      select.value = i % 2 ? '2020-03' : '2020-02'
      select.dispatchEvent(new Event('change', { bubbles: true }))
    }
  })
  assert.equal(await comparisonMonth.inputValue(), '2020-02')
  assert.equal(await page.locator('.week-compare a[download]').getAttribute('download'), 'sportsee-comparatif-calories-2020-02.csv')
  await page.waitForURL(/mois=2020-02/)
  await page.reload()
  await page.locator('.week-table').waitFor()
  assert.equal(await comparisonMonth.inputValue(), '2020-02')
  assert.equal(await page.locator('.week-table tbody tr').count(), 29)
  assert.match(await page.locator('.week-table caption').innerText(), /29 jours communs/)
  const reports = page.locator('.monthly-report')
  assert.equal(await reports.count(), 2)
  await reports.first().press('Enter')
  await page.locator('.readings summary:focus').waitFor()
  assert.equal(await month.inputValue(), '2020-02')
  assert.equal(await page.locator('.readings a[download]').getAttribute('download'),
    'sportsee-12-2020-02-01_2020-02-29.csv')
  await page.goBack()
  await page.locator('#report-12:focus').waitFor()
  assert.equal(await comparisonMonth.inputValue(), '2020-02')
  const cards = page.locator('.member-stats')
  assert.equal(await cards.count(), 2)
  for (const card of await cards.all()) {
    assert.match(await card.innerText(), /Dépense · février 2020 · 29 j/)
    assert.equal(await card.locator('dd').last().innerText(), await page.locator('.week-table tfoot td').first().innerText())
  }
  await page.getByRole('button', { name: 'Durée moyenne' }).click()
  await page.waitForURL(url => !url.searchParams.has('mois'))
  await page.locator('.monthly-report').first().waitFor({ state: 'detached' })
  await page.locator('.week-table[data-measure=minutes]').waitFor()
  assert.match(await cards.first().innerText(), /Dépense · 365 j/)
  await page.getByRole('button', { name: 'Performance', exact: true }).click()
  await page.locator('.week-table[data-measure=performance]').waitFor()
  await page.getByRole('button', { name: 'Calories brûlées' }).click()
  await page.locator('.week-table[data-measure=calories]').waitFor()
  assert.equal(await comparisonMonth.inputValue(), '2020-02')
  const csvMonth = page.locator('.week-compare a[download]')
  assert.equal(await csvMonth.getAttribute('download'), 'sportsee-comparatif-calories-2020-02.csv')
  const csvRows = decodeURIComponent((await csvMonth.getAttribute('href')).split(',')[1]).trim().split('\r\n')
  assert.equal(csvRows.length, 30)
  assert.match(csvRows.at(-1), /^2020-02-29;/)
  for (const value of ['2020-03', '2020-02']) {
    if (value === '2020-02') await comparisonMonth.focus()
    await comparisonMonth.selectOption(value)
    await page.locator('.week-table .reading-link').last().click()
    await page.locator('#activity:focus').waitFor()
    await page.goBack()
    await page.locator('.week-table .reading-link:focus').waitFor()
    assert.equal(await comparisonMonth.inputValue(), value)
  }
  await page.getByRole('button', { name: 'Calories brûlées' }).click()
  assert.equal(await comparisonMonth.inputValue(), '2020-02')
  await page.goto(app + '/community/?mesure=calories&mois=2020-02&mois=2020-03')
  await page.getByText(/Mois indisponible/).waitFor()
  assert.equal(await page.locator('.week-table tbody tr').count(), 365)
  await page.getByRole('button', { name: 'Durée moyenne' }).click()
  await page.waitForURL(url => !url.searchParams.has('mois'))
  await page.locator('.monthly-report').first().waitFor({ state: 'detached' })

  // A slow report must leave focus where the visitor moved it.
  let releaseReport
  const reportGate = new Promise(resolve => { releaseReport = resolve })
  const waitReport = async route => { await reportGate; await route.fallback() }
  await page.route(api, waitReport)
  try {
    await page.goto(app + '/user/18/#bilan:2020-02')
    await page.getByText('Chargement…', { exact: true }).waitFor()
    await page.locator('.skip-link').focus()
  } finally {
    releaseReport()
    await page.unroute(api, waitReport)
  }
  await page.locator('.readings[open] summary').waitFor()
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  assert(await page.locator('.skip-link').evaluate(link => link.matches(':focus')))

  await page.getByRole('button', { name: 'Afficher les graphiques' }).click()
  await page.locator('#activity').waitFor()
  assert(await page.locator('main').evaluate(el => el === document.activeElement))
  assert((await page.locator('.dashboard-header').boundingBox()).y >= 0)

  scenario = 'separate'
  await page.goto(app + '/community/?mesure=calories&mois=2020-08')
  await page.locator('.week-table caption').filter({ hasText: 'Aucun jour en commun' }).waitFor()
  assert.equal(await cards.first().locator('dd').last().innerText(), '—')
  assert.equal(await cards.last().locator('dd').last().innerText(), '0 kcal')
  await page.getByText(/La dépense individuelle inclut/).waitFor()

  assert.equal(await reports.count(), 1)
  assert.equal(await reports.first().getAttribute('id'), 'report-18')
  await page.goto(app + '/user/12/#bilan:2020-08')
  await page.getByText(/Mois indisponible/).waitFor()
  await page.locator('.readings summary:focus').waitFor()

  scenario = 'missing'
  await page.goto(app + '/user/18/')
  await page.getByRole('heading', { name: 'Profil introuvable' }).waitFor()
  assert.equal(await page.locator('.left-sidebar a[href*="/user/12#"]').count(), 4)
}
