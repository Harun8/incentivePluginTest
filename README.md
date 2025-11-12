# IncentivePlugin - Gift-a-Friend Referral System

## 🚨 Recovery Status

Your project was affected by `git clean`. I've restored the critical files:

### ✅ Restored Files:
- `package.json` - Dependencies and scripts
- `shopify.app.toml` - App configuration
- `prisma/schema.prisma` - Database schema
- `app/db.server.js` - Database client
- `app/shopify.server.js` - Shopify authentication
- `app/services/shopify-discount.js` - Gift card/discount service
- `app/services/referral-service.js` - Referral business logic
- `app/services/referral-code.js` - Code generator
- `LOCAL_TESTING_GUIDE.md` - Testing documentation

### ⚠️ Still Need to Restore:
- `app/root.jsx` - Root component
- `app/routes/` - All route handlers (admin UI, APIs, webhooks)
- `app/entry.server.jsx` - Server entry
- `app/entry.client.jsx` - Client entry
- `vite.config.js` - Vite configuration
- `tsconfig.json` - TypeScript config
- `.gitignore` - Git ignore rules
- Various config files

## 🔧 Quick Recovery Steps

### 1. Generate Prisma Client

```bash
npx prisma generate
```

### 2. Initialize Git

```bash
git init
git add .
git commit -m "Initial commit - recovered project"
```

### 3. Create `.gitignore`

```bash
cat > .gitignore << 'EOF'
node_modules
.env
.shopify
*.sqlite
*.db
.DS_Store
dist
build
.cache
EOF
```

### 4. Create Missing Config Files

I'll help you create these next. The most critical ones are:
- `app/root.jsx`
- Route files in `app/routes/`

## 📖 What This App Does

This is a **Gift-a-Friend** automated referral system for Shopify where:
- Both parties receive the same store credit (e.g., both get 100 kr)
- Everything is automatic after setup
- Creates a viral loop for customer acquisition

## 🔑 Key Features

- ✅ Automatic referral code generation when customers sign up
- ✅ Automatic reward processing when referrals complete
- ✅ Gift card rewards (with discount code fallback)
- ✅ Admin dashboard for managing campaigns
- ✅ Analytics and reporting

## 📚 Documentation

- See `LOCAL_TESTING_GUIDE.md` for testing locally
- See `PRODUCTION_GUIDE.md` (needs restoration) for deployment

## 🆘 Need Help?

The AI assistant who helped build this can restore more files. Just ask!

## Next Steps

1. I'll create the remaining critical files
2. Run `npm run dev` to test
3. Follow LOCAL_TESTING_GUIDE.md for testing

---

**Note**: Your database (`prisma/dev.sqlite`) is intact, so all your test data is preserved!
