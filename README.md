<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

# 🚀 Hackathon Backend API

A production-ready **NestJS 11** REST API backend for managing hackathons and participants. Built with a strong focus on security, clean architecture, and developer experience.

---

## 📋 Table of Contents

- [Overview](#overview)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Architecture](#architecture)
- [Database Schema](#database-schema)
- [API Architecture Flow](#api-architecture-flow)
  - [Complete Route Map](#complete-route-map)
  - [Global Request Flow](#global-request-flow)
  - [Authentication Flow](#authentication-flow)
  - [Hackathon Flow (Admin)](#hackathon-flow-admin-operations)
  - [Hackathon Flow (Participant)](#hackathon-flow-participant-operations)
  - [User Flow](#user-flow)
  - [Error Response Shapes](#error-response-shapes)
- [API Reference](#api-reference)
- [Authentication](#authentication)
- [Security](#security)
- [Environment Variables](#environment-variables)
- [Getting Started](#getting-started)
  - [1. Prerequisites](#1-prerequisites)
  - [2. Clone & Install Packages](#2-clone--install-packages)
  - [3. Configure Environment](#3-configure-environment)
  - [4. Database Setup](#4-database-setup)
  - [5. Start the Application](#5-start-the-application)
  - [6. Verify & Explore](#6-verify--explore)
  - [Troubleshooting](#troubleshooting)
- [Scripts](#scripts)
- [Common Patterns](#common-patterns)
- [Testing](#testing)

---

## Overview

This backend powers a hackathon management platform where:

- **Admins** can create, update, and delete hackathons.
- **Participants** can browse and join active hackathons.
- All requests are protected by Arcjet (rate limiting, bot detection, and shield).
- Authentication is handled by **Better Auth** with email/password support and role-based access control.

---

## Tech Stack

| Category         | Technology                                                                   |
| ---------------- | ---------------------------------------------------------------------------- |
| Framework        | [NestJS 11](https://nestjs.com/) (Express adapter)                           |
| Language         | TypeScript 5                                                                 |
| Database         | PostgreSQL                                                                   |
| ORM              | [Prisma 7](https://www.prisma.io/) (with `@prisma/adapter-pg`)               |
| Authentication   | [Better Auth](https://www.better-auth.com/) via `@thallesp/nestjs-better-auth` |
| Security         | [Arcjet](https://arcjet.com/) — rate limiting, bot detection, shield         |
| Validation       | `class-validator` + `class-transformer`                                      |
| Testing          | Jest + Supertest                                                             |
| Linting          | ESLint 9 + Prettier                                                          |

---

## Project Structure

```
src/
├── main.ts                           # Application entry point
├── app.module.ts                     # Root module — wires everything together
├── app.controller.ts                 # Root health-check controller
├── app.service.ts                    # Root service
│
├── common/                           # Shared cross-cutting concerns
│   ├── decorators/
│   │   └── response-message.decorator.ts   # @ResponseMessage() decorator
│   ├── guards/
│   │   └── arcjet.guard.ts                 # Global Arcjet security guard
│   ├── interceptors/
│   │   └── response.interceptor.ts         # Global response envelope interceptor
│   └── pipes/
│       └── validation-exception-factory.ts # Custom validation error formatter
│
├── lib/                              # Infrastructure integrations (all @Global())
│   ├── arcjet/
│   │   ├── arcjet.module.ts          # Arcjet module (global)
│   │   └── arcjet.service.ts         # Arcjet client with shield, bot detection, rate limit
│   ├── auth/
│   │   └── auth.ts                   # Better Auth singleton (email/password, role field)
│   └── database/
│       ├── prisma.module.ts          # Prisma module (global)
│       └── prisma.service.ts         # PrismaService with lifecycle hooks
│
├── module/                           # Feature modules
│   ├── hackathon/
│   │   ├── dto/
│   │   │   ├── create-hackathon.dto.ts
│   │   │   └── update-hackathon.dto.ts
│   │   ├── hackathon.controller.ts
│   │   ├── hackathon.service.ts
│   │   ├── hackathon.module.ts
│   │   ├── hackathon.controller.spec.ts
│   │   └── hackathon.service.spec.ts
│   └── user/
│       ├── user.controller.ts
│       ├── user.service.ts
│       └── user.module.ts
│
└── generated/
    └── prisma/                       # Auto-generated Prisma client (do not edit)

prisma/
├── schema.prisma                     # Prisma schema (source of truth for DB)
└── migrations/                       # Auto-generated SQL migration history
```

---

## Architecture

### Module Graph

```
AppModule
├── ArcjetModule      (global) — provides ArcjetService
├── PrismaModule      (global) — provides PrismaService
├── AuthModule        (Better Auth integration)
├── UserModule        → uses PrismaService
└── HackathonModule   → uses PrismaService
```

### Request Lifecycle

Every incoming HTTP request flows through:

```
Request
  │
  ▼
ArcjetGuard (global)        ← blocks bots, rate-limits, shields attacks
  │
  ▼
BetterAuth Route Guard      ← verifies session token & enforces @Roles()
  │
  ▼
ValidationPipe (global)     ← validates & transforms DTOs via class-validator
  │
  ▼
Controller → Service → Prisma → PostgreSQL
  │
  ▼
ResponseInterceptor (global) ← wraps all responses in { statusCode, message, data }
  │
  ▼
Response
```

### Response Envelope

All successful API responses are wrapped in a consistent envelope:

```json
{
  "statusCode": 200,
  "message": "Hackathon created successfully",
  "data": { ... }
}
```

The `message` is controlled via the `@ResponseMessage('...')` decorator on controller methods. If omitted, it defaults to `"Success"`.

---

## Database Schema

The database uses **PostgreSQL** managed via Prisma. The generated client is output to `src/generated/prisma/`.

### Models

#### `User`

| Field           | Type       | Notes                                |
| --------------- | ---------- | ------------------------------------ |
| `id`            | `String`   | Primary key (set by Better Auth)     |
| `name`          | `String`   |                                      |
| `email`         | `String`   | Unique                               |
| `emailVerified` | `Boolean`  | Default: `false`                     |
| `image`         | `String?`  | Optional avatar URL                  |
| `role`          | `Role`     | `PARTICIPANT` (default) or `ADMIN`   |
| `createdAt`     | `DateTime` |                                      |
| `updatedAt`     | `DateTime` |                                      |

#### `Session`

Managed by Better Auth. Stores active user sessions with expiry, IP address, and user-agent.

#### `Account`

Managed by Better Auth. Stores OAuth provider tokens and linked provider accounts.

#### `Verification`

Managed by Better Auth. Stores pending verification tokens (e.g., email verification).

#### `Hackathon`

| Field         | Type       | Notes                            |
| ------------- | ---------- | -------------------------------- |
| `id`          | `String`   | CUID, primary key                |
| `name`        | `String`   |                                  |
| `description` | `String?`  | Optional                         |
| `startDate`   | `DateTime` |                                  |
| `endDate`     | `DateTime` |                                  |
| `isActive`    | `Boolean`  | Default: `true`                  |
| `authorId`    | `String`   | FK → `User.id` (cascade delete)  |
| `createdAt`   | `DateTime` |                                  |
| `updatedAt`   | `DateTime` |                                  |

#### `HackathonParticipant`

| Field         | Type       | Notes                                          |
| ------------- | ---------- | ---------------------------------------------- |
| `id`          | `String`   | CUID, primary key                              |
| `hackathonId` | `String`   | FK → `Hackathon.id` (cascade delete)           |
| `userId`      | `String`   | FK → `User.id` (cascade delete)                |
| `joinedAt`    | `DateTime` | Default: now                                   |
|               |            | **Unique constraint**: `(hackathonId, userId)` |

### Entity Relationship Diagram

```
User ──────< Session               (1 user → many sessions)
User ──────< Account               (1 user → many OAuth accounts)
User ──────< Hackathon             (1 admin → many hackathons created)
User ──────< HackathonParticipant  (1 user → many participations)
Hackathon ─< HackathonParticipant  (1 hackathon → many participants)
```

---

## API Architecture Flow

### Complete Route Map

Every API endpoint at a glance:

| Method | Endpoint | Auth | Role | Controller | Service Method |
|---|---|---|---|---|---|
| `GET` | `/` | ❌ | Public | `AppController` | `getHello()` |
| `POST` | `/api/auth/sign-up/email` | ❌ | Public | Better Auth | — |
| `POST` | `/api/auth/sign-in/email` | ❌ | Public | Better Auth | — |
| `POST` | `/api/auth/sign-out` | ✅ | Any | Better Auth | — |
| `GET` | `/api/auth/session` | ✅ | Any | Better Auth | — |
| `GET` | `/user/all` | ✅ | `ADMIN` | `UserController` | `findAll()` |
| `GET` | `/user/:id` | ✅ | Any | `UserController` | `findOne(id)` |
| `POST` | `/hackathon` | ✅ | `ADMIN` | `HackathonController` | `create(dto, userId)` |
| `GET` | `/hackathon` | ❌ | Public | `HackathonController` | `findAll()` |
| `GET` | `/hackathon/:id` | ❌ | Public | `HackathonController` | `findOne(id)` |
| `PATCH` | `/hackathon/:id` | ✅ | `ADMIN` | `HackathonController` | `update(id, dto)` |
| `DELETE` | `/hackathon/:id` | ✅ | `ADMIN` | `HackathonController` | `remove(id)` |
| `POST` | `/hackathon/:id/join` | ✅ | `PARTICIPANT` | `HackathonController` | `join(id, userId)` |

---

### Global Request Flow

Every request (regardless of route) passes through this global pipeline:

```mermaid
flowchart TD
    A([HTTP Request]) --> B

    subgraph GLOBAL["Global Pipeline (Applied to ALL Routes)"]
        B["🛡️ ArcjetGuard\n(Global APP_GUARD)\n\nShield · Bot Detection · Rate Limit\n10 req / 60 sec sliding window"]
        B -->|DENIED - Rate Limited| E1["❌ 429 Too Many Requests"]
        B -->|DENIED - Bot / Shield| E2["❌ 403 Forbidden"]
        B -->|ALLOWED| C

        C["🔐 BetterAuth Guard\n(@Roles check)\n\nVerifies session token\nEnforces role restrictions"]
        C -->|No session / wrong role| E3["❌ 401 Unauthorized\nor 403 Forbidden"]
        C -->|Valid session & role| D

        D["✅ ValidationPipe\n(class-validator + class-transformer)\n\nTransforms & validates request body"]
        D -->|Invalid DTO| E4["❌ 400 Bad Request\n[{ property, message }]"]
        D -->|Valid| F
    end

    F["🎯 Controller Method"]
    F --> G["⚙️ Service Layer"]
    G --> H[("🗄️ PostgreSQL\nvia Prisma")]
    H --> G
    G --> F

    F --> I

    subgraph RESP["Response Pipeline"]
        I["📦 ResponseInterceptor\n\nWraps data in envelope:\n{ statusCode, message, data }"]
    end

    I --> J([✅ HTTP Response])
```

---

### Authentication Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant AJ as ArcjetGuard
    participant BA as Better Auth
    participant DB as PostgreSQL

    Note over C,DB: Sign Up
    C->>AJ: POST /api/auth/sign-up/email
    AJ-->>AJ: Shield + Bot + Rate check
    AJ->>BA: Pass request
    BA->>DB: INSERT user + account (hashed password)
    DB-->>BA: User record
    BA-->>C: 200 { user, session token (cookie) }

    Note over C,DB: Sign In
    C->>AJ: POST /api/auth/sign-in/email
    AJ->>BA: Pass request
    BA->>DB: Lookup user, verify password
    DB-->>BA: User + credentials
    BA->>DB: INSERT session
    BA-->>C: 200 { user, session token (cookie) }

    Note over C,DB: Authenticated Request
    C->>AJ: GET /user/all  (session cookie)
    AJ->>BA: Pass request
    BA->>DB: SELECT session WHERE token = ?
    DB-->>BA: Session + User (role=ADMIN)
    BA-->>C: 403 if role != ADMIN
    BA->>BA: Role OK → continue
    BA-->>C: 200 { statusCode, message, data }

    Note over C,DB: Sign Out
    C->>BA: POST /api/auth/sign-out
    BA->>DB: DELETE session
    BA-->>C: 200 OK
```

---

### Hackathon Flow (Admin Operations)

```mermaid
flowchart LR
    subgraph ADMIN["Admin (role = ADMIN)"]
        A1["POST /hackathon\nCreate hackathon"]
        A2["PATCH /hackathon/:id\nUpdate hackathon"]
        A3["DELETE /hackathon/:id\nDelete hackathon"]
    end

    subgraph SERVICE["HackathonService"]
        S1["create(dto, authorId)\n→ prisma.hackathon.create()"]
        S2["update(id, dto)\n→ findOne() → prisma.hackathon.update()"]
        S3["remove(id)\n→ findOne() → prisma.hackathon.delete()"]
    end

    subgraph DB["PostgreSQL"]
        T1[("hackathon table")]
    end

    A1 -->|"✅ Roles(ADMIN)"| S1
    A2 -->|"✅ Roles(ADMIN)"| S2
    A3 -->|"✅ Roles(ADMIN)"| S3

    S1 --> T1
    S2 -->|"404 if not found"| T1
    S3 -->|"404 if not found"| T1

    T1 --> R["📦 ResponseInterceptor\n{ statusCode, message, data }"]
```

---

### Hackathon Flow (Participant Operations)

```mermaid
flowchart TD
    P1["POST /hackathon/:id/join\nParticipant joins a hackathon"]
    P2["GET /hackathon\nList all hackathons (public)"]
    P3["GET /hackathon/:id\nGet one hackathon (public)"]

    G1{"ArcjetGuard"}
    G2{"BetterAuth\nRoles(PARTICIPANT)"}

    P1 --> G1
    G1 -->|ALLOWED| G2
    G2 -->|Not PARTICIPANT| E1["❌ 403 Forbidden"]
    G2 -->|OK| J["HackathonService.join()"]

    J --> C1{"hackathon.isActive?"}
    C1 -->|No| E2["❌ 400 Hackathon is not active"]
    C1 -->|Yes| C2{"endDate < now?"}
    C2 -->|Yes| E3["❌ 400 Hackathon has already ended"]
    C2 -->|No| C3["prisma.hackathonParticipant.create()"]
    C3 -->|Unique constraint P2002| E4["❌ 400 Already joined this hackathon"]
    C3 -->|Success| OK1["✅ 201 Joined hackathon successfully"]

    P2 --> G3{"ArcjetGuard"}
    G3 -->|ALLOWED| F1["HackathonService.findAll()\n→ prisma.hackathon.findMany()"]
    F1 --> OK2["✅ 200 [ ...hackathons ]"]

    P3 --> G4{"ArcjetGuard"}
    G4 -->|ALLOWED| F2["HackathonService.findOne(id)\n→ prisma.hackathon.findUnique()"]
    F2 -->|Not found| E5["❌ 404 Hackathon with id X not found"]
    F2 -->|Found| OK3["✅ 200 hackathon"]
```

---

### User Flow

```mermaid
flowchart TD
    U1["GET /user/all\nAdmin fetches all users"]
    U2["GET /user/:id\nFetch single user"]

    U1 --> GA{"ArcjetGuard"}
    GA -->|ALLOWED| RA{"Roles(ADMIN)"}
    RA -->|Not ADMIN| E1["❌ 403 Forbidden"]
    RA -->|OK| S1["UserService.findAll()\n→ prisma.user.findMany()"]
    S1 --> R1["✅ 200 Users fetched successfully"]

    U2 --> GB{"ArcjetGuard"}
    GB -->|ALLOWED| RB{"Session valid?"}
    RB -->|No| E2["❌ 401 Unauthorized"]
    RB -->|Yes| S2["UserService.findOne(id)\n→ prisma.user.findUnique()"]
    S2 -->|Not found| E3["❌ 404 User with id X not found"]
    S2 -->|Found| R2["✅ 200 user object"]
```

---

### Error Response Shapes

| Scenario | Status | Response Body |
|---|---|---|
| Rate limited by Arcjet | `429` | `{ "statusCode": 429, "message": "Too many requests" }` |
| Blocked by Arcjet (bot/shield) | `403` | `{ "statusCode": 403, "message": "Request blocked" }` |
| Unauthenticated | `401` | `{ "statusCode": 401, "message": "Unauthorized" }` |
| Wrong role | `403` | `{ "statusCode": 403, "message": "Forbidden resource" }` |
| DTO validation failed | `400` | `{ "statusCode": 400, "message": [{ "property": "name", "message": "..." }] }` |
| Resource not found | `404` | `{ "statusCode": 404, "message": "Hackathon with id X not found" }` |
| Business rule violation | `400` | `{ "statusCode": 400, "message": "Already joined this hackathon" }` |

---

## API Reference

> **Base URL:** `http://localhost:3000`


### Authentication Routes

These are handled automatically by `@thallesp/nestjs-better-auth` under `/api/auth/*`.

| Method | Route                       | Description                    |
| ------ | --------------------------- | ------------------------------ |
| `POST` | `/api/auth/sign-up/email`   | Register a new user            |
| `POST` | `/api/auth/sign-in/email`   | Sign in and get a session      |
| `POST` | `/api/auth/sign-out`        | Sign out (invalidate session)  |
| `GET`  | `/api/auth/session`         | Get current session info       |

---

### User Routes

| Method | Route       | Auth Required | Role    | Description      |
| ------ | ----------- | ------------- | ------- | ---------------- |
| `GET`  | `/user/all` | ✅ Yes        | `ADMIN` | Get all users    |
| `GET`  | `/user/:id` | ✅ Yes        | Any     | Get a user by ID |

**Response – GET `/user/all`**

```json
{
  "statusCode": 200,
  "message": "Users fetched successfully",
  "data": [
    {
      "id": "abc123",
      "name": "Alice",
      "email": "alice@example.com",
      "role": "ADMIN"
    }
  ]
}
```

---

### Hackathon Routes

| Method   | Route                   | Auth Required | Role          | Description                   |
| -------- | ----------------------- | ------------- | ------------- | ----------------------------- |
| `POST`   | `/hackathon`            | ✅ Yes        | `ADMIN`       | Create a new hackathon        |
| `GET`    | `/hackathon`            | ❌ No         | Public        | Get all hackathons            |
| `GET`    | `/hackathon/:id`        | ❌ No         | Public        | Get a hackathon by ID         |
| `PATCH`  | `/hackathon/:id`        | ✅ Yes        | `ADMIN`       | Update a hackathon            |
| `DELETE` | `/hackathon/:id`        | ✅ Yes        | `ADMIN`       | Delete a hackathon            |
| `POST`   | `/hackathon/:id/join`   | ✅ Yes        | `PARTICIPANT` | Join an active hackathon      |

**Request Body – POST `/hackathon`**

```json
{
  "name": "AI Hackathon 2026",
  "description": "Build the future with AI in 48 hours.",
  "startsAt": "2026-08-01T09:00:00.000Z",
  "endsAt": "2026-08-03T18:00:00.000Z",
  "isActive": true
}
```

| Field         | Type      | Required | Validation                   |
| ------------- | --------- | -------- | ---------------------------- |
| `name`        | `string`  | ✅       | Min 5 chars                  |
| `description` | `string`  | ❌       | Min 10 chars, Max 1000 chars |
| `startsAt`    | `Date`    | ✅       | Must be a future date        |
| `endsAt`      | `Date`    | ✅       | Must be a future date        |
| `isActive`    | `boolean` | ❌       | Default `true`               |

**Response – POST `/hackathon`**

```json
{
  "statusCode": 201,
  "message": "Hackathon created successfully",
  "data": {
    "id": "clx...",
    "name": "AI Hackathon 2026",
    "startDate": "2026-08-01T09:00:00.000Z",
    "endDate": "2026-08-03T18:00:00.000Z",
    "isActive": true
  }
}
```

**Error – Join already-joined hackathon (400)**

```json
{
  "statusCode": 400,
  "message": "Already joined this hackathon"
}
```

**Error – Join inactive or ended hackathon (400)**

```json
{
  "statusCode": 400,
  "message": "Hackathon is not active"
}
```

---

## Authentication

Authentication is provided by **Better Auth** (`better-auth` + `@thallesp/nestjs-better-auth`).

- **Strategy:** Email + Password (session-based)
- **Sessions:** Stored in the PostgreSQL `session` table
- **Role field:** The `User.role` field (`PARTICIPANT` | `ADMIN`) is added as an `additionalField` in Better Auth. It **cannot** be set at sign-up — it must be updated server-side or directly in the database by an admin.
- **DI Design:** The `auth` singleton is instantiated before NestJS's DI container is built (required by `AuthModule.forRoot()`), so it uses its own dedicated `PrismaClient` instance rather than the injected `PrismaService`.

### Role-Based Access Control

The `@Roles(['ADMIN'])` / `@Roles(['PARTICIPANT'])` decorators from `@thallesp/nestjs-better-auth` are applied directly on controller methods to enforce role checks.

```typescript
@Post()
@Roles(['ADMIN'])
@ResponseMessage('Hackathon created successfully')
create(@Body() dto: CreateHackathonDto, @Session() session: UserSession) {
  return this.hackathonService.create(dto, session.user.id);
}
```

---

## Security

Security is handled globally by **Arcjet** (`@arcjet/node`) applied as an `APP_GUARD` in `AppModule`. Every request passes through `ArcjetGuard` before reaching any controller.

### Arcjet Rules (applied to every request)

| Rule              | Configuration                                     |
| ----------------- | ------------------------------------------------- |
| **Shield**        | Protects against common web attacks (SQLi, XSS)  |
| **Bot Detection** | Blocks bots; allows `CATEGORY:SEARCH_ENGINE`      |
| **Rate Limiting** | Sliding window: **10 requests / 60 seconds**      |

### Mode

Controlled via the `ARCJET_MODE` environment variable:

| Value      | Behavior                                                       |
| ---------- | -------------------------------------------------------------- |
| `LIVE`     | Actively blocks denied requests                                |
| `DRY_RUN`  | Logs decisions but never blocks (**safe for development**)     |

### Error Responses

| Scenario      | HTTP Status | Message             |
| ------------- | ----------- | ------------------- |
| Rate limited  | `429`       | `Too many requests` |
| Bot / Shield  | `403`       | `Request blocked`   |

---

## Environment Variables

Copy `.env.example` to `.env` and fill in the values:

```bash
cp .env.example .env
```

| Variable       | Required | Description                                                                                  |
| -------------- | -------- | -------------------------------------------------------------------------------------------- |
| `DATABASE_URL` | ✅       | PostgreSQL connection string (e.g. `postgresql://user:pass@localhost:5432/mydb`)             |
| `ARCJET_KEY`   | ✅       | Arcjet API key — get one free at [app.arcjet.com](https://app.arcjet.com)                   |
| `ARCJET_MODE`  | ❌       | `LIVE` to block requests, `DRY_RUN` to only log (default: `DRY_RUN`)                        |
| `PORT`         | ❌       | Server port (default: `3000`)                                                                |

---

## Getting Started

### 1. Prerequisites

Make sure the following tools are installed on your machine before continuing.

#### Node.js & npm

This project requires **Node.js 20+** and **npm 10+**.

```bash
# Check existing versions
node --version    # should print v20.x.x or higher
npm --version     # should print 10.x.x or higher
```

If not installed, download from [nodejs.org](https://nodejs.org/) (LTS recommended) or use a version manager:

```bash
# Using nvm (Linux/macOS)
nvm install 20
nvm use 20

# Using fnm (cross-platform, faster)
fnm install 20
fnm use 20
```

#### PostgreSQL

You need a running PostgreSQL database. Choose one option:

| Option | How |
| --- | --- |
| **Local** | Install from [postgresql.org](https://www.postgresql.org/download/) — default port `5432` |
| **Docker** | `docker run --name pg -e POSTGRES_PASSWORD=secret -p 5432:5432 -d postgres:16` |
| **Hosted** | [Neon](https://neon.tech), [Supabase](https://supabase.com), [Railway](https://railway.app) (all have free tiers) |

#### Arcjet Account

Arcjet protects every request. Get a **free** API key:

1. Sign up at [app.arcjet.com](https://app.arcjet.com)
2. Create a new **Site**
3. Copy the **API Key** — you'll need it in the next step

---

### 2. Clone & Install Packages

```bash
# Clone the repository
git clone <repo-url>
cd "NestJs backend application"
```

Install all Node.js dependencies defined in `package.json`:

```bash
npm install
```

> This installs both production dependencies (NestJS, Prisma, Better Auth, Arcjet, etc.)
> and dev dependencies (Jest, ESLint, Prettier, TypeScript, etc.).

**Expected output:** You should see packages being resolved and a `node_modules/` folder created.

---

### 3. Configure Environment

Create your local environment file from the example:

```bash
# Linux / macOS
cp .env.example .env

# Windows (PowerShell)
Copy-Item .env.example .env
```

Open `.env` in your editor and fill in the required values:

```env
# PostgreSQL connection string
DATABASE_URL="postgresql://postgres:yourpassword@localhost:5432/hackathon_db"

# Arcjet API key (from app.arcjet.com)
ARCJET_KEY="ajkey_xxxxxxxxxxxxxxxxxxxxxxxx"

# Optional: set to LIVE to actively block threats; DRY_RUN only logs (safe for dev)
ARCJET_MODE="DRY_RUN"

# Optional: change the server port (default: 3000)
PORT=3000
```

> **Tip:** If using a hosted database (e.g. Neon), the `DATABASE_URL` is provided directly in their dashboard and looks like:
> `postgresql://user:pass@ep-xxx.neon.tech/neondb?sslmode=require`

---

### 4. Database Setup

Run these commands **in order** the first time you set up the project:

#### Step 4a — Generate the Prisma Client

This generates the TypeScript client from your `prisma/schema.prisma` into `src/generated/prisma/`.

```bash
npm run db:generate
```

> Re-run this any time you modify `schema.prisma`.

#### Step 4b — Run Migrations

This applies the migration history to your database, creating all tables.

```bash
npm run db:migrate
```

You will be prompted to name the migration (e.g. `init`). This creates the following tables:
`user`, `session`, `account`, `verification`, `hackathon`, `hackathon_participant`

#### (Optional) Browse the database visually

```bash
npm run db:studio
# Opens Prisma Studio at http://localhost:5555
```

---

### 5. Start the Application

Choose the mode that fits your use case:

#### Development Mode (recommended for local development)

Watches for file changes and automatically restarts the server.

```bash
npm run start:dev
```

#### Debug Mode

Starts with the Node.js inspector for attaching a debugger (e.g. VS Code).

```bash
npm run start:debug
# Then in VS Code: Run > Attach to Node Process
```

#### Production Mode

First compile TypeScript, then run the optimised JavaScript output:

```bash
# Step 1 — Build
npm run build

# Step 2 — Run
npm run start:prod
```

---

### 6. Verify & Explore

Once the server is running, confirm it's healthy:

```bash
curl http://localhost:3000
```

Expected response:

```json
{
  "statusCode": 200,
  "message": "Success",
  "data": "Hello World!"
}
```

Try registering a user:

```bash
curl -X POST http://localhost:3000/api/auth/sign-up/email \
  -H "Content-Type: application/json" \
  -d '{"name": "Alice", "email": "alice@example.com", "password": "secret123"}'
```

Fetch all hackathons (public route):

```bash
curl http://localhost:3000/hackathon
```

---

### Troubleshooting

| Problem | Cause | Fix |
| --- | --- | --- |
| `Cannot connect to database` | Wrong `DATABASE_URL` or DB not running | Check the connection string and confirm PostgreSQL is running |
| `Environment variable not found: DATABASE_URL` | `.env` file missing or not loaded | Run `cp .env.example .env` and fill in values |
| `@prisma/client did not initialize yet` | Prisma client not generated | Run `npm run db:generate` |
| `Table does not exist` | Migrations not applied | Run `npm run db:migrate` |
| `ARCJET_KEY is required` | Missing Arcjet key in `.env` | Add your key from [app.arcjet.com](https://app.arcjet.com) |
| Port `3000` already in use | Another process on the port | Set `PORT=3001` in `.env` or kill the conflicting process |
| `nest: command not found` | NestJS CLI not installed globally | Use `npx nest` or install globally: `npm i -g @nestjs/cli` |

---

## Scripts

| Script                  | Description                                               |
| ----------------------- | --------------------------------------------------------- |
| `npm run start`         | Start in production mode (no watch)                       |
| `npm run start:dev`     | Start with file watching (development)                    |
| `npm run start:debug`   | Start in debug mode with Node inspector                   |
| `npm run start:prod`    | Run compiled output from `dist/`                          |
| `npm run build`         | Compile TypeScript to `dist/`                             |
| `npm run format`        | Format all source files with Prettier                     |
| `npm run lint`          | Lint and auto-fix with ESLint                             |
| `npm test`              | Run all unit tests                                        |
| `npm run test:watch`    | Run tests in watch mode                                   |
| `npm run test:cov`      | Run tests and generate a coverage report                  |
| `npm run test:debug`    | Debug tests with Node inspector                           |
| `npm run test:e2e`      | Run end-to-end tests                                      |
| `npm run db:generate`   | Re-generate Prisma client after schema changes            |
| `npm run db:migrate`    | Create and apply a new database migration                 |
| `npm run db:push`       | Push schema changes without a migration (prototyping only)|
| `npm run db:format`     | Format `schema.prisma`                                    |
| `npm run db:studio`     | Open Prisma Studio (visual database browser)              |

---

## Common Patterns

### Adding a New Feature Module

```bash
# Generate scaffold with Nest CLI
nest g module module/feature-name
nest g service module/feature-name
nest g controller module/feature-name
```

- Place feature modules in `src/module/<name>/`
- DTOs go in `src/module/<name>/dto/`
- Inject `PrismaService` via constructor — never instantiate directly with `new`

### Adding a New Infrastructure Integration

```bash
nest g module lib/service-name
nest g service lib/service-name
```

- Mark the module `@Global()` and import it **once** in `AppModule`
- The service is then available across all feature modules without re-importing

### Writing a Controller Method

```typescript
@Post()
@Roles(['ADMIN'])
@ResponseMessage('Resource created successfully')
create(@Body() dto: CreateDto, @Session() session: UserSession) {
  return this.myService.create(dto, session.user.id);
}
```

### Writing a DTO

Use `class-validator` decorators. The global `ValidationPipe` with `transform: true` handles validation and type coercion automatically.

```typescript
import { Type } from 'class-transformer';
import { IsDate, IsNotEmpty, IsString, MinDate, MinLength } from 'class-validator';

export class CreateHackathonDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(5)
  name!: string;

  @Type(() => Date)
  @IsDate()
  @MinDate(new Date())
  startsAt!: Date;
}
```

---

## Testing

Unit tests use Jest and are co-located with source files (`*.spec.ts`).

```bash
# Run all unit tests
npm test

# Run with coverage report (output to ./coverage/)
npm run test:cov

# Run E2E tests (located in /test/)
npm run test:e2e
```

Test configuration is in `package.json` under the `jest` key:

- **Root:** `src/`
- **Pattern:** `**/*.spec.ts`
- **Environment:** `node`
- **Transform:** `ts-jest`
- **Coverage output:** `./coverage/`

---

## License

UNLICENSED — private project.
