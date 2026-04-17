const express = require('express');
const { authenticate } = require('../middlewares/auth');
const { createRequest, getRequests, updateRequest } = require('../controllers/serviceRequestController');

const router = express.Router();
router.use(authenticate);

router.post('/',    createRequest);
router.get('/',     getRequests);
router.put('/:id',  updateRequest);

module.exports = router;
