# VCP Context Projection SDK

[![CI](https://github.com/DebtVC2022/vcp-context-projection/actions/workflows/ci.yml/badge.svg)](https://github.com/DebtVC2022/vcp-context-projection/actions/workflows/ci.yml)

VCP（Verifiable Context Projection）是一个面向编程 Agent 的进程内 TypeScript/Node SDK。它把“上下文压缩”处理成可验证、可恢复、可重放的非破坏式投影事务，而不是删除或覆盖宿主保存的原始历史。

> 许可提醒：本项目是 source-available，不是 OSI 定义的开源软件。默认许可仅允许 PolyForm Noncommercial 1.0.0 覆盖的用途；商业评估、生产使用或商业分发需要另行取得书面授权。

## v0.1.0 提供什么

- 确定性 JSON 规范编码、SHA-256 摘要和部署键控 Artifact ID。
- 独立 `ArtifactStore`，包括内存实现和本地内容寻址存储。
- RAW、保留完整来源身份的 R0 精确去重、R1 可恢复 Artifact 引用、R2 来源跨度提取。
- 约束优先的确定性预算求解器，无法安全满足预算时失败关闭。
- 原子输出 `ContextEnvelope`、`CompactionManifest` 和 `ProjectionSafetyCase`。
- 同进程共享事实的 MVCC `StateStore`，包括内存和 SQLite 实现。
- 声明式、不可弱化安全内核的多信任根 Ed25519 `PolicyPack`。
- SDK 签发的 `ProjectionAuthorization`、部署绑定组合证书，以及算子与关键扩展处理器版本认证。
- 本地哈希链审计、质量与净 token 效率分离评测。
- 投影、模型调度、完整响应分段和副作用许可之间的可验证回执链。
- 宿主注入的模型与检索适配器接口；SDK 不内置网络客户端。

## 不提供什么

- 不删除原始历史，不自动删除 Artifact。
- 不内置模型调用、向量数据库、HTTP 客户端或遥测上报。
- 不把生成式摘要当作权威事实；v0.1.0 不含内置 R3 生成算子。
- 不替宿主执行工具、副作用或跨进程协调。
- 不承诺任何场景都能达到 30% 净节省；这是通过质量门后才评估的商业假设。
- 不构成专利可实施性、FTO、合规或其他法律意见。

## 环境与安装

要求 Node.js 24 或更高版本。

```bash
npm install github:DebtVC2022/vcp-context-projection#v0.1.0
```

仓库开发：

```bash
npm ci
npm test
npm run example
```

## 最小使用方式

```ts
import {
  MemoryArtifactStore,
  ProjectionTransaction,
  authorizationClaims,
  canonicalDigest,
  identityChoice,
  offloadArtifact,
} from "vcp-context-projection";

const countTokens = (text: string) => Math.ceil(text.length / 4);
const artifactStore = new MemoryArtifactStore(
  new TextEncoder().encode("deployment-local-secret"),
);
// authorization 由 authorizeProjection(...) 在本地验证签名 PolicyPack、
// 完整组合与部署证书后签发；完整构造过程见 examples/basic.ts。
const claims = authorizationClaims(authorization);

// 构造 ContextUnit、RAW 候选与可验证压缩候选后：
const result = await new ProjectionTransaction().run({
  transactionId: "tx-1",
  snapshotHash: canonicalDigest("snapshot"),
  policyHash: claims.policyHash,
  combinationHash: claims.combinationHash,
  units,
  components,
  atomicGroups: [],
  dependencies: [],
  tokenBudget: { hard: 8_000 },
  inputTokens: 12_000,
  executionTokens: 0,
  artifactStore,
  knownCriticalExtensions: [],
  authorization,
});

if (result.status === "rejected") {
  throw new Error(`${result.code}: ${result.reason}`);
}

console.log(result.envelope, result.manifest, result.safetyCase);
```

完整可运行代码见 [`examples/basic.ts`](./examples/basic.ts)，API 与可信边界见 [`docs/api.md`](./docs/api.md)。

## 核心提交条件

```mermaid
flowchart LR
  A["原始历史 + MVCC 事实 + TokenBudget"] --> B["ContextUnit / AtomicGroup"]
  B --> C["冻结候选集"]
  C --> D["确定性约束求解"]
  D --> E["安全内核逐条验证"]
  E -->|"全部强制义务通过"| F["Envelope + Manifest + SafetyCase"]
  E -->|"失败"| G["同级替代或向 RAW 方向回退"]
  G --> D
  D -->|"不存在安全组合"| H["SafeCompactionUnavailable"]
```

用户自然语言指令的完整 `ContextUnit` 必须保持不变；事实必须有可验证出处；未解决冲突必须继续可见；Artifact 必须先落盘并通过完整性检查；未知关键扩展失败关闭。

## 文档

- [API 与可信边界](./docs/api.md)
- [冻结决策基线](./00-决策基线-v0.md)
- [产品需求规格](./01-产品需求规格.md)
- [系统架构](./02-系统架构.md)
- [协议与数据模型](./03-协议与数据模型.md)
- [投影安全案例与算子](./04-投影安全案例与算子.md)
- [多 Agent 状态与副作用边界](./05-多Agent状态与副作用边界.md)
- [认证与评测](./06-认证与评测.md)
- [验收标准与测试矩阵](./10-验收标准与测试矩阵.md)
- [风险登记与开放问题](./11-风险登记与开放问题.md)
- [JSON Schema](./schemas/vcp-protocol.schema.json)

## 安全、贡献与许可

- 安全报告方式见 [SECURITY.md](./SECURITY.md)。
- 贡献前请阅读 [CONTRIBUTING.md](./CONTRIBUTING.md)；代码贡献合并前必须完成项目维护者提供的 CLA。
- 默认许可为 [PolyForm Noncommercial License 1.0.0](./LICENSE)。
- 商业评估和商业授权边界见 [COMMERCIAL-LICENSE.md](./COMMERCIAL-LICENSE.md)。

Copyright and licensing are controlled by the repository owner and the terms shipped with each release.
