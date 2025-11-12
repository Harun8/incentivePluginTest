# Local Testing Guide - Production-Like Environment

This guide shows you how to test the Gift-a-Friend referral system locally in a way that closely mimics production.

## Table of Contents
1. [Environment Setup](#environment-setup)
2. [Starting the Development Server](#starting-the-development-server)
3. [Testing Automatic Webhooks](#testing-automatic-webhooks)
4. [Testing Manual Flows](#testing-manual-flows)
5. [Testing Gift Card Fallback](#testing-gift-card-fallback)
6. [Verifying the Full Customer Journey](#verifying-the-full-customer-journey)
7. [Debugging Tips](#debugging-tips)

---

## Environment Setup

### 1. Prerequisites

You need:
- ✅ Node.js installed
- ✅ Shopify Partner account
- ✅ Development store created in Partners Dashboard
- ✅ Database running (SQLite for local, or PostgreSQL)

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create `.env` file if it doesn't exist:

```bash
# Your app credentials (from Partners Dashboard)
SHOPIFY_API_KEY=your_api_key
SHOPIFY_API_SECRET=your_api_secret

# Scopes (same as production)
SCOPES=write_products,read_customers,write_customers,read_orders,write_discounts,write_price_rules,write_gift_cards

# Database (SQLite for local testing)
DATABASE_URL=file:./dev.db

# App URL (will be set by Shopify CLI during dev)
SHOPIFY_APP_URL=https://your-tunnel-url.ngrok.io
```

**Why these scopes**: Include all production scopes even if gift cards will fallback to discount codes locally. This ensures your local environment matches production configuration.

### 4. Setup Database

```bash
# Run migrations
npx prisma migrate dev

# Verify database is ready
npx prisma studio
```

This opens Prisma Studio at `http://localhost:5555` where you can view/edit data directly.

---

## Starting the Development Server

### Method 1: Using Shopify CLI (Recommended)

**What it does**:
- Starts your app locally
- Creates secure tunnel (like ngrok) automatically
- Registers webhooks with tunnel URL
- Updates app URLs in Partners Dashboard

**Command**:
```bash
npm run dev
```

**Expected output**:
```
┌──────────────────────────────────────────────────┐
│                                                  │
│  Using development store:                        │
│  your-test-store.myshopify.com                   │
│                                                  │
│  App URL:                                        │
│  https://abc123.ngrok.io                         │
│                                                  │
│  Preview your app:                               │
│  https://your-test-store.myshopify.com/admin... │
│                                                  │
│  Webhooks registered:                            │
│  • customers/create ✓                            │
│  • orders/create ✓                               │
│  • app/uninstalled ✓                             │
│                                                  │
└──────────────────────────────────────────────────┘

⠋ Listening on port 3000
```

**What to note**:
- The **tunnel URL** (e.g., `https://abc123.ngrok.io`) - Shopify will send webhooks here
- The **preview URL** - Click to install/open app in your test store
- **Webhooks registered** - Confirms automatic webhook setup

**First time setup**:
1. Run `npm run dev`
2. Select your development store (or create new one)
3. The app will install automatically
4. Grant all permissions when prompted

---

## Testing Automatic Webhooks

This tests the production flow where Shopify automatically triggers your app.

### Test 1: Automatic Referral Code Generation

**Scenario**: When a customer signs up, they automatically get a referral code.

**Steps**:

1. **Ensure you have an active campaign**:
   - Open app in your dev store
   - Go to **Campaigns** → **Create Campaign**
   - Fill in:
     - Name: "Test Campaign 2025"
     - Credit Amount: 100
     - Currency: DKK
     - Min Order Value: 400
     - Validity Days: 365
     - Max Uses: 10
     - Status: **Active**
   - Click **Save**

2. **Create a test customer in Shopify Admin**:
   - Go to Customers
   - Click **Add customer**
   - Fill in:
     - First name: Test
     - Last name: Customer A
     - Email: `test.a@example.com`
   - Click **Save**

3. **Watch the logs** (in your terminal running `npm run dev`):
   ```
   === Customer Created Webhook ===
   New customer created: gid://shopify/Customer/123456789 (test.a@example.com)
   Active campaign found: Test Campaign 2025 (1)
   ✅ Referral code created automatically: REF-ABC12345
   Customer test.a@example.com can now share their code with friends!
   ```

4. **Verify in admin dashboard**:
   - Open your app → **Referrals**
   - You should see:
     - Referral Code: `REF-ABC12345`
     - Referrer: Test Customer A
     - Status: `pending`

**If it doesn't work**:
- Check webhook registered: `npm run shopify app webhook status`
- Check campaign is active
- Look for errors in terminal logs
- Verify tunnel is still running

### Test 2: Automatic Reward Processing

**Scenario**: When a friend makes first purchase with referral code, both get rewards automatically.

**Steps**:

1. **Create second test customer** (the "friend")
2. **Create a draft order for Customer B** with note: `Referral code: REF-ABC12345`
3. **Watch the logs** for gift card creation
4. **Verify** both discount codes created in Shopify Admin → Discounts

**Expected behavior locally**:
- ✅ Webhook fires automatically
- ✅ Referral processed
- ⚠️ **Discount codes created** (not gift cards - expected without approval)
- ✅ Both customers receive rewards

---

## Debugging Tips

### Check Webhook Delivery

**Shopify Admin method**:
1. Settings → Notifications → Webhooks
2. Click on webhook
3. View **Recent deliveries**

**Logs method**:
```bash
npm run dev | grep "Webhook"
```

### Check Database State

```bash
npx prisma studio
```

### Common Issues

#### Webhook not firing
- Check `npm run shopify app webhook status`
- Verify tunnel is active
- Re-register: `npm run deploy`

#### "No active campaign"
- Check campaign exists and is Active
- Check campaign shop matches

#### Referral not processing
- Check order has referral code in notes
- Check referral status is pending
- Check order meets requirements

---

## Quick Start

```bash
# 1. Install and setup
npm install
npx prisma migrate dev

# 2. Start dev server
npm run dev

# 3. Create test campaign in app admin

# 4. Create test customer in Shopify Admin
# - Watch logs for automatic code generation

# 5. Create order with referral code
# - Watch logs for automatic reward processing

# 6. Verify in app admin that status is "rewarded"
```

For full details, see complete guide above!
