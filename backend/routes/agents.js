const express  = require('express');
const { authenticate, authorize } = require('../middlewares/auth');
const { getPool, sql } = require('../config/db');

const router = express.Router();
router.use(authenticate);

// List all agents (admin use)
router.get('/', authorize('admin'), async (req, res, next) => {
  try {
    const pool = getPool();
    const result = await pool.request().query(`
      SELECT ag.agent_id, ag.department, ag.is_available,
             u.user_id, u.name, u.email,
             COUNT(c.complaint_id) AS open_complaints
      FROM Agents ag
      JOIN Users u ON ag.user_id = u.user_id
      LEFT JOIN Complaints c ON c.assigned_agent = ag.agent_id
        AND c.status NOT IN ('Resolved','Closed')
      GROUP BY ag.agent_id, ag.department, ag.is_available, u.user_id, u.name, u.email
    `);
    res.json(result.recordset);
  } catch (err) { next(err); }
});

// Promote user to agent
router.post('/', authorize('admin'), async (req, res, next) => {
  try {
    const { user_id, department } = req.body;
    const pool = getPool();
    await pool.request()
      .input('uid',  sql.Int,      user_id)
      .input('dept', sql.NVarChar, department || null)
      .query(`INSERT INTO Agents (user_id, department) VALUES (@uid, @dept);
              UPDATE Users SET role='agent' WHERE user_id=@uid`);
    res.status(201).json({ message: 'Agent created' });
  } catch (err) { next(err); }
});

module.exports = router;
