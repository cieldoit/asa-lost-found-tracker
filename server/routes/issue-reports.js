const express = require('express');
const jwt = require('jsonwebtoken');
const sessionCurrent = require('../session-version');

const ISSUE_TYPES = new Set(['bug', 'incorrect-information', 'suggestion', 'other']);
const ISSUE_STATUSES = new Set(['new', 'reviewing', 'resolved', 'dismissed']);
const MAX_SCREENSHOT_CHARS = 5_600_000;

module.exports = function createIssueReportRoutes({ db, authenticateAdmin }) {
  const router = express.Router();

  function optionalAuthenticate(req, res, next) {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
      req.user = null;
      return next();
    }

    jwt.verify(token, process.env.JWT_SECRET, async (err, user) => {
      if (err) return res.status(403).json({ error: 'Your session is invalid. Please log in again.' });
      if (!await sessionCurrent(user, res)) return;
      req.user = user;
      next();
    });
  }

  function cleanPagePath(value) {
    try {
      const url = new URL(String(value || ''), 'http://asa.local');
      return `${url.pathname}${url.hash}`.slice(0, 500);
    } catch {
      return '';
    }
  }

  async function initialize() {
    await db.execute(`CREATE TABLE IF NOT EXISTS ISSUE_REPORTS (
      issueReportID INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      userID INT NULL,
      reporterName VARCHAR(100) NULL,
      reporterEmail VARCHAR(160) NULL,
      reporterRole VARCHAR(30) NULL,
      issueType VARCHAR(40) NOT NULL,
      description TEXT NOT NULL,
      pagePath VARCHAR(500) NOT NULL DEFAULT '',
      screenshotData LONGTEXT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'new',
      adminNote TEXT NULL,
      reviewedByUserID INT NULL,
      createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY idx_issue_reports_status_date (status, createdAt),
      KEY idx_issue_reports_user (userID, createdAt)
    )`);
  }

  const { limitRequests } = require('../security-controls');
  router.post('/', limitRequests('issue', 10, 15), optionalAuthenticate, async (req, res) => {
    const issueType = String(req.body.issueType || '').trim();
    const description = String(req.body.description || '').trim();
    const reporterNameInput = String(req.body.reporterName || '').trim();
    const reporterEmailInput = String(req.body.reporterEmail || '').trim();
    const pagePath = cleanPagePath(req.body.pagePath);
    const screenshotData = req.body.screenshotData || null;

    if (!ISSUE_TYPES.has(issueType)) return res.status(400).json({ error: 'Choose an issue type.' });
    if (!description || description.length > 3000) return res.status(400).json({ error: 'Describe the issue in 1 to 3,000 characters.' });
    if (reporterNameInput.length > 100) return res.status(400).json({ error: 'Name must be 100 characters or fewer.' });
    if (reporterEmailInput.length > 160 || (reporterEmailInput && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reporterEmailInput))) {
      return res.status(400).json({ error: 'Enter a valid email address of 160 characters or fewer.' });
    }
    if (screenshotData && (
      typeof screenshotData !== 'string' || screenshotData.length > MAX_SCREENSHOT_CHARS ||
      !/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(screenshotData)
    )) return res.status(400).json({ error: 'Attach a PNG, JPEG, or WebP screenshot up to 4 MB.' });

    try {
      let reporter = null;
      if (req.user?.userID) {
        const [users] = await db.execute(
          "SELECT userID, userName, email, role FROM USERS WHERE userID = ? AND userStatus = 'active' LIMIT 1",
          [req.user.userID]
        );
        reporter = users[0];
        if (!reporter) return res.status(403).json({ error: 'An active account is required to submit this report.' });
      }

      const [result] = await db.execute(`INSERT INTO ISSUE_REPORTS
        (userID, reporterName, reporterEmail, reporterRole, issueType, description, pagePath, screenshotData)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [
        reporter?.userID || null,
        reporter?.userName || reporterNameInput || null,
        reporter?.email || reporterEmailInput || null,
        reporter?.role || null,
        issueType,
        description,
        pagePath,
        screenshotData
      ]);
      res.status(201).json({ message: 'Your report was sent to the ASA administrators.', issueReportID: result.insertId });
    } catch (err) {
      console.error('ISSUE REPORT SUBMIT ERROR:', err);
      res.status(500).json({ error: 'Could not submit the report right now. Please try again.' });
    }
  });

  router.get('/', authenticateAdmin, async (req, res) => {
    const status = String(req.query.status || '').trim();
    if (status && !ISSUE_STATUSES.has(status)) return res.status(400).json({ error: 'Invalid issue report status.' });
    try {
      const [rows] = await db.execute(`SELECT issueReportID, userID, reporterName, reporterEmail, reporterRole,
        issueType, LEFT(description, 350) AS descriptionPreview, pagePath, status, createdAt, updatedAt
        FROM ISSUE_REPORTS ${status ? 'WHERE status = ?' : ''}
        ORDER BY FIELD(status, 'new', 'reviewing', 'resolved', 'dismissed'), createdAt DESC
        LIMIT 250`, status ? [status] : []);
      res.set('Cache-Control', 'no-store').json(rows);
    } catch (err) {
      console.error('ISSUE REPORT LIST ERROR:', err);
      res.status(500).json({ error: 'Could not load issue reports.' });
    }
  });

  router.get('/:id', authenticateAdmin, async (req, res) => {
    if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ error: 'Invalid issue report.' });
    try {
      const [rows] = await db.execute(`SELECT issueReportID, userID, reporterName, reporterEmail, reporterRole,
        issueType, description, pagePath, screenshotData, status, adminNote, reviewedByUserID, createdAt, updatedAt
        FROM ISSUE_REPORTS WHERE issueReportID = ? LIMIT 1`, [req.params.id]);
      if (!rows.length) return res.status(404).json({ error: 'Issue report not found.' });
      res.set('Cache-Control', 'no-store').json(rows[0]);
    } catch (err) {
      console.error('ISSUE REPORT DETAIL ERROR:', err);
      res.status(500).json({ error: 'Could not load this issue report.' });
    }
  });

  router.patch('/:id', authenticateAdmin, async (req, res) => {
    if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ error: 'Invalid issue report.' });
    const status = String(req.body.status || '').trim();
    const adminNote = String(req.body.adminNote || '').trim();
    if (!ISSUE_STATUSES.has(status)) return res.status(400).json({ error: 'Choose a valid review status.' });
    if (adminNote.length > 2000) return res.status(400).json({ error: 'Admin note must be 2,000 characters or fewer.' });
    try {
      const [result] = await db.execute(`UPDATE ISSUE_REPORTS
        SET status = ?, adminNote = ?, reviewedByUserID = ?, updatedAt = CURRENT_TIMESTAMP
        WHERE issueReportID = ?`, [status, adminNote || null, req.admin.userID, req.params.id]);
      if (!result.affectedRows) return res.status(404).json({ error: 'Issue report not found.' });
      res.json({ message: 'Issue report updated.' });
    } catch (err) {
      console.error('ISSUE REPORT UPDATE ERROR:', err);
      res.status(500).json({ error: 'Could not update this issue report.' });
    }
  });

  return { router, initialize };
};
