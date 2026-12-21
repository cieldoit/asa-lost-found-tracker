# ASA Lost and Found Tracker

A full-stack web application for tracking lost and found items at Caraga State University.

## Tech Stack
- **Backend**: Node.js + Express
- **Database**: MySQL (mysql2)
- **Auth**: JWT + bcrypt + OTP email verification
- **Email**: Brevo (Sendinblue) HTTP API
- **Frontend**: Vanilla HTML/CSS/JS

---

## Local Setup

### Prerequisites
- Node.js 18+
- MySQL 8.0+

### 1. Clone & Install
```bash
cd server
npm install
```

### 2. Set up MySQL database
```sql
CREATE DATABASE asa_db;
```
Import the schema (ask your DB admin for the SQL dump).

### 3. Configure Environment
Copy `.env.example` to `.env` and fill in your values:
```bash
cp server/.env.example server/.env
```

Edit `server/.env`:
```
DB_HOST=localhost
DB_USER=root
DB_PASS=your_password
DB_NAME=asa_db
PORT=5000
JWT_SECRET=your_long_random_secret
BREVO_API_KEY=your_brevo_api_key
BREVO_SENDER_EMAIL=your_verified_sender@example.com
FRONTEND_URL=http://localhost:5000
```

### 4. Start the server
```bash
cd server
npm start        # production
npm run dev      # development (nodemon)
```

Open `http://localhost:5000` in your browser.

---

## Deployment on Render.com

1. Push your code to GitHub (make sure `.env` is in `.gitignore`)
2. Create a new **Web Service** on [Render.com](https://render.com)
   - Root Directory: `server`
   - Build Command: `npm install`
   - Start Command: `node server.js`
3. Add environment variables in the Render dashboard:
   - `DB_HOST`, `DB_USER`, `DB_PASS`, `DB_NAME`
   - `JWT_SECRET` (generate a strong random string)
   - `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`
   - `FRONTEND_URL` = your Render app URL (e.g., `https://asa-lost-found.onrender.com`)
   - Set `DB_SSL=true` for hosted MySQL. Set `DB_SSL_CA_PATH` if your provider requires a CA file.
   - Configure Cloudinary for images and use a verified Brevo sender.
   - Provision administrators explicitly. See [security operations](server/SECURITY-OPERATIONS.md).
4. For the current Aiven MySQL setup, configure `DB_NAME=defaultdb`, `DB_PORT=10296`, `DB_SSL=true`, and `DB_SSL_CA_PATH=certs/aiven-ca.pem`. Keep the Aiven password in Render's secret environment variable `DB_PASS`; never commit it.

---

## Deployment on Railway.app

1. Connect your GitHub repo to [Railway.app](https://railway.app)
2. Add a **MySQL** service in the same project
3. Set environment variables under your web service settings
4. Railway auto-detects Node.js; set start command to `node server.js`

---

## Project Structure
```
ASA_FINAL/
├── client/            # Frontend (HTML/CSS/JS)
│   ├── login/         # Auth pages
│   ├── user/          # Dashboard pages (student, staff, visitor, admin)
│   ├── ASA_logo/      # Logo assets
│   ├── Picture/       # Image assets
│   └── js/            # Shared JavaScript
└── server/            # Backend
    ├── routes/        # Route handlers
    ├── server.js      # Main Express app
    ├── db.js          # MySQL pool
    └── mailer.js      # Brevo email API client
```

## Aiven and Cloudinary setup

See [storage setup and validation](server/STORAGE.md) for hosted MySQL, photo uploads, protected claim documents, and the local fallback.

## Password recovery

Use **Forgot Password?** on the login page. See [configuration and tests](server/PASSWORD-RECOVERY.md). Brevo credentials are required for email delivery.
