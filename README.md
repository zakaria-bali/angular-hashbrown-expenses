# Angular Hashbrown Expenses

An **agentic expense tracker** built with **Angular 22**, **Hashbrown AI**, **Ollama (`qwen3.5:9b`)**, **NestJS**, and **SQLite**.

It demonstrates a complete progression from a plain signal-based Angular app to a full AI-driven interface featuring streaming chat, client-side tool calling with live Angular Router navigation, Generative UI rendering real Angular components, and structured output form auto-fill.

---

## Features

- **Multi-Route Angular 22 App (Standalone + Signals + Tailwind CSS v4)**
  - `/dashboard` — Overview with monthly budget status, spending-by-category chart, and recent expense cards.
  - `/expenses` — Full filterable expense list with Table / Cards view toggle, sorting, and deletion.
  - `/analytics` — Budget & category breakdown view with interactive chart filtering.
  - `/add` — Add-expense form with live `ExpenseCard` preview and AI natural-language Quick Fill.
- **Persistent Floating AI Chat Popup (`uiChatResource`)**
  - Mounted in the root shell so conversations stay open and preserve state across every route.
- **Tool Calling + App Navigation (`createTool`)**
  - Ollama (`qwen3.5:9b`) calls Angular services directly (`ExpenseService`, `ExpenseDraftService`, and `Router`) to query expenses, add records to SQLite, update the monthly budget, filter categories, and navigate between pages automatically.
- **Generative UI (`exposeComponent` + `exposeMarkdown` + `<hb-render-message>`)**
  - Renders your real Angular components (`CategoryChart`, `BudgetAlert`, `ExpenseCard`, `ExpenseTable`) inline in chat responses alongside Markdown commentary.
- **Structured Output Form Auto-Fill (`structuredCompletionResource` + Skillet `s.object`)**
  - Type phrases like `"taxi 80 last friday"` on `/add` and Ollama extracts strongly typed `amount`, `category`, `date`, and `note` fields directly into the form.
- **NestJS + SQLite Backend**
  - Uses Node's built-in `node:sqlite` (`DatabaseSync`) with automatic schema creation and seed data, REST CRUD endpoints for expenses and budget, and SSE streaming to Ollama via `@hashbrownai/ollama` and `@ag-ui/encoder`.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| Frontend | Angular 22 (standalone, OnPush, signals), Angular Router, Tailwind CSS v4 |
| AI / Agentic UI | `@hashbrownai/angular`, `@hashbrownai/core` (Skillet schemas), `@hashbrownai/ollama`, `ollama`, `@ag-ui/encoder` |
| Backend | NestJS 11, Express, `class-validator`, Node built-in `node:sqlite` |
| Testing | Vitest (`ng test` for Angular, `vitest run` for NestJS with in-memory SQLite) |

---

## Project Structure

```text
.
├── src/app/
│   ├── ai/
│   │   ├── expense-ui.components.ts   # exposeComponent & exposeMarkdown registry
│   │   └── expense.schema.ts          # Skillet s.object schema for Quick Fill
│   ├── components/
│   │   ├── budget-alert/              # BudgetAlert component
│   │   ├── category-chart/            # Container-responsive SVG CategoryChart
│   │   ├── chat-popup/                # Persistent floating AI chat popup
│   │   ├── expense-card/              # ExpenseCard component
│   │   └── expense-table/             # Sortable ExpenseTable component
│   ├── models/expense.model.ts        # Shared TypeScript models & category styles
│   ├── pages/
│   │   ├── dashboard/                 # /dashboard route
│   │   ├── expenses/                  # /expenses route
│   │   ├── analytics/                 # /analytics route
│   │   └── add-expense/               # /add route (with structuredCompletionResource)
│   ├── services/
│   │   ├── expense.service.ts         # Signal-based state synced with NestJS API
│   │   └── expense-draft.service.ts   # Shared draft state for visible AI form filling
│   └── tools/expense.tools.ts         # createTool definitions (CRUD + Router navigation)
├── backend/
│   ├── .env.example                   # Environment template
│   └── src/
│       ├── database/                  # SQLite schema initialization & seed data
│       ├── expenses/                  # /api/expenses CRUD module
│       ├── budget/                    # /api/budget module
│       └── chat/                      # /api/chat Ollama SSE streaming endpoint
└── proxy.conf.json                    # Dev proxy forwarding /api -> http://127.0.0.1:3001
```

---

## Getting Started

### Prerequisites

