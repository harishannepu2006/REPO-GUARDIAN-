# 🛡️ REPO-GUARDIAN — Autonomous Repository Health Analyzer

A **Multi-Agent AI SaaS platform** that connects to GitHub repositories and autonomously analyzes repository health using 7 specialized collaborative AI agents.

![REPO-GUARDIAN](https://img.shields.io/badge/REPO--GUARDIAN-v1.0-purple?style=for-the-badge)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue?style=flat-square)
![Next.js](https://img.shields.io/badge/Next.js-14-black?style=flat-square)
![Supabase](https://img.shields.io/badge/Supabase-Postgres-green?style=flat-square)

---

## 🚀 Features

- **GitHub OAuth** — Sign in with your GitHub account
- **Repository Health Score** — 0-100 composite score
- **Security Scanning** — Gitleaks (secrets) + Trivy (vulnerabilities)
- **Code Quality** — Semgrep + heuristic pattern analysis
- **Bug Detection** — Static analysis for risky patterns
- **Documentation Coverage** — Checks for README, LICENSE, CONTRIBUTING, etc.
- **PR Review Agent** — Automated pull request analysis
- **AI-Powered Insights** — Groq-powered executive summaries & recommendations
- **Webhook Monitoring** — Auto-scan on push/PR events
- **Report Downloads** — JSON & Markdown formats

---

## 🏗️ Architecture

```
repo-guardian/
├── apps/
│   ├── frontend/          # Next.js 14 + TailwindCSS
│   ├── backend-api/       # Express + TypeScript API
│   └── worker/            # Scan worker with 7 AI agents
├── packages/
│   └── shared/            # Shared types & constants
├── infra/
│   ├── supabase/          # SQL migrations
│   └── docker/            # Dockerfiles & compose
└── README.md
```

### AI Agents

| Agent | Purpose | Tools |
|-------|---------|-------|
| 🔒 Security Agent | Secrets & vulnerability detection | Gitleaks, Trivy |
| 🧹 Code Quality Agent | Code smells & patterns | Semgrep, Heuristics |
| 🐛 Bug Detection Agent | Logic bugs & risky patterns | Static analysis |
| 📖 Documentation Agent | Docs coverage analysis | File analysis |
| 🔀 PR Review Agent | Automated PR feedback | Diff analysis |
| 🧠 Repo Intelligence | AI insights & health score | Groq API |
| 👁️ Monitoring Agent | Webhook event processing | GitHub webhooks |

---

## 📋 Prerequisites

- Node.js >= 18
- npm >= 9
- Supabase account
- GitHub OAuth App
- (For worker) Docker or Gitleaks/Trivy/Semgrep installed locally

---

## ⚡ Quick Start

### 1. Clone & Install

```bash
git clone <your-repo-url>
cd repo-guardian
npm install
```

### 2. Supabase Setup

1. Create a new project at [supabase.com](https://supabase.com)
2. Run the migration SQL in `infra/supabase/migrations/001_initial_schema.sql` via the Supabase SQL Editor
3. Enable **GitHub** as an auth provider under Authentication → Providers
4. Set the redirect URL to `http://localhost:3000` (or your deployed frontend URL)

### 3. GitHub OAuth Setup

1. Go to GitHub → Settings → Developer Settings → OAuth Apps
2. Create a new OAuth App:
   - **Homepage URL**: `http://localhost:3000`
   - **Callback URL**: `https://<your-supabase-ref>.supabase.co/auth/v1/callback`
3. Copy the Client ID and Client Secret to Supabase Auth settings

### 4. Environment Variables

The `.env` files are pre-configured. Update them if needed:

- `apps/frontend/.env.local` — Frontend configs
- `apps/backend-api/.env` — Backend API configs
- `apps/worker/.env` — Worker configs

### 5. Build Shared Package

```bash
npm run build:shared
```

### 6. Start Development

```bash
# Terminal 1: Backend API
npm run dev:api

# Terminal 2: Worker
npm run dev:worker

# Terminal 3: Frontend
npm run dev:frontend
```

Visit `http://localhost:3000` 🎉

---

## 🐳 Docker Deployment (Worker)

```bash
cd infra/docker
docker-compose up --build
```

Or build individual images:

```bash
# Build worker with all scanners
docker build -f infra/docker/Dockerfile.worker -t repo-guardian-worker .

# Build API
docker build -f infra/docker/Dockerfile.api -t repo-guardian-api .
```

---

## 🌐 Deployment

### Frontend → Vercel

1. Connect the repo to Vercel
2. Set root directory to `apps/frontend`
3. Add environment variables from `.env.local`
4. Deploy

### Backend API → Render

1. Create a new Web Service on Render
2. Set root directory to `apps/backend-api`
3. Build command: `cd ../.. && npm run build:shared && cd apps/backend-api && npm run build`
4. Start command: `node dist/server.js`
5. Add environment variables from `.env`

### Worker → Docker (any provider)

Deploy the worker Docker image to any container platform (Railway, Fly.io, AWS ECS, etc.)

---

## 🔧 GitHub Webhook Configuration

1. Navigate to your repo on the dashboard
2. Click **"Enable Monitoring"**
3. The app will automatically create a GitHub webhook
4. The webhook will trigger on push and PR events

Manual setup:
1. In GitHub → Settings → Webhooks → Add webhook
2. Payload URL: `https://your-api-url/webhooks/github`
3. Content type: `application/json`
4. Secret: your `WEBHOOK_SECRET`
5. Events: Push, Pull Request

---

## 📊 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Health check |
| POST | `/repos` | Add a repository |
| GET | `/repos` | List user's repos |
| POST | `/repos/:id/webhook` | Enable monitoring |
| POST | `/repos/:id/scans` | Trigger scan |
| GET | `/repos/:id/reports/latest` | Get latest report |
| GET | `/scans/:id/download?format=md\|json` | Download report |
| POST | `/webhooks/github` | GitHub webhook endpoint |

---

## 🛡️ Security

- Row Level Security (RLS) on all tables
- GitHub webhook signature verification (HMAC SHA-256)
- JWT token authentication
- Service role isolation for backend services
- No secrets in client-side code

---

## 📄 License

MIT License — Built for educational and hackathon purposes.
