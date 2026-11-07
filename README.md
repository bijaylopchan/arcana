# Tarot App

## Setup
1. Install Node 20+ and PostgreSQL.
2. Create the client (one time):  `npm create vite@latest client -- --template react-ts`
3. `cp server/.env.example server/.env` and fix the DATABASE_URL.
4. `npm install`
5. `cd server && npx prisma migrate dev --name init`
6. `npm run dev:server`, then open http://localhost:4000/api/health
