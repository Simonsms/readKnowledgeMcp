/**
 * Type definitions for TiDB RAG MCP Server
 */

// Knowledge entry from database
export interface KnowledgeEntry {
  id: string;
  title: string;
  content: string;
  category: string | null;
  metadata: Record<string, unknown> | null;
  created_at: Date;
  updated_at: Date;
}

// Paginated response wrapper
export interface PaginatedResponse<T> {
  total: number;
  count: number;
  offset: number;
  items: T[];
  has_more: boolean;
  next_offset?: number;
}

// Response format enum
export enum ResponseFormat {
  MARKDOWN = "markdown",
  JSON = "json"
}

// Database configuration
export interface DatabaseConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
}

// Search result with relevance score
export interface SearchResult extends KnowledgeEntry {
  relevance_score?: number;
}
