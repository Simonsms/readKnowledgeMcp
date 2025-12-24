/**
 * Search MCP tools implementation
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  SearchKnowledgeSchema,
  VectorSearchSchema,
  type SearchKnowledgeInput,
  type VectorSearchInput,
} from "../schemas/index.js";
import { searchKnowledge } from "../services/database.js";
import {
  formatKnowledgeListMarkdown,
  truncateResponse,
} from "../utils/format.js";

/**
 * Register search tools with the MCP server
 */
export function registerSearchTools(server: McpServer): void {
  // Tool: tidb_search_knowledge
  server.registerTool(
    "tidb_search_knowledge",
    {
      title: "Search Knowledge",
      description: `Search knowledge entries by keyword in TiDB RAG knowledge base.

This tool searches for knowledge entries matching a query string in title or content.

Args:
  - query (string): Search query string (1-500 characters)
  - limit (number): Maximum results to return, 1-100 (default: 20)
  - offset (number): Number of results to skip for pagination (default: 0)
  - category (string, optional): Filter by category
  - response_format ('markdown' | 'json'): Output format (default: 'markdown')

Returns:
  For JSON format:
  {
    "total": number,           // Total matching entries
    "count": number,           // Entries in this response
    "offset": number,          // Current pagination offset
    "items": [...],            // Array of matching knowledge entries
    "has_more": boolean,       // Whether more results exist
    "next_offset": number      // Offset for next page (if has_more)
  }

Examples:
  - Simple search: { "query": "MCP" }
  - Search with category filter: { "query": "向量", "category": "数据库" }
  - Paginated search: { "query": "RAG", "limit": 10, "offset": 10 }`,
      inputSchema: SearchKnowledgeSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (params: SearchKnowledgeInput) => {
      try {
        const result = await searchKnowledge(
          params.query,
          params.limit,
          params.offset,
          params.category
        );

        if (result.items.length === 0) {
          return {
            content: [
              {
                type: "text" as const,
                text: `No knowledge entries found matching "${params.query}"${
                  params.category ? ` in category "${params.category}"` : ""
                }`,
              },
            ],
          };
        }

        let textContent: string;
        if (params.response_format === "json") {
          textContent = JSON.stringify(result, null, 2);
        } else {
          textContent = formatKnowledgeListMarkdown(result, params.query);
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
              text: `Error searching knowledge: ${
                error instanceof Error ? error.message : String(error)
              }`,
            },
          ],
        };
      }
    }
  );

  // Tool: tidb_vector_search (placeholder for future TiDB vector search)
  server.registerTool(
    "tidb_vector_search",
    {
      title: "Vector Similarity Search",
      description: `Search knowledge entries by vector similarity in TiDB (requires vector embeddings).

NOTE: This is a placeholder for future TiDB vector search functionality.
Currently returns a not-implemented message.

Args:
  - embedding (number[]): Query embedding vector
  - top_k (number): Number of similar results to return, 1-100 (default: 10)
  - threshold (number): Minimum similarity threshold, 0-1 (default: 0.7)
  - response_format ('markdown' | 'json'): Output format (default: 'markdown')

Returns:
  Vector search results with similarity scores.`,
      inputSchema: VectorSearchSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (params: VectorSearchInput) => {
      // Placeholder implementation - vector search not yet implemented
      return {
        content: [
          {
            type: "text" as const,
            text: `Vector search is not yet implemented.

This feature requires:
1. TiDB with vector extension enabled
2. Knowledge entries with embedding vectors
3. Vector index created on the embedding column

To use this feature in the future:
- Ensure your TiDB instance supports VECTOR data type
- Store embeddings when inserting knowledge entries
- Call this tool with an embedding vector

Parameters received:
- Embedding dimensions: ${params.embedding.length}
- Top K: ${params.top_k}
- Threshold: ${params.threshold}`,
          },
        ],
      };
    }
  );
}
