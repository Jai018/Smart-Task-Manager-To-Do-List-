# ⚡ SmartTask — Intelligent Task Management System

<div align="center">

![SmartTask Banner](https://placehold.co/1200x400/0f0f1a/6366f1?text=⚡+SmartTask+—+Intelligent+Task+Management&font=inter)

[![React](https://img.shields.io/badge/React-18.2.0-61dafb?style=flat-square&logo=react)](https://reactjs.org/)
[![Flask](https://img.shields.io/badge/Flask-3.0.3-000000?style=flat-square&logo=flask)](https://flask.palletsprojects.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47a248?style=flat-square&logo=mongodb)](https://www.mongodb.com/)
[![JWT](https://img.shields.io/badge/JWT-Auth-d63aff?style=flat-square&logo=jsonwebtokens)](https://jwt.io/)
[![Gemini AI](https://img.shields.io/badge/Gemini-AI-4285f4?style=flat-square&logo=google)](https://ai.google.dev/)

**A production-ready full-stack task management system with AI features, Kanban boards, team collaboration, and a stunning dark-mode UI.**

[🚀 Live Demo](#) · [📖 Documentation](#) · [🐛 Report Bug](#)

</div>

---

## ✨ Features

### 🔐 Authentication & Security
- **JWT Authentication** with Access + Refresh Token rotation (15min / 7-day)
- **Google OAuth 2.0** — Sign in with Google
- **Email Verification** — Account activation via email link
- **Forgot/Reset Password** — Secure token-based password reset
- **Bcrypt Password Hashing** (cost factor: 12)
- **Role-Based Access Control (RBAC)** — Admin, Manager, User
- **Account Lockout** — Auto-lock after 5 failed login attempts
- **Login Activity Tracking** — IP, browser, device, timestamp
- **Rate Limiting** — Prevent brute-force attacks
- **Secure Headers** — Flask-Talisman (CSP, HSTS, X-Frame)

### ✅ Task Management
- Full CRUD with **Priority** (High/Medium/Low), **Status** (4-stage workflow), **Category**, **Due Dates**
- **Overdue Detection** and highlighting
- **Full-text Search** across titles and descriptions
- **Advanced Filters** — Status, Priority, Category, Due Date range
- **Sorting** — by creation date, due date, priority
- **Recurring Tasks** — Daily, Weekly, Monthly
- **Task Comments** and **File Attachments** (GridFS)
- **Task Assignment** to team members

### 🗂️ Kanban Board
- **Drag-and-Drop** with `@dnd-kit` (accessible, performant)
- 4 columns: To Do → In Progress → Review → Completed
- **Optimistic UI** updates with error rollback
- Priority color indicators per card

### 👥 Team Collaboration
- Create teams and **invite via email** or share invite codes
- Assign tasks to team members
- **Team Activity Feed**
- Shared task boards

### 📈 Analytics Dashboard
- **Overview Stats**: Total, Completed, In Progress, Overdue, Due Today
- **Productivity Rate** with progress bar
- **30-Day Trends** — Area chart (created vs. completed)
- **Weekly Breakdown** — Status distribution pie chart
- **Monthly Reports** — Line chart with high-priority tracking
- **Category Distribution** — Progress bar breakdown
- **Team Performance** — Per-member completion rates

### 🤖 AI Features (Google Gemini)
- **AI Task Breakdown** — Split any task into 5-8 actionable subtasks
- **Smart Priority Prediction** — AI suggests High/Medium/Low with reasoning
- **AI Chat Assistant** — Natural language queries about your tasks
- **Productivity Insights** — AI-generated personal performance analysis

### 🎨 UI/UX
- **Premium Dark Mode** design (with light mode support)
- **Glassmorphism** effects and smooth animations
- **Responsive** — Mobile, tablet, and desktop
- **Skeleton Loading** for all async states
- **Toast Notifications** with custom styling
- Real-time **Kanban drag overlay**

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────┐
│               React.js SPA (Vite)                       │
│   Redux Toolkit  │  React Router  │  @dnd-kit  │ Recharts│
└──────────────────────────┬──────────────────────────────┘
                           │ HTTPS REST API
┌──────────────────────────▼──────────────────────────────┐
│              Flask API (Python)                          │
│   JWT Auth  │  RBAC  │  Rate Limiting  │  CORS           │
└──────────────────────────┬──────────────────────────────┘
                           │
┌──────────────────────────▼──────────────────────────────┐
│              MongoDB Atlas                               │
│   users  │  tasks  │  teams  │  comments  │  activities  │
│   refresh_tokens  │  GridFS (file storage)               │
└────────────────────────────────────────────────────────┘
```

---

## 🗄️ Database Collections

| Collection | Purpose |
|---|---|
| `users` | User accounts, roles, auth tokens, login activity |
| `tasks` | Tasks with all metadata, attachments, comments refs |
| `teams` | Team info, members, invite codes |
| `comments` | Task comments with author info |
| `activities` | Activity feed events |
| `refresh_tokens` | Hashed refresh tokens with TTL expiry |
| `GridFS` | Binary file storage for attachments |

---

## 🚀 Quick Start

### Prerequisites
- Python 3.11+
- Node.js 18+
- MongoDB Atlas account (free tier works)
- Google Gemini API key (free at [ai.google.dev](https://ai.google.dev))

### Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv venv
venv\Scripts\activate     # Windows
# source venv/bin/activate  # Mac/Linux

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env with your MongoDB URI, JWT secret, Gemini API key, etc.

# Run development server
python run.py
# API running at http://localhost:5000
```

### Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit VITE_API_URL=http://localhost:5000/api

# Run development server
npm run dev
# App running at http://localhost:5173
```

---

## 🔑 Environment Variables

### Backend (`.env`)
```env
SECRET_KEY=your-super-secret-key
MONGO_URI=mongodb+srv://user:pass@cluster.mongodb.net/smart_tasks
JWT_SECRET_KEY=your-jwt-secret
MAIL_USERNAME=your@gmail.com
MAIL_PASSWORD=your-app-password
GOOGLE_CLIENT_ID=your-google-client-id
GEMINI_API_KEY=your-gemini-api-key
FRONTEND_URL=http://localhost:5173
```

### Frontend (`.env`)
```env
VITE_API_URL=http://localhost:5000/api
```

---

## 📡 API Reference

### Auth Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login (returns JWT) |
| POST | `/api/auth/refresh` | Refresh access token |
| POST | `/api/auth/logout` | Revoke tokens |
| GET | `/api/auth/verify-email/:token` | Verify email |
| POST | `/api/auth/forgot-password` | Request password reset |
| POST | `/api/auth/reset-password/:token` | Reset password |
| GET | `/api/auth/google` | Google OAuth URL |

### Task Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/tasks` | List tasks (filters, sort, paginate) |
| POST | `/api/tasks` | Create task |
| PUT | `/api/tasks/:id` | Update task |
| DELETE | `/api/tasks/:id` | Delete task |
| PATCH | `/api/tasks/:id/status` | Update status (Kanban) |
| GET | `/api/tasks/search?q=` | Full-text search |
| POST | `/api/tasks/:id/comments` | Add comment |
| POST | `/api/tasks/:id/attachments` | Upload file |

### AI Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/ai/breakdown` | AI task breakdown |
| POST | `/api/ai/priority` | Smart priority prediction |
| POST | `/api/ai/chat` | AI assistant chat |
| GET | `/api/ai/insights` | Productivity insights |

---

## 🚀 Deployment

### Backend → Render
1. Push code to GitHub
2. Create Web Service on [render.com](https://render.com)
3. Set build command: `pip install -r requirements.txt`
4. Set start command: `gunicorn run:app`
5. Add all environment variables

### Frontend → Vercel
1. Import GitHub repo at [vercel.com](https://vercel.com)
2. Framework: Vite
3. Add env var: `VITE_API_URL=https://your-backend.onrender.com/api`
4. Deploy

### Database → MongoDB Atlas
1. Create free cluster at [cloud.mongodb.com](https://cloud.mongodb.com)
2. Create database user
3. Get connection string and add to backend `.env`

---

## 📁 Project Structure

```
smart-task-manager/
├── backend/
│   ├── app/
│   │   ├── __init__.py       # App factory
│   │   ├── config.py         # Configuration
│   │   ├── extensions.py     # Flask extensions
│   │   ├── routes/           # API blueprints
│   │   ├── middleware/       # JWT, RBAC decorators
│   │   ├── services/         # Email, AI, File services
│   │   └── utils/            # Helpers, security utils
│   ├── requirements.txt
│   ├── run.py
│   └── Procfile
│
└── frontend/
    ├── src/
    │   ├── api/              # Axios API calls
    │   ├── components/       # Reusable components
    │   ├── pages/            # Page components
    │   ├── store/            # Redux slices
    │   ├── hooks/            # Custom hooks
    │   └── App.jsx
    └── package.json
```

---

## 🛡️ Security Features

- ✅ Bcrypt password hashing (cost 12)
- ✅ JWT + Refresh Token rotation
- ✅ Account lockout (5 failed attempts)
- ✅ Rate limiting on all sensitive endpoints
- ✅ Strong password policy enforcement
- ✅ Email verification required
- ✅ Secure HTTP headers (CSP, HSTS, X-Frame-Options)
- ✅ CORS configuration
- ✅ Input validation and sanitization
- ✅ File type whitelisting for uploads
- ✅ MongoDB injection prevention (no raw queries)

---

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch: `git checkout -b feature/amazing-feature`
3. Commit your changes: `git commit -m 'Add amazing feature'`
4. Push to the branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

---

## 📄 License

This project is licensed under the MIT License.

---

<div align="center">
Built with ❤️ by [Your Name] | ⭐ Star this repo if you found it helpful!
</div>
