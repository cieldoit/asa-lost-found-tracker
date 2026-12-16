const db = require('./db');
module.exports = async function sessionCurrent(user, res) {
  try {
    if (!user || !Number.isSafeInteger(Number(user.userID))) {
      res.status(401).json({ error: 'Please log in again.' }); return false;
    }
    const [rows] = await db.execute('SELECT authVersion, role, userStatus FROM USERS WHERE userID = ?', [user.userID]);
    const current = rows[0];
    if (current && String(current.role || '').trim().toLowerCase() === 'visitor') {
      res.status(403).json({ error: 'Visitor access is no longer available.', code: 'VISITOR_DISABLED' }); return false;
    }
    if (!current || current.userStatus !== 'active' || Number(current.authVersion) !== Number(user.authVersion || 0)) {
      res.status(401).json({ error: 'Your session has expired. Please log in again.' }); return false;
    }
    user.role = current.role;
    return true;
  } catch { res.status(503).json({ error: 'Unable to validate your session. Please try again.' }); return false; }
};
