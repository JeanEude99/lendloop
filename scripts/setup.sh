#!/usr/bin/env bash
set -euo pipefail

echo "🔧 LendLoop — Setup Script"
echo "=========================="

# Check prerequisites
command -v node >/dev/null 2>&1 || { echo "❌ Node.js is required. Install from https://nodejs.org"; exit 1; }
command -v npm >/dev/null 2>&1 || { echo "❌ npm is required."; exit 1; }

echo "✅ Node $(node -v) / npm $(npm -v)"

# Install dependencies
echo ""
echo "📦 Installing dependencies..."
npm install

# Generate secrets if .env.local doesn't exist
if [ ! -f .env.local ]; then
  echo ""
  echo "🔐 Generating .env.local from .env.example..."
  cp .env.example .env.local

  # Generate webhook secrets (min 32 chars)
  N8N_WEBHOOK_SECRET=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
  N8N_BEARER_TOKEN=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")

  if [[ "$OSTYPE" == "darwin"* ]]; then
    sed -i '' "s/^N8N_WEBHOOK_SECRET=.*/N8N_WEBHOOK_SECRET=$N8N_WEBHOOK_SECRET/" .env.local
    sed -i '' "s/^N8N_BEARER_TOKEN=.*/N8N_BEARER_TOKEN=$N8N_BEARER_TOKEN/" .env.local
  else
    sed -i "s/^N8N_WEBHOOK_SECRET=.*/N8N_WEBHOOK_SECRET=$N8N_WEBHOOK_SECRET/" .env.local
    sed -i "s/^N8N_BEARER_TOKEN=.*/N8N_BEARER_TOKEN=$N8N_BEARER_TOKEN/" .env.local
  fi

  echo "✅ .env.local created with auto-generated secrets"
  echo ""
  echo "⚠️  You still need to fill in:"
  echo "   - NEXT_PUBLIC_CONVEX_URL (from npx convex dev)"
  echo "   - NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY"
  echo "   - CLERK_SECRET_KEY"
  echo "   - CLERK_FRONTEND_API_URL"
  echo "   - RESEND_API_KEY (optional — mock emails used without it)"
else
  echo "✅ .env.local already exists"
fi

echo ""
echo "🚀 Next steps:"
echo "   1. npx convex dev        — starts Convex backend + generates types"
echo "   2. npm run dev            — starts Next.js dev server"
echo "   3. Configure Clerk webhook at: <CONVEX_URL>/clerk-webhook"
echo ""
echo "Done! Happy coding 🛠️"
