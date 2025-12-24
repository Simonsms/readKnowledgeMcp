/**
 * Response formatting utilities
 */
import { KnowledgeEntry, PaginatedResponse } from "../types.js";
import { CHARACTER_LIMIT } from "../constants.js";

/**
 * Format a single knowledge entry as Markdown
 */
export function formatKnowledgeMarkdown(entry: KnowledgeEntry): string {
  const lines: string[] = [
    `# ${entry.title}`,
    "",
    `**ID**: ${entry.id}`,
    `**Category**: ${entry.category || "Uncategorized"}`,
    `**Created**: ${entry.created_at.toISOString().split('T')[0]}`,
    `**Updated**: ${entry.updated_at.toISOString().split('T')[0]}`,
    "",
    "---",
    "",
    entry.content
  ];

  if (entry.metadata) {
    lines.push("", "---", "", "**Metadata**:", "```json", JSON.stringify(entry.metadata, null, 2), "```");
  }

  return lines.join("\n");
}

/**
 * Format paginated knowledge list as Markdown
 */
export function formatKnowledgeListMarkdown(
  response: PaginatedResponse<KnowledgeEntry>,
  query?: string
): string {
  const lines: string[] = [];

  if (query) {
    lines.push(`# Search Results: "${query}"`, "");
  } else {
    lines.push("# Knowledge Base Entries", "");
  }

  lines.push(`Found ${response.total} entries (showing ${response.count})`, "");

  for (const entry of response.items) {
    lines.push(`## ${entry.title}`);
    lines.push(`- **ID**: ${entry.id}`);
    lines.push(`- **Category**: ${entry.category || "Uncategorized"}`);
    lines.push(`- **Preview**: ${entry.content.substring(0, 150)}...`);
    lines.push("");
  }

  if (response.has_more) {
    lines.push("---", `*More results available. Use offset=${response.next_offset} to see more.*`);
  }

  return lines.join("\n");
}

/**
 * Truncate response if it exceeds character limit
 */
export function truncateResponse(content: string, limit: number = CHARACTER_LIMIT): {
  content: string;
  truncated: boolean;
} {
  if (content.length <= limit) {
    return { content, truncated: false };
  }

  const truncatedContent = content.substring(0, limit);
  const lastNewline = truncatedContent.lastIndexOf("\n");
  const cleanContent = lastNewline > limit * 0.8 
    ? truncatedContent.substring(0, lastNewline) 
    : truncatedContent;

  return {
    content: cleanContent + "\n\n---\n*[Response truncated due to length]*",
    truncated: true
  };
}
