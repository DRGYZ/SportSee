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
    return (req, res) => handleNoUserData(res, lookup(Number(req.params.id)))
}

router.get('/user/:id', userResource(getUserById))
router.get('/user/:id/activity', userResource(getUserActivityById))
router.get('/user/:id/average-sessions', userResource(getUserAverageSession))
router.get('/user/:id/performance', userResource(getUserPerformance))

module.exports = router
