import app from '../server/src/app';

/**
 * Vercel Serverless Function entry point.
 * Exports the Express application instance without calling app.listen() so
 * Vercel manages the HTTP listener and reuses the singleton across warm invocations.
 */
export default app;
