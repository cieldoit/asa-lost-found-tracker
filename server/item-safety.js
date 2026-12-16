const express = require('express');
const { limitRequests } = require('./security-controls');
const FIVE_HOURS = 5;

// Conservative text signals request human review and never remove posts.
function screeningReason(title, description) {
  const text = String(title || '') + ' ' + String(description || '');
  if (/\b(?:this (?:item|report|post) is (?:a )?fake|fake (?:item|report|post)|made[ -]up (?:item|report))\b/i.test(text)) return 'possible fabricated report';
  if (/\b(?:fuck(?:ing|er)?|shit(?:ty|head)?|bitch(?:es)?|porn(?:ography|ographic)?)\b/i.test(text)) return 'potentially inappropriate language';
  return null;
}
async function notifyScreening(c, itemID, title, reason) {
  const [admins] = await c.execute("SELECT userID FROM USERS WHERE LOWER(role) IN ('admin','administrator') AND userStatus = 'active'");
  for (const admin of admins) await c.execute('INSERT INTO NOTIFICATIONS (userID,itemID,message) VALUES (?,?,?)',
    [admin.userID,itemID,'Post "' + title + '" (#' + itemID + ') needs review for ' + reason + '. This is an automated text flag.']);
  return admins.length;
}

async function sweepTurnover(db, realtime) {
  const c = await db.getConnection();
  let count = 0;
  try {
    await c.beginTransaction();
    const [items] = await c.execute("SELECT itemID, title FROM ITEMS WHERE itemType = 'found' AND itemStatus IN ('approved','pending','claimed') AND resolvedAt IS NULL AND foundTurnedOverAt IS NULL AND foundTurnoverNoticeAt IS NULL AND createdAt <= DATE_SUB(NOW(), INTERVAL 5 HOUR) ORDER BY itemID FOR UPDATE");
    const [admins] = await c.execute("SELECT userID FROM USERS WHERE LOWER(role) IN ('admin','administrator') AND userStatus = 'active'");
    if (admins.length) for (const item of items) {
      await c.execute('UPDATE ITEMS SET foundTurnoverNoticeAt = NOW() WHERE itemID = ?', [item.itemID]);
      for (const admin of admins) await c.execute('INSERT INTO NOTIFICATIONS (userID,itemID,message) VALUES (?,?,?)',
        [admin.userID,item.itemID,'Found item "' + item.title + '" (#' + item.itemID + ') has no recorded turnover after 5 hours. Review and contact the reporter if needed.']);
      count++;
    }
    await c.commit();
  } catch (e) { await c.rollback().catch(() => {}); throw e; }
  finally { c.release(); }
  if (count) {
    realtime.emitToRole('admin','notifications-changed',{reason:'turnover-overdue'});
    realtime.emitToRole('admin','admin-data-changed',{reason:'turnover-overdue'});
  }
  return count;
}

function routes({db,realtime,authenticateToken,authenticateAdmin}) {
  const router = express.Router();
  router.post('/items/:id/flag', authenticateToken, limitRequests('item-flag', 20, 15), async (req,res) => {
    const id = req.params.id, reason = String(req.body.reason || '').trim();
    const type = String(req.body.type || '');
    if (!/^\d+$/.test(id) || !['inappropriate-item','suspected-fake'].includes(type) || !reason || reason.length > 1000)
      return res.status(400).json({error:'Choose a reason and describe the concern in up to 1,000 characters.'});
    let c;
    try {
      c = await db.getConnection(); await c.beginTransaction();
      const [[item]] = await c.execute("SELECT itemID,title,userID FROM ITEMS WHERE itemID = ? AND itemStatus IN ('approved','pending','claimed') AND resolvedAt IS NULL FOR UPDATE",[id]);
      if (!item) { await c.rollback(); return res.status(404).json({error:'Active item not found.'}); }
      if (String(item.userID) === String(req.user.userID)) { await c.rollback(); return res.status(400).json({error:'You cannot flag your own post.'}); }
      const path = '/items/' + id;
      const [[existing]] = await c.execute("SELECT issueReportID FROM ISSUE_REPORTS WHERE userID = ? AND pagePath = ? AND issueType IN ('inappropriate-item','suspected-fake') AND status IN ('new','reviewing') LIMIT 1",[req.user.userID,path]);
      if (existing) { await c.rollback(); return res.status(409).json({error:'You already flagged this item for review.'}); }
      const [[reporter]] = await c.execute('SELECT userName,role FROM USERS WHERE userID = ?',[req.user.userID]);
      const [result] = await c.execute('INSERT INTO ISSUE_REPORTS (userID,reporterName,reporterRole,issueType,description,pagePath) VALUES (?,?,?,?,?,?)',
        [req.user.userID,reporter?.userName || null,reporter?.role || null,type,reason,path]);
      const [admins] = await c.execute("SELECT userID FROM USERS WHERE LOWER(role) IN ('admin','administrator') AND userStatus = 'active'");
      for (const admin of admins) await c.execute('INSERT INTO NOTIFICATIONS (userID,itemID,message) VALUES (?,?,?)',
        [admin.userID,id,'Item #' + id + ' "' + item.title + '" was flagged for ' + (type === 'suspected-fake' ? 'a suspected fake report' : 'inappropriate content') + '. Review Issue Reports #' + result.insertId + '.']);
      await c.commit();
      realtime.emitToRole('admin','notifications-changed',{reason:'item-flagged',itemID:id});
      realtime.emitToRole('admin','admin-data-changed',{reason:'item-flagged',itemID:id});
      return res.status(201).json({message:'Flag sent to administrators for review.'});
    } catch { if(c) await c.rollback().catch(()=>{}); return res.status(503).json({error:'Could not send the flag. Please try again.'}); }
    finally { c?.release(); }
  });
  router.put('/admin/items/:id/turnover', authenticateAdmin, async (req,res) => {
    const id=req.params.id;
    if (!/^\d+$/.test(id)) return res.status(400).json({error:'Invalid item ID.'});
    try {
      const [result] = await db.execute("UPDATE ITEMS SET foundTurnedOverAt = NOW(), foundTurnoverAdminID = ? WHERE itemID = ? AND itemType = 'found' AND itemStatus IN ('approved','pending','claimed') AND resolvedAt IS NULL AND foundTurnedOverAt IS NULL",[req.user.userID,id]);
      if (!result.affectedRows) return res.status(409).json({error:'Item is closed or turnover was already recorded.'});
      realtime.emitToRole('admin','admin-data-changed',{reason:'turnover-recorded',itemID:id});
      return res.json({message:'Turnover recorded.'});
    } catch { return res.status(503).json({error:'Could not record turnover.'}); }
  });
  return router;
}
module.exports = { FIVE_HOURS, sweepTurnover, routes, screeningReason, notifyScreening };
