# GlowTrack – AI-Powered Skin Care Management System

GlowTrack is a full-stack skincare management platform designed to help users build personalized skincare routines, monitor skin health progress, manage product inventories, and connect patients with dermatologists and administrators seamlessly.

The platform provides dedicated, tailored experiences for three key user roles: **Patient**, **Doctor**, and **Admin**.

---

## Overview

GlowTrack empowers individuals and medical professionals with data-driven insights into skin health. Through interactive routine logging, photo progress tracking, product expiration tracking, appointment scheduling, and automated analytics, GlowTrack bridges the gap between daily self-care and professional dermatological treatment.

---

## Main Features

### 👤 Patient
* **Registration & Authentication**: Secure JWT-based registration, login, and Google OAuth integration.
* **Skin Profile**: Personalized skin type, concerns, goals, and metric tracking.
* **Daily Skincare Routine**: Time-aware morning and night routine checklist with consistency scoring.
* **Morning / Night Routine Tracking**: Automatic daylight/night visual theme adaptation based on local time.
* **Skin Journal**: Log daily skin metrics (acne severity, redness, hydration, sleep, stress level).
* **Progress Photos**: Visual comparison slider with drag handle to compare before/after images over time.
* **Product Tracking (Virtual Shelf)**: Track skincare products, purchase dates, PAO (Period After Opening), and expiration alerts.
* **Appointment Booking**: Schedule appointments with registered doctors and view appointment statuses.
* **Prescription Viewing**: View prescriptions and treatment plans issued by dermatologists.
* **Skincare Analytics**: Interactive trend graphs (Chart.js) mapping skin score improvements against routine adherence.
* **Notifications**: System alerts for product expiry, upcoming appointments, and daily routine reminders.
* **Profile & Settings**: Manage account information, theme overrides, and security preferences.

### 🩺 Doctor
* **Doctor Dashboard**: High-level overview of assigned patients, pending appointments, and daily schedules.
* **Patient Management**: Search, filter, and view detailed medical and skin history of registered patients.
* **Appointment Management**: Accept, reschedule, or complete appointment requests.
* **Patient History**: Access historical skin logs, progress photos, and prior prescriptions.
* **Skin Progress Monitoring**: Track patient improvement metrics over time with interactive analytics.
* **Diagnosis & Clinical Notes**: Record observations, diagnose conditions, and document treatment plans.
* **Prescription Management**: Issue digital prescriptions with dosage, frequency, and product recommendations.

### 🛡️ Admin
* **User Management**: Oversee all registered patients, monitor activity, and manage account statuses.
* **Doctor Management**: Verify, onboard, and manage dermatologist credentials and profiles.
* **Product Management**: Manage global skincare product catalog and category metadata.
* **Appointment Monitoring**: System-wide visibility into appointment traffic and resolution metrics.
* **System Analytics**: Platform usage statistics, active user metrics, and growth reports.
* **System Management**: Manage platform settings, broadcast announcements, and system health checks.

---

## Technology Stack

### Frontend
* **React.js** (Vite)
* **JavaScript (ES6+)**
* **Tailwind CSS**
* **React Router** (v6)
* **Axios**
* **Chart.js** & **React-Chartjs-2**
* **Framer Motion**
* **Lucide React** Icons

### Backend
* **Node.js**
* **Express.js**

### Database
* **MongoDB** (Mongoose ODM)

### Authentication
* **JWT (JSON Web Tokens)**
* **bcryptjs** (Password hashing)
* **Google Auth Library** (`@react-oauth/google`)

### Storage
* **Cloudinary API** (Cloud image storage for progress photos & avatars)
* **Express Static Uploads** (Local fallback storage)

---

## Project Architecture

```
┌────────────────────────────────────────────────────────┐
│                   React Frontend (Vite)                │
│       Components • Pages • Context • Tailwind CSS      │
└───────────────────────────┬────────────────────────────┘
                            │ REST API (HTTPS / JSON)
                            ▼
┌────────────────────────────────────────────────────────┐
│                   Node.js / Express API                │
│    Routes • Controllers • Middleware • JWT Auth        │
└───────────────┬────────────────────────┬───────────────┘
                │                        │
                ▼                        ▼
┌────────────────────────┐      ┌────────────────────────┐
│     MongoDB Database   │      │ Cloudinary / Local FS  │
│ Models (User, Routine, │      │    (Progress Photos    │
│ Product, Appointment)  │      │   & Product Assets)    │
└────────────────────────┘      └────────────────────────┘
```

