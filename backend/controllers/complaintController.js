const { getPool, sql } = require('../config/db');
const { logActivity }  = require('../models/activityLog');
const { uploadToBlob } = require('../config/blobStorage');

async function createComplaint(req, res, next) {
  try {
    const { title, description, category, priority } = req.body;
    const userId = req.user.user_id;
    const pool   = getPool();

    let attachmentUrl = null;
    if (req.file) {
      attachmentUrl = await uploadToBlob(req.file);
    }

    const result = await pool.request()
      .input('user_id',      sql.Int,      userId)
      .input('title',        sql.NVarChar, title)
      .input('description',  sql.NVarChar, description)
      .input('category',     sql.NVarChar, category)
      .input('priority',     sql.NVarChar, priority || 'Medium')
      .input('attachment',   sql.NVarChar, attachmentUrl)
      .query(`INSERT INTO Complaints
                (user_id,title,description,category,priority,attachment_url)
              OUTPUT INSERTED.complaint_id
              VALUES (@user_id,@title,@description,@category,@priority,@attachment)`);

    const cid = result.recordset[0].complaint_id;
    await logActivity(userId, 'CREATE_COMPLAINT', 'Complaints', cid, `Complaint created: ${title}`);
    res.status(201).json({ message: 'Complaint submitted', complaint_id: cid });
  } catch (err) { next(err); }
}

async function getComplaints(req, res, next) {
  try {
    const pool = getPool();
    const { status, category, priority, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    let where = [];
    const r = pool.request()
      .input('offset', sql.Int, parseInt(offset))
      .input('limit',  sql.Int, parseInt(limit));

    // Non-admins see only their own
    if (req.user.role === 'user') {
      where.push('c.user_id = @uid');
      r.input('uid', sql.Int, req.user.user_id);
    }
    if (req.user.role === 'agent') {
      const agentRes = await pool.request()
        .input('uid', sql.Int, req.user.user_id)
        .query('SELECT agent_id FROM Agents WHERE user_id = @uid');
      if (agentRes.recordset.length) {
        where.push('c.assigned_agent = @aid');
        r.input('aid', sql.Int, agentRes.recordset[0].agent_id);
      }
    }
    if (status)   { where.push('c.status = @status');     r.input('status',   sql.NVarChar, status);   }
    if (category) { where.push('c.category = @category'); r.input('category', sql.NVarChar, category); }
    if (priority) { where.push('c.priority = @priority'); r.input('priority', sql.NVarChar, priority); }

    const whereClause = where.length ? 'WHERE ' + where.join(' AND ') : '';

    const data = await r.query(`
      SELECT c.*, u.name AS user_name, u.email AS user_email,
             a.user_id AS agent_user_id,
             au.name  AS agent_name
      FROM Complaints c
      JOIN Users u ON c.user_id = u.user_id
      LEFT JOIN Agents ag ON c.assigned_agent = ag.agent_id
      LEFT JOIN Users  au ON ag.user_id = au.user_id
      LEFT JOIN Agents a  ON c.assigned_agent = a.agent_id
      ${whereClause}
      ORDER BY c.created_date DESC
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
    `);

    const total = await r.query(`
      SELECT COUNT(*) AS total FROM Complaints c ${whereClause}
    `);

    res.json({ complaints: data.recordset, total: total.recordset[0].total, page, limit });
  } catch (err) { next(err); }
}

async function getComplaintById(req, res, next) {
  try {
    const pool = getPool();
    const { id } = req.params;
    const result = await pool.request()
      .input('id', sql.Int, id)
      .query(`
        SELECT c.*, u.name AS user_name, u.email AS user_email,
               au.name AS agent_name
        FROM Complaints c
        JOIN Users u ON c.user_id = u.user_id
        LEFT JOIN Agents ag ON c.assigned_agent = ag.agent_id
        LEFT JOIN Users  au ON ag.user_id = au.user_id
        WHERE c.complaint_id = @id
      `);

    if (!result.recordset.length)
      return res.status(404).json({ error: 'Complaint not found' });

    const c = result.recordset[0];
    // Permission: user can only see own
    if (req.user.role === 'user' && c.user_id !== req.user.user_id)
      return res.status(403).json({ error: 'Access denied' });

    res.json(c);
  } catch (err) { next(err); }
}

async function updateComplaint(req, res, next) {
  try {
    const pool = getPool();
    const { id } = req.params;
    const { status, priority, assigned_agent, resolution_note } = req.body;

    const existing = await pool.request()
      .input('id', sql.Int, id)
      .query('SELECT * FROM Complaints WHERE complaint_id = @id');
    if (!existing.recordset.length)
      return res.status(404).json({ error: 'Complaint not found' });

    const c = existing.recordset[0];
    const newStatus   = status          || c.status;
    const newPriority = priority        || c.priority;
    const newAgent    = assigned_agent  !== undefined ? assigned_agent : c.assigned_agent;
    const newNote     = resolution_note !== undefined ? resolution_note : c.resolution_note;
    const resolvedDate = (newStatus === 'Resolved' && c.status !== 'Resolved')
      ? new Date() : c.resolved_date;

    await pool.request()
      .input('id',       sql.Int,       id)
      .input('status',   sql.NVarChar,  newStatus)
      .input('priority', sql.NVarChar,  newPriority)
      .input('agent',    sql.Int,       newAgent)
      .input('note',     sql.NVarChar,  newNote)
      .input('resolved', sql.DateTime2, resolvedDate)
      .query(`UPDATE Complaints
              SET status=@status, priority=@priority, assigned_agent=@agent,
                  resolution_note=@note, resolved_date=@resolved,
                  updated_date=SYSUTCDATETIME()
              WHERE complaint_id=@id`);

    await logActivity(req.user.user_id, 'UPDATE_COMPLAINT', 'Complaints', id,
      `Status→${newStatus}`);
    res.json({ message: 'Complaint updated' });
  } catch (err) { next(err); }
}

async function deleteComplaint(req, res, next) {
  try {
    if (req.user.role !== 'admin')
      return res.status(403).json({ error: 'Only admins can delete complaints' });
    const pool = getPool();
    const { id } = req.params;
    await pool.request().input('id', sql.Int, id)
      .query('DELETE FROM Complaints WHERE complaint_id = @id');
    await logActivity(req.user.user_id, 'DELETE_COMPLAINT', 'Complaints', id, 'Complaint deleted');
    res.json({ message: 'Complaint deleted' });
  } catch (err) { next(err); }
}

module.exports = { createComplaint, getComplaints, getComplaintById, updateComplaint, deleteComplaint };
