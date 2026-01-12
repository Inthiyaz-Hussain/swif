# Backend setup instructions

cd server
npm install
cp .env.example .env

# Edit .env with your database URL and Delhivery key
# DATABASE_URL="postgresql://user:password@localhost:5432/swiftora"
# DELHIVERY_API_KEY="your-key"

# Push database schema
npm run db:push

# Start backend
npm run dev

# Backend will run on http://localhost:3001
