/**
 * MCP Tools registration entry point
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerKnowledgeTools } from "./knowledge.js";
import { registerSearchTools } from "./search.js";

/**
 * Register all MCP tools with the server
 */
export function registerAllTools(server: McpServer): void {
  registerKnowledgeTools(server);
  registerSearchTools(server);
  
  console.error("[Tools] Registered: tidb_list_knowledge, tidb_get_knowledge, tidb_search_knowledge, tidb_vector_search");
}
