// Vercel serverless entry point.
//
// An Express application is itself a valid (req, res) request handler, so
// Vercel's Node runtime can invoke it directly. server.ts skips app.listen()
// when process.env.VERCEL is set, so importing it here has no side effects
// beyond constructing the app. All `/api/*` routing is handled by Express.
import app from '../src/server';

export default app;
