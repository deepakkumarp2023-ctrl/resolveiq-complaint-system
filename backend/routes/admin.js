// admin.js
const express = require('express');
const { authenticate, authorize } = require('../middlewares/auth');
const { getDashboardStats, getAllUsers, toggleUserStatus, getActivityLogs } =
  require('../controllers/adminController');

const router = express.Router();
router.use(authenticate, authorize('admin'));

router.get('/dashboard', getDashboardStats);
router.get('/users',     getAllUsers);
router.patch('/users/:id/toggle', toggleUserStatus);
router.get('/logs',      getActivityLogs);

module.exports = router;
