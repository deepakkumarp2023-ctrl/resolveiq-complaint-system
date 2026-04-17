const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const { getPool, sql } = require('../config/db');
const { logActivity }  = require('../models/activityLog');

async function register(req, res, next) {
  try {
    const { name, email, phone, password } = req.body;
    const pool = getPool();

    // Check duplicate
    const exists = await pool.request()
      .input('email', sql.NVarChar, email)
      .query('SELECT user_id FROM Users WHERE email = @email');
    if (exists.recordset.length > 0)
      return res.status(409).json({ error: 'Email already registered' });

    const hash = await bcrypt.hash(password, 10);
    const result = await pool.request()
      .input('name',  sql.NVarChar, name)
      .input('email', sql.NVarChar, email)
      .input('phone', sql.NVarChar, phone || null)
      .input('hash',  sql.NVarChar, hash)
      .query(`INSERT INTO Users (name,email,phone,password_hash,role)
              OUTPUT INSERTED.user_id
              VALUES (@name,@email,@phone,@hash,'user')`);

    const userId = result.recordset[0].user_id;
    await logActivity(userId, 'REGISTER', 'Users', userId, 'New user registered');

    res.status(201).json({ message: 'Registration successful', user_id: userId });
  } catch (err) { next(err); }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const pool = getPool();

    const result = await pool.request()
      .input('email', sql.NVarChar, email)
      .query('SELECT * FROM Users WHERE email = @email AND is_active = 1');

    const user = result.recordset[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash)))
      return res.status(401).json({ error: 'Invalid credentials' });

    const token = jwt.sign(
      { user_id: user.user_id, role: user.role, name: user.name },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );

    await logActivity(user.user_id, 'LOGIN', 'Users', user.user_id, 'User logged in',
      req.ip);

    res.json({
      token,
      user: { user_id: user.user_id, name: user.name, email: user.email, role: user.role }
    });
  } catch (err) { next(err); }
}

module.exports = { register, login };
