import serverless from "serverless-http";
import { app } from "../../server";

// Netlify serverless entry point wrapping the Express application
export const handler = serverless(app);
