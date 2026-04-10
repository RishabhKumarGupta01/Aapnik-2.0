# 🏪 Aapnik

**The all-in-one business management platform built for Indian small businesses.**

GST billing · Inventory · AI insights · Multi-shop · GSTR-1 export — everything a growing Indian business needs, in one dashboard.

---

## ✨ Features

### 🆓 Free Forever
| Feature | Description |
|---|---|
| ⚡ POS Billing | Lightning-fast point-of-sale with barcode scanning, UPI & card payments |
| 📦 Inventory Management | Track stock levels, low-stock alerts, categories & HSN codes |
| 👥 Customer & Supplier CRM | Manage relationships, outstanding balances, and payment history |
| 🧾 GST-Compliant Invoicing | Generate professional invoices with automatic CGST/SGST/IGST calculations |

### 💎 Pro & Business (Paid)
| Feature | Description |
|---|---|
| 📊 Advanced Analytics | Profit/loss reports, sales trends, state-wise heatmaps & forecasts |
| 🤖 AI Business Assistant | AI-powered insights, price optimization & business recommendations |
| 💰 Cash Flow Forecasting | Predict revenue, manage receivables & payables with precision |
| 🏬 Multi-Shop Management | Run multiple stores from a single dashboard with unified reporting |
| 📁 GSTR-1 Export | One-click export for GST return filing |
| 🔄 Sales & Purchase Returns | Full returns management with credit notes |
| 🗺️ State-wise Sales Map | India heatmap showing sales distribution across states |
| 👨‍👩‍👧 Team Roles & Permissions | Owner, Manager, and Staff role-based access control |

---

## 💰 Pricing

| Plan | Price | Best For |
|---|---|---|
| **Free** | ₹0 / forever | Getting started — up to 50 products |
| **Pro** | ₹299 / month | Growing businesses — unlimited products + AI |
| **Business** | ₹499 / month | Multi-location enterprises |

> 🎁 Pro plan comes with a **14-day free trial** — no credit card required.

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + TypeScript + Vite |
| UI Components | shadcn/ui + Radix UI + Tailwind CSS |
| Backend / Auth | Supabase (PostgreSQL + Auth + Storage) |
| Edge Functions | Supabase Edge Functions (Deno) |
| AI Features | OpenAI via Supabase Edge Functions |
| Build Tool | Vite + Bun |
| State Management | React Query (TanStack Query) |

---

## 🗂️ Project Structure

```
aapnik/
├── src/
│   ├── components/
│   │   ├── billing/        # POS, cart, payment modals
│   │   ├── dashboard/      # Charts, stats, maps
│   │   ├── inventory/      # HSN code input, price optimizer
│   │   ├── layout/         # Sidebar, header, mobile nav
│   │   └── modals/         # Add/edit/delete modals
│   ├── pages/
│   │   ├── Landing.tsx         # Public marketing page
│   │   ├── Auth.tsx            # Login / signup
│   │   ├── Dashboard.tsx       # Main dashboard
│   │   ├── Billing.tsx         # POS billing
│   │   ├── Inventory.tsx       # Product management
│   │   ├── Customers.tsx       # Customer management
│   │   ├── Suppliers.tsx       # Supplier management
│   │   ├── Expenses.tsx        # Expense tracking
│   │   ├── SalesHistory.tsx    # Sales records
│   │   ├── PurchaseHistory.tsx # Purchase records
│   │   ├── ReturnsHistory.tsx  # Returns management
│   │   ├── CreateSaleInvoice.tsx    # Sale invoice builder
│   │   ├── CreatePurchaseInvoice.tsx # Purchase invoice builder
│   │   ├── Reports.tsx         # Financial reports
│   │   ├── AIAssistant.tsx     # AI chat interface
│   │   └── Settings.tsx        # Shop & account settings
│   ├── contexts/
│   │   ├── AuthContext.tsx      # Authentication state
│   │   └── LanguageContext.tsx  # Multi-language support
│   └── lib/
│       ├── detailed-invoice-pdf.ts  # PDF invoice generation
│       ├── gstr1-export.ts          # GSTR-1 filing export
│       ├── hsn-codes.ts             # HSN code database
│       └── invoice-utils.ts         # Invoice helpers
├── supabase/
│   ├── functions/
│   │   ├── business-ai/        # AI assistant endpoint
│   │   ├── collect-payment/    # Payment collection
│   │   ├── price-optimizer/    # AI price recommendations
│   │   └── process-invoice/    # Invoice processing
│   └── migrations/             # Database schema (20+ migrations)
└── public/
```

