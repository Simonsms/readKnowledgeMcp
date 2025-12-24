/**
 * Knowledge base MCP tools implementation
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  ListKnowledgeSchema,
  GetKnowledgeSchema,
  type ListKnowledgeInput,
  type GetKnowledgeInput,
} from "../schemas/index.js";
import { listKnowledge, getKnowledge } from "../services/database.js";
import {
  formatKnowledgeMarkdown,
  formatKnowledgeListMarkdown,
  truncateResponse,
} from "../utils/format.js";

/**
 * Register knowledge base tools with the MCP server
 */
export function registerKnowledgeTools(server: McpServer): void {
  // Tool: tidb_list_knowledge
  server.registerTool(
    "tidb_list_knowledge",
    {
      title: "List Knowledge Entries",
      description: `List knowledge entries from TiDB RAG knowledge base with pagination.

This tool retrieves knowledge entries from the database, supporting filtering by category and pagination.

Args:
  - limit (number): Maximum results to return, 1-100 (default: 20)
  - offset (number): Number of results to skip for pagination (default: 0)
  - category (string, optional): Filter by category
  - response_format ('markdown' | 'json'): Output format (default: 'markdown')

Returns:
  For JSON format:
  {
    "total": number,           // Total entries matching criteria
    "count": number,           // Entries in this response
    "offset": number,          // Current pagination offset
    "items": [...],            // Array of knowledge entries
    "has_more": boolean,       // Whether more results exist
    "next_offset": number      // Offset for next page (if has_more)
  }

Examples:
  - List first 10 entries: { "limit": 10 }
  - Filter by category: { "category": "技术文档", "limit": 20 }
  - Paginate: { "limit": 20, "offset": 20 }`,
      inputSchema: ListKnowledgeSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (params: ListKnowledgeInput) => {
      try {
        const result = await listKnowledge(
          params.limit,
          params.offset,
          params.category
        );

        if (result.items.length === 0) {
          return {
            content: [
              {
                type: "text" as const,
                text: params.category
                  ? `No knowledge entries found in category "${params.category}"`
                  : "No knowledge entries found",
              },
            ],
          };
        }

        let textContent: string;
        if (params.response_format === "json") {
          textContent = JSON.stringify(result, null, 2);
        } else {
          textContent = formatKnowledgeListMarkdown(result);
        }

        const { content } = truncateResponse(textContent);

        return {
          content: [{ type: "text" as const, text: content }],
        };
      } catch (error) {
        return {
          isError: true,
          content: [
            {
              type: "text" as const,
              text: `Error listing knowledge: ${
                error instanceof Error ? error.message : String(error)
              }`,
            },
          ],
        };
      }
    }
  );

  // Tool: tidb_get_knowledge
  server.registerTool(
    "tidb_get_knowledge",
    {
      title: "Get Knowledge Entry",
      description: `Get a single knowledge entry by ID from TiDB RAG knowledge base.

This tool retrieves the full content of a specific knowledge entry.

Args:
  - id (string): Knowledge entry ID (e.g., "kb-001")
  - response_format ('markdown' | 'json'): Output format (default: 'markdown')

Returns:
  For JSON format:
  {
    "id": string,
    "title": string,
    "content": string,
    "category": string | null,
    "metadata": object | null,
    "created_at": string,
    "updated_at": string
  }

Examples:
  - Get by ID: { "id": "kb-001" }
  - Get as JSON: { "id": "kb-001", "response_format": "json" }`,
      inputSchema: GetKnowledgeSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (params: GetKnowledgeInput) => {
      try {
        const result = await getKnowledge(params.id);

        if (!result) {
          return {
            isError: true,
            content: [
              {
                type: "text" as const,
                text: `Knowledge entry not found with ID: ${params.id}`,
              },
            ],
          };
        }

        let textContent: string;
        if (params.response_format === "json") {
          textContent = JSON.stringify(result, null, 2);
        } else {
          textContent = formatKnowledgeMarkdown(result);
        }

        const { content } = truncateResponse(textContent);

        return {
          content: [{ type: "text" as const, text: content }],
        };
      } catch (error) {
        return {
          isError: true,
          content: [
            {
              type: "text" as const,
              text: `Error getting knowledge: ${
                error instanceof Error ? error.message : String(error)
              }`,
            },
          ],
        };
      }
    }
  );
}
