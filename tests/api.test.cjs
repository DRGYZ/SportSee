const { test, before, after } = require('node:test')
const { once } = require('node:events')
const assert = require('node:assert/strict')
const app = require('../app')
const fixtures = require('../frontend/src/services/mock/demoData.json')

const endpoints = ['', '/activity', '/average-sessions', '/performance']
let server
let origin
let assembleDashboard

before(async () => {
    const model = await import('../frontend/src/services/assembleDashboard.js')
    assembleDashboard = model.assembleDashboard
    server = app.listen(0, '127.0.0.1')
    await once(server, 'listening')
    origin = `http://127.0.0.1:${server.address().port}`
})

after(() => server?.close())

for (const user of fixtures.users) {
    test(`Express and demo mode assemble the same dashboard for user ${user.id}`, async () => {
        const responses = await Promise.all(endpoints.map(async suffix => {
            const response = await fetch(origin + '/user/' + user.id + suffix)
            assert.equal(response.status, 200)
            assert.match(response.headers.get('content-type'), /application\/json/)
            return (await response.json()).data
        }))
        const expected = [fixtures.activity, fixtures.averageSessions, fixtures.performance]
            .map(rows => rows.find(item => item.userId === user.id))
        assert.deepEqual(assembleDashboard(user.id, ...responses),
            assembleDashboard(user.id, user, ...expected))
    })
}

test('every profile endpoint returns 404 for an unknown user', async () => {
    for (const suffix of endpoints) {
        const response = await fetch(origin + '/user/99999' + suffix)
        assert.equal(response.status, 404)
        await response.text()
    }
})

test('all endpoints reject alternate numeric spellings of a real athlete ID', async () => {
    const { profileId } = await import('../frontend/src/services/assembleDashboard.js')
    for (const id of ['012', '12.0', '0xc', '12e0', '+12', ' 12', '12 ']) {
        assert.equal(profileId(id), null)
        for (const suffix of endpoints) {
            const path = '/user/' + encodeURIComponent(id) + suffix
            const response = await fetch(origin + path)
            assert.equal(response.status, 404, path)
            assert.equal(await response.json(), 'can not get user')
        }
    }
})
