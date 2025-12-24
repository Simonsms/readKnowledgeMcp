/**
 * Database service for TiDB RAG MCP Server
 * Supports both Mock mode and real TiDB connection
 */
import mysql, { Pool, PoolOptions } from "mysql2/promise";
import { KnowledgeEntry, PaginatedResponse, DatabaseConfig } from "../types.js";
import { USE_MOCK, DEFAULT_TIDB_PORT, CONNECTION_TIMEOUT } from "../constants.js";
import { MOCK_KNOWLEDGE_DATA, getMockCategories } from "./mock-data.js";

// Database connection pool (lazy initialized)
let pool: Pool | null = null;

/**
 * Get database configuration from environment variables
 */
function getDbConfig(): DatabaseConfig {
  return {
    host: process.env.TIDB_HOST || "localhost",
    port: parseInt(process.env.TIDB_PORT || String(DEFAULT_TIDB_PORT)),
    user: process.env.TIDB_USER || "root",
    password: process.env.TIDB_PASSWORD || "",
    database: process.env.TIDB_DATABASE || "knowledge_db"
  };
}

/**
 * Initialize database connection pool
 */
export async function initDatabase(): Promise<void> {
  if (USE_MOCK) {
    console.error("[Database] Running in MOCK mode - no database connection required");
    return;
  }

  const config = getDbConfig();
  const poolOptions: PoolOptions = {
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
    database: config.database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    connectTimeout: CONNECTION_TIMEOUT
  };

  try {
    pool = mysql.createPool(poolOptions);
    // Test connection
    const connection = await pool.getConnection();
    console.error(`[Database] Connected to TiDB at ${config.host}:${config.port}`);
    connection.release();
  } catch (error) {
    console.error("[Database] Failed to connect:", error);
    throw error;
  }
}

/**
 * Close database connection pool
 */
export async function closeDatabase(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
    console.error("[Database] Connection pool closed");
  }
}

/**
 * List knowledge entries with pagination
 */
export async function listKnowledge(
  limit: number,
  offset: number,
  category?: string
): Promise<PaginatedResponse<KnowledgeEntry>> {
  if (USE_MOCK) {
    return listKnowledgeMock(limit, offset, category);
  }
  return listKnowledgeDb(limit, offset, category);
}

// Mock implementation
function listKnowledgeMock(
  limit: number,
  offset: number,
  category?: string
): PaginatedResponse<KnowledgeEntry> {
  let filtered = MOCK_KNOWLEDGE_DATA;
  
  if (category) {
    filtered = filtered.filter(k => k.category === category);
  }
  
  const total = filtered.length;
  const items = filtered.slice(offset, offset + limit);
  
  return {
    total,
    count: items.length,
    offset,
    items,
    has_more: offset + items.length < total,
    next_offset: offset + items.length < total ? offset + items.length : undefined
  };
}

// Database implementation
async function listKnowledgeDb(
  limit: number,
  offset: number,
  category?: string
): Promise<PaginatedResponse<KnowledgeEntry>> {
  if (!pool) throw new Error("Database not initialized");

  let countQuery = "SELECT COUNT(*) as total FROM knowledge_base";
  let dataQuery = "SELECT * FROM knowledge_base";
  const params: (string | number)[] = [];

  if (category) {
    countQuery += " WHERE category = ?";
    dataQuery += " WHERE category = ?";
    params.push(category);
  }

  dataQuery += " ORDER BY created_at DESC LIMIT ? OFFSET ?";

  const [countResult] = await pool.query(countQuery, category ? [category] : []);
  const total = (countResult as any)[0].total;

  const [rows] = await pool.query(dataQuery, [...params, limit, offset]);
  const items = rows as KnowledgeEntry[];

  return {
    total,
    count: items.length,
    offset,
    items,
    has_more: offset + items.length < total,
    next_offset: offset + items.length < total ? offset + items.length : undefined
  };
}

/**
 * Get single knowledge entry by ID
 */
export async function getKnowledge(id: string): Promise<KnowledgeEntry | null> {
  if (USE_MOCK) {
    return MOCK_KNOWLEDGE_DATA.find(k => k.id === id) || null;
  }

  if (!pool) throw new Error("Database not initialized");
  
  const [rows] = await pool.query(
    "SELECT * FROM knowledge_base WHERE id = ?",
    [id]
  );
  const results = rows as KnowledgeEntry[];
  return results.length > 0 ? results[0] : null;
}

/**
 * Search knowledge entries by keyword
 */
export async function searchKnowledge(
  query: string,
  limit: number,
  offset: number,
  category?: string
): Promise<PaginatedResponse<KnowledgeEntry>> {
  if (USE_MOCK) {
    return searchKnowledgeMock(query, limit, offset, category);
  }
  return searchKnowledgeDb(query, limit, offset, category);
}

// Mock search implementation
function searchKnowledgeMock(
  query: string,
  limit: number,
  offset: number,
  category?: string
): PaginatedResponse<KnowledgeEntry> {
  const lowerQuery = query.toLowerCase();
  
  let filtered = MOCK_KNOWLEDGE_DATA.filter(k => 
    k.title.toLowerCase().includes(lowerQuery) ||
    k.content.toLowerCase().includes(lowerQuery)
  );
  
  if (category) {
    filtered = filtered.filter(k => k.category === category);
  }
  
  const total = filtered.length;
  const items = filtered.slice(offset, offset + limit);
  
  return {
    total,
    count: items.length,
    offset,
    items,
    has_more: offset + items.length < total,
    next_offset: offset + items.length < total ? offset + items.length : undefined
  };
}

// Database search implementation
async function searchKnowledgeDb(
  query: string,
  limit: number,
  offset: number,
  category?: string
): Promise<PaginatedResponse<KnowledgeEntry>> {
  if (!pool) throw new Error("Database not initialized");

  const searchPattern = `%${query}%`;
  let whereClause = "(title LIKE ? OR content LIKE ?)";
  const countParams: (string | number)[] = [searchPattern, searchPattern];
  const dataParams: (string | number)[] = [searchPattern, searchPattern];

  if (category) {
    whereClause += " AND category = ?";
    countParams.push(category);
    dataParams.push(category);
  }

  const countQuery = `SELECT COUNT(*) as total FROM knowledge_base WHERE ${whereClause}`;
  const dataQuery = `SELECT * FROM knowledge_base WHERE ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`;

  const [countResult] = await pool.query(countQuery, countParams);
  const total = (countResult as any)[0].total;

  dataParams.push(limit, offset);
  const [rows] = await pool.query(dataQuery, dataParams);
  const items = rows as KnowledgeEntry[];

  return {
    total,
    count: items.length,
    offset,
    items,
    has_more: offset + items.length < total,
    next_offset: offset + items.length < total ? offset + items.length : undefined
  };
}

/**
 * Get all available categories
 */
export async function getCategories(): Promise<string[]> {
  if (USE_MOCK) {
    return getMockCategories();
  }

  if (!pool) throw new Error("Database not initialized");
  
  const [rows] = await pool.query(
    "SELECT DISTINCT category FROM knowledge_base WHERE category IS NOT NULL"
  );
  return (rows as { category: string }[]).map(r => r.category);
}