---

## Installation

### 1. Clone the Repository
```bash
git clone https://github.com/joshimanthan123/GlowTrack.git
cd GlowTrack
```

### 2. Install Dependencies

You can install all dependencies for both frontend and backend in one command from the project root:

```bash
npm run install:all
```

Or install them individually:

```bash
# Install Server Dependencies
cd server
npm install

# Install Client Dependencies
cd ../client
npm install
```

---

## Environment Variables

Use `server/.env` and `client/.env` for local settings. Both are ignored by Git. For a fresh checkout, copy each directory's `.env.example` to `.env` and generate a private server secret once.

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Put that value in `JWT_SECRET` in `server/.env`. Changing the secret signs out existing sessions. Start MongoDB at `mongodb://127.0.0.1:27017/glowtrack` or set `MONGODB_URI` to the database containing your accounts. The client proxies API calls to `VITE_API_TARGET`, which defaults to `http://127.0.0.1:5000`. Restart both services after changing the files.

Email and password sign-in works without external services. Keep private credentials on the server.

### Google registration and One Tap

1. Open [Google Auth Platform](https://console.cloud.google.com/auth/clients), select the GlowTrack project and configure branding and audience if prompted.
2. Create an OAuth client of type **Web application**. Add `http://localhost` and `http://localhost:5173` to **Authorized JavaScript origins**. Add the HTTPS origin of your deployed site when available. This app receives the sign-in result in a JavaScript callback.
3. Save the public client ID ending in `.apps.googleusercontent.com` as `GOOGLE_CLIENT_ID` in `server/.env`. Restart the API and refresh the page. The browser gets the public ID from `/api/auth/google-config`. No client secret or Gmail App Password is needed for sign-in.
4. Open [patient sign-in](http://localhost:5173/login) and choose **Continue with Google**. After consent, a first visit creates a patient profile and opens the dashboard. Returning users keep their profile. Staff use their own portals with existing approved accounts.

Google controls consent and account selection. [Automatic sign-in](https://developers.google.com/identity/gsi/web/guides/automatic-sign-in-sign-out) depends on browser support, an eligible Google session and prior consent. Use HTTPS for [One Tap](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid). The button remains available when a prompt is suppressed. Signing out stops automatic sign-in for the current tab until the next explicit sign-in.

Run `node --test server/tests/googleAuth.e2e.test.js` with local MongoDB to test signup, returning login, account linking and role checks using a temporary database and test signing keys.

### Gmail SMTP and password reset

Use [Google App Passwords](https://myaccount.google.com/apppasswords) with 2-Step Verification enabled. Enter the sender's Gmail address in `EMAIL_USER` and `EMAIL_FROM`, and the 16-character App Password in `EMAIL_PASS` in `server/.env`. The SMTP defaults are `smtp.gmail.com` and port `465` with TLS. Keep the password out of client files, Git and chat. Restart the API after changing the environment.

From the project root, run `node server/scripts/testEmail.js` to verify authentication and send a test to the configured sender. Check the inbox and spam folder for **GlowTrack Notification Check**. The admin clinic settings show SMTP status and delivery logs. SMTP acceptance alone cannot confirm inbox placement.

Patient and pharmacy sign-in pages offer **Forgot Password**. Enter the registered address, then enter the six-digit code and a new password on the same page. Codes expire in 10 minutes, allow five attempts and can be requested once per minute. A new code replaces the previous one. Resetting the password signs out prior sessions. Reset codes are excluded from stored email bodies and manual retries. Account recovery emails work independently of optional notification preferences.

For a local test without Gmail, run `node --test server/tests/emailOtp.e2e.test.js` with MongoDB running on the default local port. The test uses a temporary database and a local SMTP receiver.

### Patient access

Use [patient sign-in](http://localhost:5173/login) or [patient registration](http://localhost:5173/register). Each staff role has a separate sign-in page.

The previous simulated Google registration could create a local account with a randomly generated password. For your own local development database, run the following from the project root to set a password for one such patient. Enter the patient's email and the new password twice. Input is hidden.

```bash
node server/scripts/recoverPatient.js
```

The command only updates active local patients marked by the simulator. It removes that marker and preserves patient data. It cannot reset a regular account or a staff account.

---

## Running the Project

### Concurrent Development Mode (Recommended)
From the project root directory, run:

```bash
npm run dev
```

This single command installs any missing packages and launches both servers concurrently:
* **Frontend**: `http://localhost:5173`
* **Backend API**: `http://localhost:5000`

### Running Independently

**Backend API**:
```bash
cd server
npm start      # Production start
# or
npm run dev    # Development start with nodemon
```

**Frontend Application**:
```bash
cd client
npm run dev
```

---

## Project Structure

```
GlowTrack/
├── client/                      # Frontend Application (React + Vite)
│   ├── public/                  # Static web assets
│   ├── src/
│   │   ├── components/          # Reusable UI components (Navbar, Modals, Sliders, Cards)
│   │   ├── context/             # React Context state management (AuthContext, ThemeContext)
│   │   ├── pages/               # Page views (Dashboard, Journal, Products, Doctor, Admin)
│   │   ├── services/            # Axios API client services
│   │   ├── App.jsx              # Main React route configuration
│   │   ├── main.jsx             # React DOM root entry point
│   │   └── index.css            # Tailwind CSS directives & global styling
│   ├── .env.example             # Client environment template
│   ├── package.json             # Frontend dependencies & build scripts
│   ├── tailwind.config.js       # Tailwind CSS design system configuration
│   └── vite.config.js           # Vite build configuration & server proxies
│
├── server/                      # Backend REST API Server (Node.js + Express)
│   ├── config/                  # Database connection & third-party integrations (MongoDB, Cloudinary)
│   ├── controllers/             # Request controllers (Auth, Routine, Product, Appointment, Admin)
│   ├── middleware/              # Auth verification, role checks, upload handlers
│   ├── models/                  # Mongoose data schemas (User, RoutineLog, Product, Appointment, etc.)
│   ├── routes/                  # Express route declarations
│   ├── uploads/                 # Local media upload fallback storage
│   ├── app.js                   # Express application setup & middleware assembly
│   ├── server.js                # Server entry point & DB connection listener
│   ├── .env.example             # Server environment template
│   └── package.json             # Backend dependencies & scripts
│
├── Product/                     # Skincare product media catalog assets (Facewash, Sunscreen, etc.)
├── scratch/                     # Diagnostic & development scripts
├── .gitignore                   # Git exclusion rules
├── package.json                 # Root script runner for concurrent client/server management
└── README.md                    # Project documentation
```

---

## Future Scope

* 🤖 **AI-Assisted Skincare Insights**: Computer-vision skin condition analysis to automatically identify acne, redness, and hydration levels from photos.
* 💬 **Real-Time Doctor-Patient Chat**: Instant messaging via WebSockets for direct communication between patients and dermatologists.
* 📹 **Video Consultations**: Integrated WebRTC video calling for remote telehealth consultations.
* 📊 **Advanced Clinical Analytics**: Machine learning models predicting skincare routine effectiveness based on aggregated user outcomes.
* 📱 **Mobile Application & PWA**: Native cross-platform mobile apps (React Native) and Progressive Web App support for offline routine logging.
* 🔔 **Smart Push Notifications**: Personalized mobile/browser push notifications for UV alerts, water intake, and prescription refills.

---

## Media & Product Assets

Product sample assets and high-resolution images are located in the [`Product/`](./Product) directory for catalog testing and visual representation.

---

## Disclaimer

⚠️ **Medical Disclaimer**: GlowTrack is a software platform designed solely for personal skincare management, routine tracking, and administrative assistance. GlowTrack does not provide automated medical diagnoses or treatment recommendations. Always consult a qualified healthcare professional or certified dermatologist for medical advice, diagnosis, or treatment of skin conditions.
