#!/bin/bash
# Sets the production DATABASE_URL for grip-inventory-api on Vercel.
# Prompts for the Supabase database password with hidden input, validates the
# connection BEFORE saving, then writes the env var. Run it from anywhere:
#   bash ~/grip-inventory/scripts/set-db-url.sh
set -euo pipefail

PROJECT_REF="kaoevdjhsfsdocvxnpfq"
POOLER_HOST="aws-0-us-east-1.pooler.supabase.com"
SCOPE="ryker-ais-projects"

command -v psql >/dev/null || { echo "ERROR: psql not found"; exit 1; }
command -v vercel >/dev/null || { echo "ERROR: vercel CLI not found"; exit 1; }

# vercel env commands operate on the linked project in the working directory
cd "$(dirname "$0")/../backend"

echo "GripScan — set production database URL"
echo "(get the password at: https://supabase.com/dashboard/project/${PROJECT_REF}/settings/database → Reset database password)"
echo ""
read -r -s -p "Paste your Supabase database password (input stays hidden): " PW
echo ""
[ -n "$PW" ] || { echo "ERROR: empty password — nothing saved."; exit 1; }

ENC=$(python3 -c "import urllib.parse,sys; print(urllib.parse.quote(sys.argv[1], safe=''))" "$PW")
URI="postgresql://postgres.${PROJECT_REF}:${ENC}@${POOLER_HOST}:6543/postgres"

echo "Testing the connection to Supabase..."
if ! PGCONNECT_TIMEOUT=12 psql "$URI" -tAc "SELECT 'ok'" >/dev/null 2>&1; then
  echo ""
  echo "❌ Connection FAILED — that password is not accepted."
  echo "   Reset it here and run this script again:"
  echo "   https://supabase.com/dashboard/project/${PROJECT_REF}/settings/database"
  exit 1
fi
echo "✅ Connection works."

echo "Saving to Vercel (production)..."
vercel env rm DATABASE_URL --yes --scope "$SCOPE" >/dev/null 2>&1 || true
printf '%s' "$URI" | vercel env add DATABASE_URL production --scope "$SCOPE" >/dev/null
echo "✅ DATABASE_URL saved to grip-inventory-api (production)."
echo ""
echo "Done. Now tell Claude 'saved' — he'll redeploy and run the live verification."
