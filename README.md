# 🛠️ ResolveIQ — Cloud-Based Complaint & Service Request Management System

> A production-grade, Azure-powered complaint management platform with full CI/CD via Azure DevOps.

---

## 📋 Table of Contents

1. [Project Overview](#project-overview)
2. [Architecture](#architecture)
3. [Tech Stack](#tech-stack)
4. [Module Guide](#module-guide)
5. [Database Design](#database-design)
6. [API Documentation](#api-documentation)
7. [Local Setup](#local-setup)
8. [Azure Deployment Guide](#azure-deployment-guide)
9. [Azure DevOps Setup](#azure-devops-setup)
10. [Security Implementation](#security-implementation)
11. [Testing](#testing)

---

## Project Overview

ResolveIQ is a cloud-native complaint and service request management system that enables:

| Role    | Capabilities                                               |
|---------|------------------------------------------------------------|
| User    | Register, submit complaints, upload attachments, track status |
| Agent   | View assigned complaints, update status, add resolution notes |
| Admin   | Full dashboard, assign agents, analytics, manage users      |

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     CLIENT LAYER                             │
│   Azure Static Web Apps  ←  React/HTML Frontend             │
└──────────────────────┬──────────────────────────────────────┘
                       │ HTTPS
┌──────────────────────▼──────────────────────────────────────┐
│                     API LAYER                                │
│   Azure App Service  ←  Node.js / Express REST API          │
│   • JWT Auth  • RBAC  • Rate Limiting  • Helmet             │
└──────────┬────────────────────────┬────────────────────────-┘
           │                        │
┌──────────▼──────────┐  ┌──────────▼──────────┐
│  Azure SQL Database │  │  Azure Blob Storage  │
│  (Users, Complaints │  │  (Attachments)       │
│   Requests, Logs)   │  └─────────────────────-┘
└─────────────────────┘
           │
┌──────────▼──────────────────────────────────────────────────┐
│                  MONITORING & SECURITY                       │
│  Azure Monitor  │  Application Insights  │  Azure Key Vault │
└─────────────────────────────────────────────────────────────┘
           │
┌──────────▼──────────────────────────────────────────────────┐
│                    DEVOPS LAYER                              │
│  Azure Repos (Git)  →  Azure Pipelines (CI/CD)              │
│  Azure Boards (Backlog & Work Items)                        │
│  Azure Artifacts (Package Registry)                         │
└─────────────────────────────────────────────────────────────┘
```

### Branch Strategy

```
main          ←  production (protected, requires PR)
  └── develop ←  integration branch
        ├── feature/complaint-module
        ├── feature/admin-dashboard
        └── fix/auth-token-expiry
```

---

## Tech Stack

| Layer         | Technology                            |
|---------------|---------------------------------------|
| Frontend      | HTML5 / CSS3 / Vanilla JS             |
| Backend       | Node.js 18 + Express.js               |
| Database      | Azure SQL (MSSQL via `mssql` package) |
| Auth          | JWT (jsonwebtoken + bcryptjs)         |
| File Storage  | Azure Blob Storage                    |
| Monitoring    | Azure Application Insights            |
| Secrets       | Azure Key Vault                       |
| CI/CD         | Azure Pipelines                       |
| Containers    | Docker (Alpine-based multi-stage)     |

---

## Module Guide

### User Management
- `POST /api/auth/register` — create account
- `POST /api/auth/login`    — obtain JWT
- `GET  /api/users/:id`     — view profile
- `PUT  /api/users/:id`     — update profile/password

### Complaint Management
- `POST   /api/complaints`      — submit (with optional file)
- `GET    /api/complaints`      — list (filtered by role)
- `GET    /api/complaints/:id`  — detail view
- `PUT    /api/complaints/:id`  — update status / assign agent
- `DELETE /api/complaints/:id`  — admin only

### Service Requests
- `POST  /api/requests`     — create request
- `GET   /api/requests`     — list requests
- `PUT   /api/requests/:id` — update status

### Admin
- `GET   /api/admin/dashboard`         — KPI stats
- `GET   /api/admin/users`             — all users
- `PATCH /api/admin/users/:id/toggle`  — enable/disable user
- `GET   /api/admin/logs`              — activity logs

### Agents
- `GET  /api/agents`   — list agents (admin)
- `POST /api/agents`   — promote user to agent (admin)

---

## Database Design

```sql
Users (user_id PK, name, email UNIQUE, phone, password_hash, role, is_active)
  │
  ├─── Complaints (complaint_id PK, user_id FK, title, description,
  │              category, priority, status, assigned_agent FK→Agents,
  │              attachment_url, resolution_note, created_date)
  │
  ├─── ServiceRequests (request_id PK, user_id FK, request_type,
  │              description, priority, status, assigned_to FK→Agents)
  │
  ├─── Agents (agent_id PK, user_id FK UNIQUE, department, is_available)
  │
  └─── ActivityLogs (log_id PK, user_id FK, action, entity_type,
                     entity_id, details, ip_address, created_at)
```

**Status flow:**
```
Submitted → Assigned → In Progress → Resolved → Closed
```

---

## API Documentation

### Authentication

All protected routes require:
```
Authorization: Bearer <jwt_token>
```

### Error Format

```json
{ "error": "Message here" }
{ "errors": [{ "msg": "...", "param": "email" }] }
```

### Example: Submit Complaint

```
POST /api/complaints
Content-Type: multipart/form-data
Authorization: Bearer <token>

title=Internet drops
category=Technical
priority=High
description=Drops every hour for 5 min
attachment=<file>

→ 201 { "message": "Complaint submitted", "complaint_id": 42 }
```

### Example: Admin Dashboard

```
GET /api/admin/dashboard
Authorization: Bearer <admin_token>

→ 200 {
    "stats": {
      "total_complaints": 120,
      "resolved": 95,
      "pending": 12,
      "in_progress": 8,
      "total_users": 340,
      "total_agents": 6
    },
    "agent_workload": [...],
    "complaint_trend": [...]
  }
```

---

## Local Setup

### Prerequisites
- Node.js 18+
- Azure SQL Database (or local SQL Server / Docker)
- Git

### Steps

```bash
# 1. Clone
git clone https://dev.azure.com/your-org/complaint-system
cd complaint-system

# 2. Backend setup
cd backend
cp .env.example .env
# Edit .env with your DB credentials and JWT secret

npm install
npm run dev    # starts on :5000

# 3. Frontend
# Open frontend/index.html in a browser
# OR serve with: npx serve frontend -p 3000

# 4. Database
# Run database/schema.sql against your Azure SQL or local SQL Server
```

### Docker

```bash
cd backend
docker build -t complaint-sys-api .
docker run -p 5000:5000 --env-file .env complaint-sys-api
```

---

## Azure Deployment Guide

### 1. Resource Provisioning (Azure CLI)

```bash
# Variables
RG="complaint-system-rg"
LOC="eastus"
SQL_SERVER="complaint-sql-server"
SQL_DB="ComplaintDB"
APP_NAME="complaint-sys-api"
STORAGE="complaintsysstorage"
STATIC_APP="complaint-sys-web"

# Resource Group
az group create --name $RG --location $LOC

# Azure SQL
az sql server create --name $SQL_SERVER -g $RG -l $LOC \
  --admin-user sqladmin --admin-password "YourPass123!"
az sql db create --server $SQL_SERVER -g $RG --name $SQL_DB \
  --service-objective S1

# Firewall (Azure services)
az sql server firewall-rule create --server $SQL_SERVER -g $RG \
  --name AllowAzureServices --start-ip-address 0.0.0.0 --end-ip-address 0.0.0.0

# App Service Plan + Web App
az appservice plan create --name complaint-plan -g $RG \
  --sku B1 --is-linux
az webapp create --name $APP_NAME -g $RG \
  --plan complaint-plan --runtime "NODE:18-lts"

# Configure env vars from Key Vault references
az webapp config appsettings set --name $APP_NAME -g $RG --settings \
  NODE_ENV=production \
  PORT=5000 \
  DB_SERVER="${SQL_SERVER}.database.windows.net" \
  DB_NAME=$SQL_DB

# Blob Storage
az storage account create --name $STORAGE -g $RG -l $LOC \
  --sku Standard_LRS --kind StorageV2
az storage container create --name complaint-attachments \
  --account-name $STORAGE --public-access blob

# Static Web App (Frontend)
az staticwebapp create --name $STATIC_APP -g $RG -l $LOC

# Key Vault
az keyvault create --name complaint-kv -g $RG -l $LOC
az keyvault secret set --vault-name complaint-kv \
  --name "JWT-SECRET" --value "your-secret-here"
az keyvault secret set --vault-name complaint-kv \
  --name "DB-PASSWORD" --value "YourPass123!"
```

### 2. App Service Identity (Managed Identity for Key Vault)

```bash
az webapp identity assign --name $APP_NAME -g $RG
PRINCIPAL_ID=$(az webapp identity show --name $APP_NAME -g $RG --query principalId -o tsv)
az keyvault set-policy --name complaint-kv \
  --object-id $PRINCIPAL_ID --secret-permissions get list
```

### 3. Deploy Database Schema

```bash
sqlcmd -S ${SQL_SERVER}.database.windows.net -d $SQL_DB \
       -U sqladmin -P "YourPass123!" -i database/schema.sql
```

### 4. Application Insights

```bash
az monitor app-insights component create \
  --app complaint-insights -g $RG -l $LOC \
  --application-type web
```

---

## Azure DevOps Setup

### 1. Create Organisation & Project
- Visit https://dev.azure.com and create organisation
- Create project: `ComplaintSystem`

### 2. Azure Repos
```bash
git remote add origin https://your-org@dev.azure.com/your-org/ComplaintSystem/_git/ComplaintSystem
git push -u origin --all
```

### 3. Azure Boards
Create work items for each module:
- Epic: User Management
- Epic: Complaint Module
- Epic: Admin Dashboard
- Epic: CI/CD Pipeline

### 4. Azure Pipelines
- New Pipeline → Azure Repos Git → select repo
- Choose "Existing Azure Pipelines YAML"
- Path: `devops/azure-pipelines.yml`
- Add variables:
  - `AZURE_STATIC_WEB_APPS_API_TOKEN` (secret)
  - `DB_PASSWORD` (secret)
  - `JWT_SECRET` (secret)

### 5. Environments & Approvals
- Create environments: `Staging`, `Production`
- Add approval gates on Production environment

---

## Security Implementation

| Feature                | Implementation                                |
|------------------------|-----------------------------------------------|
| Password Hashing       | bcryptjs (cost factor 10)                     |
| Authentication         | JWT (HS256, 24h expiry)                       |
| Authorisation          | Role-Based (user / agent / admin)             |
| Input Validation       | express-validator on all endpoints            |
| Rate Limiting          | 100 req / 15 min per IP                       |
| HTTP Headers           | Helmet.js (HSTS, CSP, XSS protection)         |
| Transport Security     | HTTPS enforced via Azure App Service          |
| Secrets Management     | Azure Key Vault (no secrets in code)          |
| File Upload Safety     | Type whitelist, 5MB size limit                |
| Audit Trail            | ActivityLogs table for every mutation         |

---

## Testing

```bash
cd backend
npm test               # run all tests
npm test -- --coverage # with coverage report
```

### Test Structure
```
__tests__/
  auth.test.js        # registration, login, JWT
  complaints.test.js  # CRUD operations
  middleware.test.js  # auth, validation middleware
```

### Postman Collection
Import `docs/ResolveIQ.postman_collection.json` for full API testing.

Set environment variables:
- `BASE_URL`: `http://localhost:5000`
- `TOKEN`: obtained from login response

---

## Project Structure

```
complaint-system/
├── frontend/
│   └── index.html          # Single-page app (all UI)
├── backend/
│   ├── server.js            # Entry point
│   ├── Dockerfile
│   ├── .env.example
│   ├── jest.config.js
│   ├── config/
│   │   ├── db.js            # Azure SQL connection
│   │   └── blobStorage.js   # Azure Blob upload
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── complaintController.js
│   │   ├── serviceRequestController.js
│   │   └── adminController.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── users.js
│   │   ├── complaints.js
│   │   ├── serviceRequests.js
│   │   ├── admin.js
│   │   └── agents.js
│   ├── middlewares/
│   │   ├── auth.js          # JWT + RBAC
│   │   ├── validate.js
│   │   └── errorHandler.js
│   ├── models/
│   │   └── activityLog.js
│   └── __tests__/
│       └── auth.test.js
├── database/
│   └── schema.sql
├── devops/
│   └── azure-pipelines.yml
└── README.md
```

---

*Built with ❤️ using Azure Cloud & Azure DevOps*
