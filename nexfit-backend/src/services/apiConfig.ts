// Unused legacy client config retained for compatibility with src/services/workoutApi.ts;
// the Express server does not import this file.
export const API_BASE_URL = (
  process.env.API_BASE_URL?.trim() || "http://localhost:5000/api"
).replace(/\/+$/, "");
