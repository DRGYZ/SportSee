const express = require('express')
const cors = require('cors')

const router = require('./routes')

const app = express()
app.use(cors())

app.use(router)

if (require.main === module) {
    const port = Number(process.env.PORT ?? 3000)
    const server = app.listen(port, () => console.log(`SportSee API on port ${server.address().port}`))
}

module.exports = app
