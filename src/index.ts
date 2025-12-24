#!/usr/bin/env node
/**
 * TiDB RAG MCP Server
 *
 * MCP server for reading RAG knowledge from TiDB database.
 * Supports both Mock mode (for testing) and real TiDB connection.
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import dotenv from "dotenv";

import { USE_MOCK } from "./constants.js";
import { initDatabase, closeDatabase } from "./services/database.js";
import { registerAllTools } from "./tools/index.js";

// Load environment variables
dotenv.config();

// Server metadata
const SERVER_NAME = "tidb-rag-mcp-server";
const SERVER_VERSION = "1.0.0";

/**
 * Create and configure the MCP server
 */
function createServer(): McpServer {
  const server = new McpServer({
    name: SERVER_NAME,
    version: SERVER_VERSION,
  });

  // Register all tools
  registerAllTools(server);

  return server;
}

/**
 * Validate environment configuration
 */
function validateEnvironment(): void {
  if (!USE_MOCK) {
    // When not using mock, validate database configuration
    const requiredEnvVars = ["TIDB_HOST", "TIDB_USER", "TIDB_DATABASE"];
    const missing = requiredEnvVars.filter((key) => !process.env[key]);

    if (missing.length > 0) {
      console.error(
        `[Config] Missing required environment variables: ${missing.join(", ")}`
      );
      console.error(
        "[Config] Set USE_MOCK=true to use mock data, or configure TiDB connection."
      );
      process.exit(1);
    }
  }
}

/**
 * Main entry point - run the MCP server
 */
async function main(): Promise<void> {
  console.error("=".repeat(50));
  console.error(`${SERVER_NAME} v${SERVER_VERSION}`);
  console.error("=".repeat(50));
  console.error(
    `Mode: ${
      USE_MOCK ? "MOCK (using mock data)" : "DATABASE (connecting to TiDB)"
    }`
  );

  // Validate configuration
  validateEnvironment();

  // Initialize database (skipped in mock mode)
  try {
    await initDatabase();
  } catch (error) {
    console.error("[Startup] Failed to initialize database:", error);
    if (!USE_MOCK) {
      process.exit(1);
    }
  }

  // Create MCP server
  const server = createServer();
  console.error("[Startup] MCP server created");

  // Create stdio transport
  const transport = new StdioServerTransport();
  console.error("[Startup] Transport: stdio");

  // Handle graceful shutdown
  const shutdown = async () => {
    console.error("[Shutdown] Graceful shutdown initiated...");
    await closeDatabase();
    console.error("[Shutdown] Complete");
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  // Connect and run
  try {
    await server.connect(transport);
    console.error("[Startup] Server connected and ready");
    console.error("=".repeat(50));
  } catch (error) {
    console.error("[Startup] Failed to connect:", error);
    await closeDatabase();
    process.exit(1);
  }
}

// Run the server
main().catch((error) => {
  console.error("[Fatal] Unhandled error:", error);
  process.exit(1);
});
