const sql = require('mssql');

const config = {
  server:   '127.0.0.1',
  port:     1433,
  database: 'ComplaintDB',
  user:     'resolveiq_user',
  password: 'ResolveIQ@123',
  options: {
    encrypt:                false,
    trustServerCertificate: true,
    enableArithAbort:       true
  },
  pool: { max: 10, min: 0, idleTimeoutMillis: 30000 }
};

let pool;

async function connectDB() {
  try {
    pool = await sql.connect(config);
    console.log('Connected to Azure SQL Database');
    return pool;
  } catch (err) {
    console.error('DB connection error:', err.message);
    throw err;
  }
}

function getPool() {
  if (!pool) throw new Error('Database not initialised');
  return pool;
}

module.exports = { connectDB, getPool, sql };