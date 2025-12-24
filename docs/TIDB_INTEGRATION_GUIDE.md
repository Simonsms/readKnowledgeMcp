# TiDB 知识库接入指南

本文档描述如何将 MCP Server 从 Mock 模式切换到真实 TiDB 数据库。

## 目录

1. [前置条件](#前置条件)
2. [数据库准备](#数据库准备)
3. [配置修改](#配置修改)
4. [数据迁移](#数据迁移)
5. [向量搜索配置](#向量搜索配置)
6. [验证与测试](#验证与测试)
7. [故障排除](#故障排除)

---

## 前置条件

### 环境要求

| 组件 | 版本要求 | 说明 |
|------|----------|------|
| TiDB | >= 7.1 | 需要向量搜索功能时建议 7.5+ |
| Node.js | >= 18 | 运行 MCP Server |
| npm | >= 8 | 包管理 |

### 网络要求

- MCP Server 能够访问 TiDB 数据库端口（默认 4000）
- 如果是云端 TiDB，确保防火墙规则允许连接

---

## 数据库准备

### 1. 创建数据库

```sql
-- 连接到 TiDB
mysql -h <TIDB_HOST> -P 4000 -u root -p

-- 创建数据库
CREATE DATABASE IF NOT EXISTS knowledge_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE knowledge_db;
```

### 2. 创建知识库表

```sql
-- 基础知识库表
CREATE TABLE knowledge_base (
  id VARCHAR(36) PRIMARY KEY COMMENT '知识条目ID，建议使用UUID',
  title VARCHAR(255) NOT NULL COMMENT '标题',
  content TEXT NOT NULL COMMENT '内容（支持Markdown）',
  category VARCHAR(100) COMMENT '分类',
  metadata JSON COMMENT '元数据（作者、标签等）',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  
  -- 索引
  INDEX idx_category (category),
  INDEX idx_created_at (created_at),
  FULLTEXT INDEX idx_content (title, content) -- 全文索引，提升搜索性能
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### 3. 创建向量表（可选，用于向量搜索）

```sql
-- 向量嵌入表（TiDB 7.5+）
-- 如果你的 TiDB 版本支持 VECTOR 类型
CREATE TABLE knowledge_embeddings (
  id VARCHAR(36) PRIMARY KEY COMMENT '知识条目ID，与knowledge_base关联',
  embedding VECTOR(1536) COMMENT '向量嵌入（OpenAI ada-002 维度）',
  model VARCHAR(50) DEFAULT 'text-embedding-ada-002' COMMENT '嵌入模型',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  FOREIGN KEY (id) REFERENCES knowledge_base(id) ON DELETE CASCADE
);

-- 创建向量索引（HNSW 算法）
CREATE VECTOR INDEX idx_embedding ON knowledge_embeddings(embedding) 
  USING HNSW 
  WITH (M=16, ef_construction=64);
```

### 4. 创建数据库用户（推荐）

```sql
-- 创建专用用户（生产环境推荐）
CREATE USER 'mcp_user'@'%' IDENTIFIED BY 'your_secure_password';

-- 授权
GRANT SELECT ON knowledge_db.* TO 'mcp_user'@'%';

-- 如果需要写入权限
-- GRANT SELECT, INSERT, UPDATE, DELETE ON knowledge_db.* TO 'mcp_user'@'%';

FLUSH PRIVILEGES;
```

---

## 配置修改

### 1. 修改环境变量

编辑项目根目录的 `.env` 文件：

```env
# ===== 切换到数据库模式 =====
USE_MOCK=false

# ===== TiDB 连接配置 =====
TIDB_HOST=your-tidb-host.com    # TiDB 服务器地址
TIDB_PORT=4000                   # TiDB 端口（默认4000）
TIDB_USER=mcp_user               # 数据库用户
TIDB_PASSWORD=your_secure_password  # 数据库密码
TIDB_DATABASE=knowledge_db       # 数据库名

# ===== 可选配置 =====
# TIDB_SSL=true                  # 启用 SSL（云端 TiDB 推荐）
# TIDB_CONNECTION_LIMIT=10       # 连接池大小
```

### 2. TiDB Cloud 配置示例

如果使用 TiDB Cloud：

```env
USE_MOCK=false
TIDB_HOST=gateway01.us-east-1.prod.aws.tidbcloud.com
TIDB_PORT=4000
TIDB_USER=your_cloud_user
TIDB_PASSWORD=your_cloud_password
TIDB_DATABASE=knowledge_db
```

### 3. MCP 客户端配置更新

更新 `~/.snow/mcp-config.json`（或 Claude Desktop 配置）：

```json
{
  "mcpServers": {
    "tidb-rag": {
      "command": "node",
      "args": [
        "E:\\code\\mcp_test\\readKnowledgeMcp\\dist\\index.js"
      ],
      "env": {
        "USE_MOCK": "false",
        "TIDB_HOST": "your-tidb-host.com",
        "TIDB_PORT": "4000",
        "TIDB_USER": "mcp_user",
        "TIDB_PASSWORD": "your_secure_password",
        "TIDB_DATABASE": "knowledge_db"
      }
    }
  }
}
```

---

## 数据迁移

### 方式 1：SQL 直接插入

```sql
USE knowledge_db;

INSERT INTO knowledge_base (id, title, content, category, metadata) VALUES
('kb-001', 'MCP 协议简介', 'Model Context Protocol (MCP) 是一个开放协议...', '技术文档', '{"author": "system", "tags": ["MCP", "协议"]}'),
('kb-002', 'TiDB 向量搜索', 'TiDB 支持向量数据类型...', '数据库', '{"author": "system", "tags": ["TiDB", "向量"]}');
```

### 方式 2：从 CSV 导入

```sql
-- 准备 CSV 文件格式：id,title,content,category,metadata
LOAD DATA LOCAL INFILE '/path/to/knowledge_data.csv'
INTO TABLE knowledge_base
FIELDS TERMINATED BY ','
ENCLOSED BY '"'
LINES TERMINATED BY '\n'
IGNORE 1 ROWS
(id, title, content, category, @metadata)
SET metadata = JSON_EXTRACT(@metadata, '$');
```

### 方式 3：编程方式导入

创建 `scripts/import-data.ts`：

```typescript
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

interface KnowledgeEntry {
  id: string;
  title: string;
  content: string;
  category: string;
  metadata?: Record<string, unknown>;
}

async function importData(entries: KnowledgeEntry[]) {
  const connection = await mysql.createConnection({
    host: process.env.TIDB_HOST,
    port: parseInt(process.env.TIDB_PORT || '4000'),
    user: process.env.TIDB_USER,
    password: process.env.TIDB_PASSWORD,
    database: process.env.TIDB_DATABASE
  });

  try {
    for (const entry of entries) {
      await connection.execute(
        `INSERT INTO knowledge_base (id, title, content, category, metadata) 
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE 
           title = VALUES(title),
           content = VALUES(content),
           category = VALUES(category),
           metadata = VALUES(metadata)`,
        [
          entry.id,
          entry.title,
          entry.content,
          entry.category,
          JSON.stringify(entry.metadata || {})
        ]
      );
      console.log(`Imported: ${entry.id} - ${entry.title}`);
    }
    console.log(`Successfully imported ${entries.length} entries`);
  } finally {
    await connection.end();
  }
}

// 示例数据
const sampleData: KnowledgeEntry[] = [
  {
    id: 'kb-001',
    title: '示例知识条目',
    content: '这是示例内容...',
    category: '示例分类',
    metadata: { author: 'admin', version: '1.0' }
  }
  // 添加更多数据...
];

importData(sampleData).catch(console.error);
```

运行导入脚本：

```bash
npx tsx scripts/import-data.ts
```

---

## 向量搜索配置

### 1. 生成向量嵌入

你需要使用嵌入模型（如 OpenAI ada-002）将文本转换为向量：

```typescript
// scripts/generate-embeddings.ts
import OpenAI from 'openai';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

async function generateEmbeddings() {
  const connection = await mysql.createConnection({
    host: process.env.TIDB_HOST,
    port: parseInt(process.env.TIDB_PORT || '4000'),
    user: process.env.TIDB_USER,
    password: process.env.TIDB_PASSWORD,
    database: process.env.TIDB_DATABASE
  });

  try {
    // 获取所有知识条目
    const [rows] = await connection.execute(
      'SELECT id, title, content FROM knowledge_base'
    );

    for (const row of rows as any[]) {
      // 生成嵌入
      const response = await openai.embeddings.create({
        model: 'text-embedding-ada-002',
        input: `${row.title}\n\n${row.content}`
      });

      const embedding = response.data[0].embedding;

      // 存储嵌入
      await connection.execute(
        `INSERT INTO knowledge_embeddings (id, embedding) 
         VALUES (?, ?)
         ON DUPLICATE KEY UPDATE embedding = VALUES(embedding)`,
        [row.id, JSON.stringify(embedding)]
      );

      console.log(`Generated embedding for: ${row.id}`);
    }
  } finally {
    await connection.end();
  }
}

generateEmbeddings().catch(console.error);
```

### 2. 修改 database.ts 支持向量搜索

更新 `src/services/database.ts` 中的向量搜索实现：

```typescript
/**
 * Vector similarity search (TiDB implementation)
 */
export async function vectorSearch(
  embedding: number[],
  topK: number = 10,
  threshold: number = 0.7
): Promise<SearchResult[]> {
  if (USE_MOCK) {
    // Mock 模式下返回提示信息
    return [];
  }

  if (!pool) throw new Error("Database not initialized");

  // TiDB 向量搜索 SQL
  const query = `
    SELECT 
      k.id, k.title, k.content, k.category, k.metadata,
      k.created_at, k.updated_at,
      1 - VEC_COSINE_DISTANCE(e.embedding, ?) as similarity
    FROM knowledge_base k
    JOIN knowledge_embeddings e ON k.id = e.id
    WHERE 1 - VEC_COSINE_DISTANCE(e.embedding, ?) >= ?
    ORDER BY similarity DESC
    LIMIT ?
  `;

  const embeddingStr = JSON.stringify(embedding);
  const [rows] = await pool.query(query, [embeddingStr, embeddingStr, threshold, topK]);
  
  return (rows as any[]).map(row => ({
    ...row,
    relevance_score: row.similarity
  }));
}
```

### 3. 更新 tidb_vector_search 工具

修改 `src/tools/search.ts`：

```typescript
// 替换占位符实现为真实实现
server.registerTool(
  "tidb_vector_search",
  {
    // ... 保持原有配置
  },
  async (params: VectorSearchInput) => {
    try {
      const results = await vectorSearch(
        params.embedding,
        params.top_k,
        params.threshold
      );

      if (results.length === 0) {
        return {
          content: [{
            type: "text",
            text: "No similar knowledge entries found above the threshold."
          }]
        };
      }

      // 格式化输出
      let textContent: string;
      if (params.response_format === "json") {
        textContent = JSON.stringify(results, null, 2);
      } else {
        const lines = ["# Vector Search Results", ""];
        for (const r of results) {
          lines.push(`## ${r.title} (${(r.relevance_score! * 100).toFixed(1)}% match)`);
          lines.push(`- **ID**: ${r.id}`);
          lines.push(`- **Category**: ${r.category || "Uncategorized"}`);
          lines.push("");
        }
        textContent = lines.join("\n");
      }

      return {
        content: [{ type: "text", text: textContent }],
        structuredContent: results
      };
    } catch (error) {
      return {
        isError: true,
        content: [{
          type: "text",
          text: `Error in vector search: ${error instanceof Error ? error.message : String(error)}`
        }]
      };
    }
  }
);
```

---

## 验证与测试

### 1. 测试数据库连接

```bash
# 重新构建
npm run build

# 启动服务器（应该连接到 TiDB）
npm start
```

预期输出：
```
==================================================
tidb-rag-mcp-server v1.0.0
==================================================
Mode: DATABASE (connecting to TiDB)
[Database] Connected to TiDB at your-tidb-host.com:4000
[Tools] Registered: tidb_list_knowledge, tidb_get_knowledge, tidb_search_knowledge, tidb_vector_search
[Startup] MCP server created
[Startup] Transport: stdio
[Startup] Server connected and ready
==================================================
```

### 2. 使用 MCP Inspector 测试

```bash
npx @modelcontextprotocol/inspector node dist/index.js
```

测试用例：
1. 调用 `tidb_list_knowledge` - 应返回数据库中的知识条目
2. 调用 `tidb_get_knowledge` - 传入有效 ID，应返回详情
3. 调用 `tidb_search_knowledge` - 搜索关键词，应返回匹配结果

### 3. 通过 AI 助手测试

重启 Snow CLI 或 Claude Desktop，然后：

```
列出知识库中的内容
```

```
搜索知识库中关于 XXX 的内容
```

---

## 故障排除

### 常见问题

#### 1. 连接失败

**错误**: `ECONNREFUSED` 或 `Connection timeout`

**解决方案**:
- 检查 TiDB 服务器是否运行
- 检查 IP/端口是否正确
- 检查防火墙规则
- 检查用户名密码

```bash
# 测试连接
mysql -h <TIDB_HOST> -P 4000 -u <TIDB_USER> -p
```

#### 2. 权限错误

**错误**: `Access denied for user`

**解决方案**:
```sql
-- 检查用户权限
SHOW GRANTS FOR 'mcp_user'@'%';

-- 重新授权
GRANT SELECT ON knowledge_db.* TO 'mcp_user'@'%';
FLUSH PRIVILEGES;
```

#### 3. 表不存在

**错误**: `Table 'knowledge_db.knowledge_base' doesn't exist`

**解决方案**:
- 确认数据库已创建
- 运行建表 SQL
- 检查 `TIDB_DATABASE` 配置是否正确

#### 4. 向量搜索不工作

**错误**: `Unknown column type VECTOR`

**解决方案**:
- 确认 TiDB 版本 >= 7.5
- 检查是否启用了向量扩展
- 暂时禁用向量搜索功能，使用关键词搜索

#### 5. 字符编码问题

**错误**: 中文显示乱码

**解决方案**:
```sql
-- 检查数据库编码
SHOW VARIABLES LIKE 'character_set_%';

-- 修改表编码
ALTER TABLE knowledge_base CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

---

## 性能优化建议

### 1. 索引优化

```sql
-- 检查查询性能
EXPLAIN SELECT * FROM knowledge_base WHERE title LIKE '%关键词%';

-- 添加必要索引
CREATE INDEX idx_title ON knowledge_base(title);
```

### 2. 连接池配置

在 `.env` 中调整：

```env
TIDB_CONNECTION_LIMIT=20    # 增加连接数
TIDB_QUEUE_LIMIT=100        # 请求队列大小
```

### 3. 查询缓存

考虑在应用层添加缓存（如 Redis）以减少数据库查询。

---

## 联系与支持

如有问题，请：
1. 查看项目 README.md
2. 检查 TiDB 官方文档：https://docs.pingcap.com/
3. 提交 Issue 到项目仓库

---

*文档版本: 1.0*
*最后更新: 2025-12*
