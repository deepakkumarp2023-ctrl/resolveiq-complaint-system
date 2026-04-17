const { getPool, sql } = require('../config/db');

async function logActivity(userId, action, entityType, entityId, details, ipAddress) {
  try {
    const pool = getPool();
    await pool.request()
      .input('uid',    sql.Int,      userId)
      .input('action', sql.NVarChar, action)
      .input('etype',  sql.NVarChar, entityType || null)
      .input('eid',    sql.Int,      entityId   || null)
      .input('detail', sql.NVarChar, details    || null)
      .input('ip',     sql.NVarChar, ipAddress  || null)
      .query(`INSERT INTO ActivityLogs
              (user_id,action,entity_type,entity_id,details,ip_address)
              VALUES (@uid,@action,@etype,@eid,@detail,@ip)`);
  } catch (err) {
    // Non-blocking — log but don't fail the request
    console.error('Activity log error:', err.message);
  }
}

module.exports = { logActivity };
