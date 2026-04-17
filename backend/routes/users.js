const express  = require('express');
const bcrypt   = require('bcryptjs');
const { authenticate } = require('../middlewares/auth');
const { getPool, sql } = require('../config/db');

const router = express.Router();
router.use(authenticate);

router.get('/:id', async (req, res, next) => {
  try {
    const pool = getPool();
    const result = await pool.request()
      .input('id', sql.Int, req.params.id)
      .query('SELECT user_id,name,email,phone,role,created_at FROM Users WHERE user_id=@id');
    if (!result.recordset.length) return res.status(404).json({ error: 'User not found' });
    // Users can only view themselves
    if (req.user.role === 'user' && req.user.user_id !== parseInt(req.params.id))
      return res.status(403).json({ error: 'Access denied' });
    res.json(result.recordset[0]);
  } catch (err) { next(err); }
});

router.put('/:id', async (req, res, next) => {
  try {
    if (req.user.user_id !== parseInt(req.params.id) && req.user.role !== 'admin')
      return res.status(403).json({ error: 'Access denied' });
    const { name, phone, password } = req.body;
    const pool = getPool();
    const r = pool.request().input('id', sql.Int, req.params.id);
    let sets = [];
    if (name)     { sets.push('name=@name');  r.input('name', sql.NVarChar, name); }
    if (phone)    { sets.push('phone=@phone'); r.input('phone', sql.NVarChar, phone); }
    if (password) {
      const hash = await bcrypt.hash(password, 10);
      sets.push('password_hash=@hash');
      r.input('hash', sql.NVarChar, hash);
    }
    if (!sets.length) return res.status(400).json({ error: 'Nothing to update' });
    sets.push('updated_at=SYSUTCDATETIME()');
    await r.query(`UPDATE Users SET ${sets.join(',')} WHERE user_id=@id`);
    res.json({ message: 'Profile updated' });
  } catch (err) { next(err); }
});

module.exports = router;
