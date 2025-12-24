/**
 * Constants for TiDB RAG MCP Server
 */
import dotenv from "dotenv";

// Load environment variables early
dotenv.config();

// Response limits
export const CHARACTER_LIMIT = 25000;
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

// Database defaults
export const DEFAULT_TIDB_PORT = 4000;
export const CONNECTION_TIMEOUT = 30000;

// Mock mode flag (read from environment)
export const USE_MOCK = process.env.USE_MOCK === "true";