---

## 🚀 Getting Started (Local Development)

### Prerequisites
- Node.js 18+ or Bun
- Supabase account
- Git

### 1. Clone the repository

```bash
git clone https://github.com/your-username/aapnik.git
cd aapnik
```

### 2. Install dependencies

```bash
npm install
# or
bun install
```

### 3. Set up environment variables

Create a `.env` file in the root:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_anon_key
```

> ⚠️ Never commit `.env` to version control. Add it to `.gitignore`.

### 4. Set up Supabase

1. Create a new project at [supabase.com](https://supabase.com)
2. Run the migrations from `supabase/migrations/` in order
3. Deploy the Edge Functions:

```bash
supabase functions deploy business-ai
supabase functions deploy collect-payment
supabase functions deploy price-optimizer
supabase functions deploy process-invoice
```

### 5. Start the dev server

```bash
npm run dev
# or
bun dev
```

App will be running at `http://localhost:5173`

---

## 🗄️ Database Schema

Key tables in PostgreSQL (via Supabase):

| Table | Description |
|---|---|
| `profiles` | User profile info |
| `shops` | Shop/store details (name, GST, address) |
| `user_roles` | Role-based access — owner, manager, staff |
| `products` | Product catalog with HSN, barcode, pricing |
| `categories` | Product categories per shop |
| `customers` | Customer records |
| `suppliers` | Supplier records |
| `sales` | Sale transactions |
| `purchases` | Purchase transactions |
| `expenses` | Business expenses |

Row Level Security (RLS) is enabled on all tables — users can only access data for their own shops.

---

## 🌐 Deployment

### Option 1: Vercel / Netlify

```bash
npm run build
# Deploy the dist/ folder
```

Set environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in your hosting dashboard.

### Option 2: Self-hosted (VPS/Docker)

```bash
npm run build
# Serve dist/ with nginx or any static file server
```

---

## 🤖 AI Features

Aapnik includes two AI-powered features (Pro plan):

**AI Business Assistant** — Chat interface to ask questions about your business data, get recommendations, and analyze trends.

**Price Optimizer** — AI analyzes your sales history, market trends, and margins to suggest optimal pricing for your products.

Both features run via Supabase Edge Functions and require an OpenAI API key set in your Supabase project's Edge Function secrets:

```bash
supabase secrets set OPENAI_API_KEY=your_openai_api_key
```

---

## 🇮🇳 India-Specific Features

- **GST Invoicing** — Automatic CGST, SGST, IGST calculation based on supply type (intra/inter-state)
- **HSN Code Database** — Built-in HSN code lookup for products
- **GSTR-1 Export** — Export sales data in GSTR-1 compatible format for filing
- **UPI Payments** — UPI QR code display at checkout
- **Indian States** — State-wise sales tracking and India heatmap
- **INR Currency** — All amounts in Indian Rupees with proper formatting
- **Multi-language** — Language support via `LanguageContext`

---

## 🔒 Security

- Supabase Auth handles all authentication (email/password + magic link)
- Row Level Security (RLS) enforced at database level — no data leakage between shops
- Role-based access control (Owner / Manager / Staff)
- Protected routes — unauthenticated users redirected to login

---

## 📝 License

Copyright © 2026 aapnik. All rights reserved.

---

## 📬 Support

- Email: support@aapnik.com
- Website: [aapnikai.com](https://aapnikai.com)

---

*Built with ❤️ for Indian businesses*