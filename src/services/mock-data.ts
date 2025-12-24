/**
 * Mock data for development and testing
 */
import { KnowledgeEntry } from "../types.js";

export const MOCK_KNOWLEDGE_DATA: KnowledgeEntry[] = [
  {
    id: "kb-001",
    title: "MCP 协议简介",
    content: `Model Context Protocol (MCP) 是一个开放协议，用于标准化 LLM 与外部服务的交互。

主要特点：
- 统一的工具调用接口
- 支持多种传输方式 (stdio, HTTP)
- 类型安全的 schema 定义
- 支持资源、提示和工具三种原语

MCP 使得 AI 应用能够安全地访问外部数据源和服务。`,
    category: "技术文档",
    metadata: { author: "system", version: "1.0", tags: ["MCP", "协议", "AI"] },
    created_at: new Date("2024-01-15"),
    updated_at: new Date("2024-01-15")
  },
  {
    id: "kb-002",
    title: "TiDB 向量搜索指南",
    content: `TiDB 支持向量数据类型和向量索引，可用于构建 RAG 应用。

关键概念：
- VECTOR 数据类型支持存储高维向量
- 支持余弦相似度、欧氏距离等度量
- 可创建向量索引加速搜索
- 与 SQL 无缝集成

示例：
CREATE TABLE docs (
  id INT PRIMARY KEY,
  content TEXT,
  embedding VECTOR(1536)
);`,
    category: "数据库",
    metadata: { author: "system", version: "1.0", tags: ["TiDB", "向量搜索", "数据库"] },
    created_at: new Date("2024-02-10"),
    updated_at: new Date("2024-03-05")
  },
  {
    id: "kb-003",
    title: "RAG 最佳实践",
    content: `检索增强生成 (RAG) 通过结合检索和生成来提高 LLM 回答质量。

最佳实践：
1. 文档分块：将长文档分成有意义的块
2. 嵌入选择：选择合适的嵌入模型
3. 检索优化：使用混合检索（关键词+向量）
4. 上下文管理：控制上下文窗口大小
5. 答案生成：引用来源，提高可信度

常见问题：
- 分块过大导致检索不精确
- 分块过小丢失上下文
- 嵌入模型与查询类型不匹配`,
    category: "AI",
    metadata: { author: "system", version: "1.0", tags: ["RAG", "检索", "生成"] },
    created_at: new Date("2024-03-01"),
    updated_at: new Date("2024-03-01")
  },
  {
    id: "kb-004",
    title: "TypeScript 类型系统进阶",
    content: `TypeScript 的高级类型系统特性。

条件类型：
type NonNullable<T> = T extends null | undefined ? never : T;

映射类型：
type Readonly<T> = { readonly [P in keyof T]: T[P] };

模板字面量类型：
type EventName<T extends string> = \`on\${Capitalize<T>}\`;

类型推断：
type ReturnType<T> = T extends (...args: any[]) => infer R ? R : never;`,
    category: "技术文档",
    metadata: { author: "system", version: "1.0", tags: ["TypeScript", "类型系统"] },
    created_at: new Date("2024-01-20"),
    updated_at: new Date("2024-01-20")
  },
  {
    id: "kb-005",
    title: "知识库系统架构设计",
    content: `企业级知识库系统的架构设计要点。

核心组件：
1. 文档处理层：解析、分块、向量化
2. 存储层：文档存储 + 向量数据库
3. 检索层：混合检索引擎
4. API 层：RESTful / GraphQL / MCP
5. 应用层：问答、搜索、推荐

性能优化：
- 向量索引选择 (HNSW, IVF)
- 缓存策略（热门查询缓存）
- 异步处理（文档入库）

安全考虑：
- 访问控制
- 数据加密
- 审计日志`,
    category: "架构设计",
    metadata: { author: "system", version: "1.0", tags: ["架构", "知识库", "设计"] },
    created_at: new Date("2024-02-25"),
    updated_at: new Date("2024-02-25")
  }
];

// Get all categories from mock data
export function getMockCategories(): string[] {
  const categories = new Set<string>();
  MOCK_KNOWLEDGE_DATA.forEach(entry => {
    if (entry.category) {
      categories.add(entry.category);
    }
  });
  return Array.from(categories);
}
