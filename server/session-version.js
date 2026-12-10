const db = require('./db');
module.exports = async function sessionCurrent(user, res) {
  try {
    const [rows] = await db.execute('SELECT authVersion, role FROM USERS WHERE userID = ?', [user.userID]);
    if (rows.length && String(rows[0].role || '').trim().toLowerCase() === 'visitor') {
      res.status(403).json({ error: 'Visitor access is no longer available. Please contact an administrator for help.', code: 'VISITOR_DISABLED' });
      return false;
    }
    if (!rows.length || Number(rows[0].authVersion) !== Number(user.authVersion || 0)) {
      res.status(401).json({ error: 'Your session has expired. Please log in again.' }); return false;
    }
    return true;
  } catch { res.status(503).json({ error: 'Unable to validate your session. Please try again.' }); return false; }
};
