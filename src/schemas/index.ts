/**
 * Zod validation schemas for MCP tools
 */
import { z } from "zod";

// Response format enum schema
export const ResponseFormatSchema = z.enum(["markdown", "json"]).default("markdown");

// Pagination schema (reusable)
export const PaginationSchema = z.object({
  limit: z.number()
    .int()
    .min(1)
    .max(100)
    .default(20)
    .describe("Maximum number of results to return (1-100)"),
  offset: z.number()
    .int()
    .min(0)
    .default(0)
    .describe("Number of results to skip for pagination")
});

// List knowledge input schema
export const ListKnowledgeSchema = PaginationSchema.extend({
  category: z.string()
    .optional()
    .describe("Filter by category"),
  response_format: ResponseFormatSchema
    .describe("Output format: 'markdown' for human-readable or 'json' for machine-readable")
}).strict();

// Get knowledge by ID schema
export const GetKnowledgeSchema = z.object({
  id: z.string()
    .min(1)
    .describe("Knowledge entry ID"),
  response_format: ResponseFormatSchema
    .describe("Output format: 'markdown' for human-readable or 'json' for machine-readable")
}).strict();

// Search knowledge schema
export const SearchKnowledgeSchema = PaginationSchema.extend({
  query: z.string()
    .min(1)
    .max(500)
    .describe("Search query string"),
  category: z.string()
    .optional()
    .describe("Filter by category"),
  response_format: ResponseFormatSchema
    .describe("Output format: 'markdown' for human-readable or 'json' for machine-readable")
}).strict();

// Vector search schema (for future TiDB vector search)
export const VectorSearchSchema = z.object({
  embedding: z.array(z.number())
    .min(1)
    .describe("Query embedding vector"),
  top_k: z.number()
    .int()
    .min(1)
    .max(100)
    .default(10)
    .describe("Number of similar results to return"),
  threshold: z.number()
    .min(0)
    .max(1)
    .default(0.7)
    .describe("Minimum similarity threshold (0-1)"),
  response_format: ResponseFormatSchema
    .describe("Output format")
}).strict();

// Type exports from schemas
export type ListKnowledgeInput = z.infer<typeof ListKnowledgeSchema>;
export type GetKnowledgeInput = z.infer<typeof GetKnowledgeSchema>;
export type SearchKnowledgeInput = z.infer<typeof SearchKnowledgeSchema>;
export type VectorSearchInput = z.infer<typeof VectorSearchSchema>;