- **Node.js 22.5+** (uses Node's built-in `node:sqlite`)
- **Ollama** running locally with `qwen3.5:9b` pulled (`ollama pull qwen3.5:9b`)

### 1. Install dependencies

```bash
# Frontend dependencies
npm install

# Backend dependencies
npm --prefix backend install
```

### 2. Configure Ollama

Copy the example environment file (optional — defaults to `http://127.0.0.1:11434` and `qwen3.5:9b`):

```bash
cp backend/.env.example backend/.env
```

Edit `backend/.env`:

```env
OLLAMA_HOST=http://127.0.0.1:11434
OLLAMA_MODEL=qwen3.5:9b
# Optional: set OLLAMA_THINK=false for faster responses without thinking tokens
PORT=3001
```

### 3. Run both servers

Start the NestJS + SQLite backend in one terminal:

```bash
npm run start:backend
```

Start the Angular dev server (with `/api` proxy enabled) in a second terminal:

```bash
npm start
```

Open the URL printed by `ng serve` (by default `http://localhost:4200`). The SQLite database is created automatically at `backend/data/expenses.db` and seeded with sample November and December expenses.

---

## Try These AI Prompts

### In the Floating AI Chat Popup (`uiChatResource` + Tools + Generative UI)
- **"Show me my spending by category"** → Navigates to `/analytics` and renders `CategoryChart` in chat.
- **"Add 45 dirhams for groceries yesterday"** → Navigates to `/add`, visibly fills the form & preview, saves to SQLite, and confirms with `ExpenseCard`.
- **"What did I spend on transport in November?"** → Navigates to `/expenses` filtered by `Transport` and renders the matching `ExpenseTable`.
- **"How is my budget looking?"** → Navigates to `/analytics` and renders `BudgetAlert`.
- **"Set my monthly budget to 1800"** → Persists the new budget to SQLite and updates `BudgetAlert`.

### On the `/add` Page (`structuredCompletionResource`)
Type into **Quick Fill with AI**:
- `taxi 80 last friday`
- `coffee and croissant 12.50 this morning`
- `electricity bill 115 yesterday`

---

## AI Tools & Exposed Components

### Tools (`src/app/tools/expense.tools.ts`)

| Tool | Description | App Side Effect |
| --- | --- | --- |
| `getExpenses` | Filters expenses by month (`YYYY-MM` or month name) and/or category | Navigates to `/expenses` and applies category filter |
| `addExpense` | Creates and persists a new expense | Navigates to `/add`, populates form + preview, saves to SQLite |
| `getBudget` | Returns monthly budget status & category breakdown | Navigates to `/analytics` and applies optional category filter |
| `updateBudget` | Updates the monthly budget limit in SQLite | Navigates to `/analytics` with updated `BudgetAlert` |
| `navigateTo` | Navigates to `dashboard`, `expenses`, `analytics`, or `add` | Navigates router and applies optional category filter |

### Exposed Components (`src/app/ai/expense-ui.components.ts`)

- `CategoryChart` — Interactive SVG donut chart & category share bars
- `BudgetAlert` — Monthly budget progress bar & severity banner
- `ExpenseCard` — Single highlighted expense card
- `ExpenseTable` — Sortable expense rows with subtotal
- `Markdown` — Streaming Markdown text via `exposeMarkdown`

---

## Backend REST API

Base URL: `http://127.0.0.1:3001/api` (proxied as `/api` in development)

- `GET /api/expenses` — List expenses (optional `?category=Food`)
- `GET /api/expenses/:id` — Get a single expense
- `POST /api/expenses` — Create an expense
- `PATCH /api/expenses/:id` — Update an expense
- `DELETE /api/expenses/:id` — Delete an expense
- `GET /api/budget` — Get current monthly budget
- `PUT /api/budget` — Update monthly budget
- `POST /api/chat` — Stream AG-UI SSE events from Ollama (`HashbrownOllama.stream.text`)
- `GET /api/chat/health` — Check the active Ollama host and model configuration

---

## Scripts

| Command | Description |
| --- | --- |
| `npm start` | Start Angular dev server with `/api` proxy |
| `npm run start:backend` | Start NestJS backend in watch mode on port `3001` |
| `npm run build` | Production build of the Angular frontend |
| `npm run build:backend` | Compile the NestJS backend |
| `npm test` | Run Angular unit tests (Vitest) |
| `npm run test:backend` | Run NestJS + SQLite (`:memory:`) unit tests (Vitest) |
