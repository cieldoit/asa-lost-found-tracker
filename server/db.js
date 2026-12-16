const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

// Local MySQL can omit TLS; hosted MySQL must use verified TLS.
const useTLS = process.env.DB_SSL === 'true';
if (process.env.NODE_ENV === 'production' && !['localhost','127.0.0.1','::1'].includes(process.env.DB_HOST) && !useTLS) throw new Error('Hosted production databases require verified DB_SSL=true.');
const caFile = process.env.DB_SSL_CA_PATH;
const ssl = useTLS ? {
  rejectUnauthorized: true,
  ...(caFile ? { ca: fs.readFileSync(path.resolve(__dirname, caFile), 'utf8') } : {})
} : undefined;

const db = mysql.createPool({
  ssl,
  // Keep MySQL TIMESTAMP values and JavaScript Date values on the same UTC basis.
  timezone: 'Z',
  // DATE columns are calendar dates, not instants in time.
  dateStrings: ['DATE'],
  connectTimeout: Number(process.env.DB_CONNECT_TIMEOUT) || 15000,
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  port: Number(process.env.DB_PORT) || 3306,
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_CONNECTION_LIMIT) || 10,
  maxIdle: Number(process.env.DB_MAX_IDLE) || 10,
  idleTimeout: Number(process.env.DB_IDLE_TIMEOUT) || 60000,
  queueLimit: Number(process.env.DB_QUEUE_LIMIT) || 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0
});

// MySQL renders TIMESTAMP columns using the connection's session timezone.
// Set every pooled connection to UTC so its values decode consistently on
// servers regardless of their configured local timezone.
db.on('connection', connection => {
  connection.query("SET time_zone = '+00:00'", err => {
    if (err) console.error('Could not set MySQL session time zone to UTC.');
  });
});

module.exports = db;
