// server/routes/admin.js
const express = require('express');
const router = express.Router();
const db = require('../db');
const realtime = require('../realtime');
const deleteItem = require('../delete-item');

function formatPickupSchedule(date, start, end) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const validTime = value => typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
  if (!validTime(start) || (end && (!validTime(end) || end <= start))) return null;
  const day = new Date(date + 'T00:00:00+08:00');
  if (Number.isNaN(day.getTime())) return null;
  const localDate = value => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(value);
  const isoDate = value => { const parts = Object.fromEntries(localDate(value).map(part => [part.type, part.value])); return `${parts.year}-${parts.month}-${parts.day}`; };
  if (isoDate(day) !== date || date < isoDate(new Date())) return null;
  const dateLabel = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', month: 'long', day: 'numeric', year: 'numeric' }).format(day);
  const timeLabel = value => { const [hour, minute] = value.split(':').map(Number); return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`; };
  return `${dateLabel}, ${timeLabel(start)}${end ? ' - ' + timeLabel(end) : ''} (Philippine time)`;
}
/* ================= ADMIN STATS ================= */
router.get('/stats', async (req, res) => {
  try {
    const [[stats]] = await db.query(`
      SELECT
        (SELECT COUNT(*) FROM USERS) AS totalUsers,
        (SELECT COUNT(*) FROM ITEMS WHERE itemType = 'lost') AS totalLost,
        (SELECT COUNT(*) FROM ITEMS WHERE itemType = 'found') AS totalFound,
        (SELECT COUNT(*) FROM CLAIMS WHERE claimStatus = 'pending') AS pendingClaims,
        (SELECT COUNT(*) FROM ITEMS WHERE resolvedAt IS NOT NULL OR itemStatus = 'resolved') AS resolvedItems
    `);

    res.json({
      totalUsers: stats.totalUsers || 0,
      totalLost: stats.totalLost || 0,
      totalFound: stats.totalFound || 0,
      pendingClaims: stats.pendingClaims || 0,
      resolvedItems: stats.resolvedItems || 0
    });
  } catch (err) {
    console.error('An application operation failed.');
    res.status(500).json({ message: 'Failed to fetch admin stats' });
  }
});

/* ================= USERS ================= */
router.get('/users', async (req, res) => {
  try {
    const [users] = await db.query(`
      SELECT userID, userName, email,
        CASE WHEN LOWER(role) = 'visitor' THEN 'Disabled account' ELSE role END AS role,
        CASE WHEN LOWER(role) = 'visitor' THEN 1 ELSE 0 END AS roleDisabled,
        CASE WHEN LOWER(role) = 'visitor' THEN 'disabled' ELSE userStatus END AS userStatus,
        profilePhotoData, createdAt
      FROM USERS
      ORDER BY userID DESC
    `);
    res.json(users);
  } catch (err) {
    console.error('An application operation failed.');
    res.status(500).json({ message: 'Failed to fetch users' });
  }
});

router.put('/users/:userID/status', async (req, res) => {
  try {
    const { status } = req.body;
    if (!['active', 'suspended'].includes(status)) return res.status(400).json({ error: 'Invalid account status.' });
    const [[user]] = await db.query('SELECT role FROM USERS WHERE userID = ?', [req.params.userID]);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    if (String(user.role || '').trim().toLowerCase() === 'visitor') {
      return res.status(403).json({ error: 'This account is disabled and cannot be reactivated.' });
    }
    await db.query(`UPDATE USERS SET userStatus = ?, authVersion = authVersion + 1 WHERE userID = ?`, [status, req.params.userID]);
    realtime.disconnectUser(req.params.userID);
    res.json({ message: 'User status updated successfully' });
  } catch (err) {
    console.error('An application operation failed.');
    res.status(500).json({ message: 'Failed to update user status' });
  }
});

/* ================= ITEMS ================= */
router.get('/items', async (req, res) => {
  try {
    const [items] = await db.query(`
      SELECT
        i.itemID,
        i.title, i.finderName, i.finderContact,
        i.description,
        i.itemType,
        i.itemStatus,
        i.resolvedAt, i.foundTurnedOverAt, i.foundTurnoverNoticeAt,
        i.locationID,
        i.locationDetail,
        i.itemPhotoData,
        i.dateOccured,
        i.createdAt,
        i.editedAt,
        c.categoryName AS category,
        u.userName AS reporterName,
        u.role AS reporterRole,
        sl.storageName AS location,
        sl.photoData AS locationPhoto,
        pending.claimID AS pendingClaimID,
        pending.userName AS pendingClaimantName,
        pending.email AS pendingClaimantEmail
      FROM ITEMS i
      LEFT JOIN CATEGORIES c ON i.categoryID = c.categoryID
      LEFT JOIN USERS u ON i.userID = u.userID
      LEFT JOIN STORAGE_LOCATIONS sl ON i.locationID = sl.locationID
      LEFT JOIN (
        SELECT c.claimID, c.itemID, u2.userName, u2.email
        FROM CLAIMS c
        JOIN USERS u2 ON c.userID = u2.userID
        WHERE c.claimStatus = 'pending'
          AND c.claimID = (
            SELECT MIN(c2.claimID)
            FROM CLAIMS c2
            WHERE c2.itemID = c.itemID AND c2.claimStatus = 'pending'
          )
      ) pending ON pending.itemID = i.itemID
      ORDER BY i.createdAt DESC
    `);
    res.json(items);
  } catch (err) {
    console.error('An application operation failed.');
    res.status(500).json({ message: 'Failed to fetch items' });
  }
});

router.put('/items/:id/resolve', async (req, res) => {
  try {
    const [items] = await db.query('SELECT userID, title, itemStatus, resolvedAt FROM ITEMS WHERE itemID = ?', [req.params.id]);
    if (items.length === 0) return res.status(404).json({ error: "Item not found." });
    const item = items[0];

    const [changed] = await db.query(`UPDATE ITEMS SET resolvedAt = CURRENT_TIMESTAMP WHERE itemID = ? AND resolvedAt IS NULL AND itemStatus IN ('approved','pending','claimed')`, [req.params.id]);
    if (!changed.affectedRows) return res.status(409).json({ error: 'This item cannot be resolved again.' });

    await db.query(`INSERT INTO NOTIFICATIONS (userID, itemID, message) VALUES (?, ?, ?)`, [
      item.userID, req.params.id,
      `Your item "${item.title}" has been marked as resolved.`
    ]);

    realtime.emitToUser(item.userID, 'notifications-changed', { reason: 'item-resolved', itemID: req.params.id });
    realtime.emitToAll('items-changed', { reason: 'item-resolved', itemID: req.params.id });
    realtime.emitToRole('admin', 'admin-data-changed', { reason: 'item-resolved', itemID: req.params.id });

    res.json({ message: 'Item resolved successfully' });
  } catch (err) {
    console.error('An application operation failed.');
    res.status(500).json({ message: 'Failed to resolve item' });
  }
});

router.delete('/items/:id', async (req, res) => {
  try {
    await deleteItem(req.params.id);
    realtime.emitToAll('items-changed', { reason: 'item-deleted', itemID: req.params.id });
    realtime.emitToRole('admin', 'admin-data-changed', { reason: 'item-deleted', itemID: req.params.id });

    res.json({ message: 'Item deleted successfully' });
  } catch (err) {
    console.error('An application operation failed.');
    res.status(500).json({ message: 'Failed to delete item' });
  }
});

/* ================= CLAIMS ================= */
router.get('/claims', async (req, res) => {
  try {
    const [claims] = await db.query(`
      SELECT
        c.claimID,
        c.claimStatus,
        c.proof,
        (c.attachment IS NOT NULL) AS hasAttachment,
        c.createdAt,
        c.pickupLocation,
        c.pickupSchedule,
        c.adminNote,
        c.retrievedAt,
        u.userName,
        u.email,
        u.role,
        i.title AS itemTitle,
        i.description,
        i.itemPhotoData,
        i.itemType,
        i.itemID,
        approver.userName AS approvedBy,
        COALESCE(sl.storageName, i.locationDetail, 'Campus') AS pickupLocationSource
      FROM CLAIMS c
      JOIN USERS u ON c.userID = u.userID
      JOIN ITEMS i ON c.itemID = i.itemID
      LEFT JOIN USERS approver ON c.approvedByUserID = approver.userID
      LEFT JOIN STORAGE_LOCATIONS sl ON i.locationID = sl.locationID
      ORDER BY c.createdAt DESC
    `);
    res.json(claims);
  } catch (err) {
    console.error('An application operation failed.');
    res.status(500).json({ message: 'Failed to fetch claims' });
  }
});

router.put('/claims/:id/approve', async (req, res) => {
  try {
    const { pickupLocation, pickupDate, pickupStartTime, pickupEndTime, adminNote } = req.body || {};
    const pickupSchedule = formatPickupSchedule(pickupDate, pickupStartTime, pickupEndTime);
    if (!pickupSchedule || !pickupLocation) {
      return res.status(400).json({ error: 'Choose a current pick-up location and enter a pickup schedule.' });
    }
    const [activeLocations] = await db.query(
      'SELECT locationID, storageName, building FROM STORAGE_LOCATIONS WHERE isActive = 1 AND isPickupLocation = 1 AND LOWER(TRIM(COALESCE(storageName, building))) = LOWER(TRIM(?)) LIMIT 1',
      [pickupLocation]
    );
    if (!activeLocations.length) {
      return res.status(400).json({ error: 'Choose a current pick-up location and enter a pickup schedule.' });
    }
    const pickupOffice = activeLocations[0];
    const pickupLabel = pickupOffice.building && pickupOffice.building !== pickupOffice.storageName
      ? pickupOffice.storageName + ' - ' + pickupOffice.building
      : pickupOffice.storageName || pickupLocation;

    const claim = await require('../claim-integrity').approveClaim(db, req.params.id, {
      location: pickupLocation, schedule: pickupSchedule, note: String(adminNote || '').slice(0,2000),
      adminID: req.user.userID, label: pickupLabel
    });
    realtime.emitToUser(claim.userID, 'notifications-changed', { reason: 'claim-approved', itemID: claim.itemID });
    realtime.emitToUser(claim.ownerID, 'notifications-changed', { reason: 'claim-approved', itemID: claim.itemID });
    realtime.emitToAll('items-changed', { reason: 'claim-approved', itemID: claim.itemID });
    realtime.emitToRole('admin', 'claims-changed', { reason: 'claim-approved', itemID: claim.itemID });

    res.json({ message: 'Claim approved successfully' });
  } catch (err) {
    res.status(err.status || 503).json({ error: err.status ? err.message : 'Failed to approve claim' });
  }
});

router.put('/claims/:id/reject', async (req, res) => {
  try {
    const { adminNote } = req.body || {};

    const [claims] = await db.query(`
      SELECT c.userID, c.itemID, i.title
      FROM CLAIMS c
      JOIN ITEMS i ON c.itemID = i.itemID
      WHERE c.claimID = ?
    `, [req.params.id]);

    if (claims.length === 0) return res.status(404).json({ error: "Claim not found." });
    const claim = claims[0];

    const [updated] = await db.query(`
      UPDATE CLAIMS
      SET claimStatus = 'rejected', adminNote = ?
      WHERE claimID = ? AND claimStatus = 'pending'
    `, [String(adminNote || '').slice(0,2000), req.params.id]);
    if (!updated.affectedRows) return res.status(409).json({ error: 'This claim is no longer pending.' });

    await db.query(`INSERT INTO NOTIFICATIONS (userID, itemID, message) VALUES (?, ?, ?)`, [
      claim.userID,
      claim.itemID,
      `Your claim for "${claim.title}" has been rejected.${adminNote ? ` Reason: ${adminNote}` : ''}`
    ]);

    realtime.emitToUser(claim.userID, 'notifications-changed', { reason: 'claim-rejected', itemID: claim.itemID });
    realtime.emitToRole('admin', 'claims-changed', { reason: 'claim-rejected', itemID: claim.itemID });

    res.json({ message: 'Claim rejected successfully' });
  } catch (err) {
    console.error('An application operation failed.');
    res.status(500).json({ message: 'Failed to reject claim' });
  }
});

/* ================= APPEALS / ITEM REPORTS ================= */
router.get('/appeals', async (req, res) => {
  try {
    const [appeals] = await db.query(`
      SELECT
        a.reportID AS appealID,
        a.reportedBy AS userID,
        a.itemID,
        COALESCE(NULLIF(a.details, ''), a.reason) AS reason,
        a.reason AS reasonCategory,
        a.reportStatus,
        a.createdAt,
        u.userName,
        u.role,
        i.title AS itemTitle,
        i.itemType,
        i.itemStatus
      FROM ITEM_APPEALS a
      LEFT JOIN USERS u ON a.reportedBy = u.userID
      LEFT JOIN ITEMS i ON a.itemID = i.itemID
      ORDER BY a.createdAt DESC
    `);
    res.json(appeals);
  } catch (err) {
    console.error('An application operation failed.');
    res.status(500).json({ message: 'Failed to fetch item reports' });
  }
});

module.exports = router;
