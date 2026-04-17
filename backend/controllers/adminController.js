const { getPool, sql } = require('../config/db');

async function getDashboardStats(req, res, next) {
  try {
    const pool = getPool();
    const stats = await pool.request().query(`
      SELECT
        (SELECT COUNT(*) FROM Complaints)                             AS total_complaints,
        (SELECT COUNT(*) FROM Complaints WHERE status='Resolved')     AS resolved,
        (SELECT COUNT(*) FROM Complaints WHERE status='Submitted')    AS pending,
        (SELECT COUNT(*) FROM Complaints WHERE status='In Progress')  AS in_progress,
        (SELECT COUNT(*) FROM Complaints WHERE status='Assigned')     AS assigned,
        (SELECT COUNT(*) FROM Users WHERE role='user')                AS total_users,
        (SELECT COUNT(*) FROM Agents)                                 AS total_agents,
        (SELECT COUNT(*) FROM ServiceRequests)                        AS total_requests
    `);

    const agentWorkload = await pool.request().query(`
      SELECT u.name AS agent_name, COUNT(c.complaint_id) AS open_complaints
      FROM Agents ag
      JOIN Users u ON ag.user_id = u.user_id
      LEFT JOIN Complaints c ON c.assigned_agent = ag.agent_id
        AND c.status NOT IN ('Resolved','Closed')
      GROUP BY u.name
      ORDER BY open_complaints DESC
    `);

    const trend = await pool.request().query(`
      SELECT CAST(created_date AS DATE) AS date, COUNT(*) AS count
      FROM Complaints
      WHERE created_date >= DATEADD(day, -30, GETUTCDATE())
      GROUP BY CAST(created_date AS DATE)
      ORDER BY date
    `);

    res.json({
      stats: stats.recordset[0],
      agent_workload: agentWorkload.recordset,
      complaint_trend: trend.recordset
    });
  } catch (err) { next(err); }
}

async function getAllUsers(req, res, next) {
  try {
    const pool = getPool();
    const result = await pool.request().query(
      `SELECT user_id, name, email, phone, role, is_active, created_at
       FROM Users ORDER BY created_at DESC`
    );
    res.json(result.recordset);
  } catch (err) { next(err); }
}

async function toggleUserStatus(req, res, next) {
  try {
    const pool = getPool();
    const { id } = req.params;
    await pool.request().input('id', sql.Int, id)
      .query('UPDATE Users SET is_active = 1 - is_active WHERE user_id = @id');
    res.json({ message: 'User status toggled' });
  } catch (err) { next(err); }
}

async function getActivityLogs(req, res, next) {
  try {
    const pool = getPool();
    const { page = 1, limit = 50 } = req.query;
    const offset = (page - 1) * limit;
    const result = await pool.request()
      .input('offset', sql.Int, parseInt(offset))
      .input('limit',  sql.Int, parseInt(limit))
      .query(`
        SELECT al.*, u.name AS user_name
        FROM ActivityLogs al
        JOIN Users u ON al.user_id = u.user_id
        ORDER BY al.created_at DESC
        OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
      `);
    res.json(result.recordset);
  } catch (err) { next(err); }
}

module.exports = { getDashboardStats, getAllUsers, toggleUserStatus, getActivityLogs };
