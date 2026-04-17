const { getPool, sql } = require('../config/db');
const { logActivity }  = require('../models/activityLog');

async function createRequest(req, res, next) {
  try {
    const { request_type, description, priority } = req.body;
    const pool = getPool();
    const result = await pool.request()
      .input('uid',  sql.Int,      req.user.user_id)
      .input('type', sql.NVarChar, request_type)
      .input('desc', sql.NVarChar, description)
      .input('pri',  sql.NVarChar, priority || 'Medium')
      .query(`INSERT INTO ServiceRequests (user_id,request_type,description,priority)
              OUTPUT INSERTED.request_id
              VALUES (@uid,@type,@desc,@pri)`);
    const rid = result.recordset[0].request_id;
    await logActivity(req.user.user_id, 'CREATE_REQUEST', 'ServiceRequests', rid, `Request: ${request_type}`);
    res.status(201).json({ message: 'Service request submitted', request_id: rid });
  } catch (err) { next(err); }
}

async function getRequests(req, res, next) {
  try {
    const pool = getPool();
    const { status, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;
    const r = pool.request()
      .input('offset', sql.Int, parseInt(offset))
      .input('limit',  sql.Int, parseInt(limit));

    let where = [];
    if (req.user.role === 'user') { where.push('sr.user_id = @uid'); r.input('uid', sql.Int, req.user.user_id); }
    if (status) { where.push('sr.status = @status'); r.input('status', sql.NVarChar, status); }
    const wc = where.length ? 'WHERE ' + where.join(' AND ') : '';

    const data = await r.query(`
      SELECT sr.*, u.name AS user_name, au.name AS agent_name
      FROM ServiceRequests sr
      JOIN Users u ON sr.user_id = u.user_id
      LEFT JOIN Agents ag ON sr.assigned_to = ag.agent_id
      LEFT JOIN Users  au ON ag.user_id = au.user_id
      ${wc}
      ORDER BY sr.created_date DESC
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
    `);
    res.json({ requests: data.recordset, page, limit });
  } catch (err) { next(err); }
}

async function updateRequest(req, res, next) {
  try {
    const pool = getPool();
    const { id } = req.params;
    const { status, assigned_to, priority } = req.body;
    await pool.request()
      .input('id',     sql.Int,      id)
      .input('status', sql.NVarChar, status)
      .input('agent',  sql.Int,      assigned_to || null)
      .input('pri',    sql.NVarChar, priority)
      .query(`UPDATE ServiceRequests
              SET status=ISNULL(@status,status), assigned_to=ISNULL(@agent,assigned_to),
                  priority=ISNULL(@pri,priority), updated_date=SYSUTCDATETIME()
              WHERE request_id=@id`);
    await logActivity(req.user.user_id, 'UPDATE_REQUEST', 'ServiceRequests', id, `Status→${status}`);
    res.json({ message: 'Request updated' });
  } catch (err) { next(err); }
}

module.exports = { createRequest, getRequests, updateRequest };
