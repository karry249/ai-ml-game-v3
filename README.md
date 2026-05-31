# AI & ML Academy — v3 (Pro features)

What's new:
- Decision-boundary visualization overlay (canvas) after training TF.js models.
- More quiz content (24 questions across 4 levels).
- Server-side user profiles with registration/login, progress sync, and model saving (Node.js + SQLite).
- 7-day trial logic: users can start a free 7-day trial; after it ends, Pro-only features require subscription (subscription flow is stubbed).

## Run locally

1. Unzip the project.
2. Install dependencies:
   ```
   npm install
   ```
3. Start server:
   ```
   node server.js
   ```
   Open: http://127.0.0.1:3000/index.html

## Notes on subscription
- Trial: when a user calls `/auth/start_trial` their `trial_start` is set. The server computes `trial_active` (less than 7 days).
- `is_pro` flag is for subscribers (not implemented payment flow). You can manually set `is_pro=1` in the database for testing.
- Model saving is a stub that stores model metadata in the `models` table.

## Security
- This demo uses JWT with a development secret; change `JWT_SECRET` in production.
- Passwords are hashed with bcrypt.

## Next steps (I can implement)
- Real payment integration (Stripe) to upgrade users to Pro.
- Email verification & password reset.
- More question bank and adaptive quizzes.
