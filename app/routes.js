const express = require('express')

const router = express.Router()

const {
    getUserById,
    getUserActivityById,
    getUserAverageSession,
    getUserPerformance
} = require('./models')

const {
    handleNoUserData
} = require('./middleware')


function userResource(lookup) {
    return (req, res) => {
        // Match the dashboard's positive decimal IDs. Number alone would
        // also resolve 012, 12.0 and 0xc to the same athlete.
        const id = Number(req.params.id)
        const valid = Number.isSafeInteger(id) && id > 0 && String(id) === req.params.id
        return handleNoUserData(res, valid ? lookup(id) : null)
    }
}

router.get('/user/:id', userResource(getUserById))
router.get('/user/:id/activity', userResource(getUserActivityById))
router.get('/user/:id/average-sessions', userResource(getUserAverageSession))
router.get('/user/:id/performance', userResource(getUserPerformance))

module.exports = router
