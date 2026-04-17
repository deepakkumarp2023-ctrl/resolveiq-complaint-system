const express  = require('express');
const multer   = require('multer');
const { authenticate, authorize } = require('../middlewares/auth');
const {
  createComplaint, getComplaints, getComplaintById,
  updateComplaint, deleteComplaint
} = require('../controllers/complaintController');

const router  = express.Router();
const upload  = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

router.use(authenticate);

router.post('/',    upload.single('attachment'), createComplaint);
router.get('/',     getComplaints);
router.get('/:id',  getComplaintById);
router.put('/:id',  updateComplaint);
router.delete('/:id', authorize('admin'), deleteComplaint);

module.exports = router;
