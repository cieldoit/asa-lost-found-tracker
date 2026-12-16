// The caller holds the item row lock before checking or changing claims.
async function lockItem(connection, itemID) {
  const [[item]] = await connection.execute(
    'SELECT itemID, userID, title, itemType, itemStatus, resolvedAt FROM ITEMS WHERE itemID = ? FOR UPDATE', [itemID]);
  return item;
}
function eligible(item, claimantID) {
  return item && item.itemType === 'found' && ['approved','pending'].includes(item.itemStatus) &&
    !item.resolvedAt && String(item.userID) !== String(claimantID);
}
function conflict(message) { return Object.assign(new Error(message), { status: 409 }); }
async function createClaim(db, { itemID, userID, proof, attachment }) {
  const c = await db.getConnection();
  try {
    await c.beginTransaction();
    const item = await lockItem(c, itemID);
    if (!eligible(item, userID)) throw conflict('This item is not available for your claim.');
    const [[existing]] = await c.execute('SELECT claimID FROM CLAIMS WHERE itemID = ? AND userID = ? LIMIT 1 FOR UPDATE', [itemID, userID]);
    if (existing) throw conflict('You have already submitted a claim for this item.');
    const [result] = await c.execute(
      "INSERT INTO CLAIMS (userID, itemID, proof, claimStatus, attachment) VALUES (?, ?, ?, 'pending', ?)",
      [userID, itemID, proof, attachment || null]);
    await c.commit();
    return { item, claimID: result.insertId };
  } catch (err) {
    await c.rollback().catch(() => {});
    if (err.code === 'ER_DUP_ENTRY') throw conflict('You have already submitted a claim for this item.');
    throw err;
  } finally { c.release(); }
}
async function approveClaim(db, claimID, details) {
  const c = await db.getConnection();
  try {
    await c.beginTransaction();
    const [[reference]] = await c.execute('SELECT itemID FROM CLAIMS WHERE claimID = ?', [claimID]);
    if (!reference) throw Object.assign(new Error('Claim not found.'), { status: 404 });
    const item = await lockItem(c, reference.itemID);
    const [[claim]] = await c.execute('SELECT claimID, userID, itemID, claimStatus FROM CLAIMS WHERE claimID = ? FOR UPDATE', [claimID]);
    if (!claim || claim.claimStatus !== 'pending' || !eligible(item, claim.userID)) throw conflict('This claim is no longer eligible.');
    const [[user]] = await c.execute("SELECT userID FROM USERS WHERE userID = ? AND userStatus = 'active' AND LOWER(role) IN ('student','staff') FOR UPDATE", [claim.userID]);
    if (!user) throw conflict('The claimant is not eligible.');
    const [[approved]] = await c.execute("SELECT claimID FROM CLAIMS WHERE itemID = ? AND claimStatus = 'approved' LIMIT 1 FOR UPDATE", [claim.itemID]);
    if (approved) throw conflict('Another claim has already been approved.');
    await c.execute("UPDATE CLAIMS SET claimStatus = 'approved', pickupLocation = ?, pickupSchedule = ?, adminNote = ?, approvedByUserID = ?, retrievedAt = NULL WHERE claimID = ? AND claimStatus = 'pending'",
      [details.location, details.schedule, details.note, details.adminID, claimID]);
    await c.execute("UPDATE ITEMS SET itemStatus = 'claimed' WHERE itemID = ?", [claim.itemID]);
    await c.execute('INSERT INTO NOTIFICATIONS (userID, itemID, message) VALUES (?, ?, ?)',
      [claim.userID, claim.itemID, 'Your claim for "' + item.title + '" has been approved. Please go to ' + details.label + ' on ' + details.schedule + ' for verification and pickup.' + (details.note ? ' Note: ' + details.note : '')]);
    if (String(item.userID) !== String(claim.userID)) await c.execute('INSERT INTO NOTIFICATIONS (userID, itemID, message) VALUES (?, ?, ?)',
      [item.userID, claim.itemID, 'Your item "' + item.title + '" has an approved claim and is ready for claimant verification.']);
    await c.commit();
    return { ...claim, ownerID: item.userID };
  } catch (err) { await c.rollback().catch(() => {}); throw err; }
  finally { c.release(); }
}
module.exports = { eligible, createClaim, approveClaim };
