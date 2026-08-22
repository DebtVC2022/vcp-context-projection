---
title: "VCP MVP 范围与实施计划"
version: "v1.0"
status: "planned"
updated: "2026-08-22"
doc_role: "dev-handoff"
doc_authority: "preferred"
doc_confidentiality: "confidential-before-patent-decision"
tags:
  - topic/vcp
  - delivery/mvp
---

# VCP MVP 范围与实施计划

## 1. MVP 定义

MVP 是一个可在单一 Node 进程中嵌入编程 Agent 的 TypeScript SDK。它能将冻结的会话与状态快照投影到给定 TokenBudget，并为成功结果生成可机验三件套。MVP 不要求对外发布，也不要求获得专利。

## 2. MVP 必须交付

- @vcp/protocol：对象类型、JSON Schema、规范编码和摘要。
- @vcp/safety-kernel：权威、污点、义务编译和证明验证。
- @vcp/projection：R0、R1、受限 R2、候选冻结、确定性求解与渲染。
- @vcp/coordination：单进程 StateCoordinator、MVCC 与 ConflictUnit。
- @vcp/stores-memory：内存 StateStore、ArtifactStore、AuditStore。
- @vcp/stores-sqlite：SQLite StateStore 与 AuditStore。
- @vcp/artifacts-local-cas：本地内容寻址 ArtifactStore。
- @vcp/adapter-types：Model、Retrieval、Token、Action、Resource 接口。
- @vcp/certification：组合哈希、重放、质量和效率报告。
- @vcp/testkit：故障注入、确定性环境和测试向量。

R3 在 MVP 中只提供受控接口和测试替身；是否接入真实摘要模型由认证结果决定。

## 3. MVP 明确不做

- 跨进程协调和分布式锁。
- 云端控制面、遥测服务和在线许可证服务器。
- 自动执行工具。
- 自动删除 Artifact。
- 通用向量数据库。
- 第二语言 SDK。
- 面向终端用户的独立 UI。
- 生产级 R3 默认启用。
- GitHub 公布和外部贡献。

## 4. 工作分解

### M0：协议冻结

| 任务 | 需求 ID | 输出 | 完成定义 |
|---|---|---|---|
| 定义核心 Schema | VCP-PROT-001、VCP-CORE-007 | JSON Schema 与规范编码规范 | 跨运行字节一致测试通过 |
| 定义三件套 | VCP-PROT-001 | Envelope、Manifest、SafetyCase | 交叉摘要和错误用例通过 |
| 定义 Store 与 Adapter | VCP-DATA-001、VCP-STATE-001 | TypeScript 接口 | 无网络依赖检查通过 |

### M1：安全内核

| 任务 | 需求 ID | 输出 | 完成定义 |
|---|---|---|---|
| 权威与污点模型 | VCP-CTX-001、VCP-SEC-004 | AuthorityEngine | 注入与升级负例全部拒绝 |
| 义务编译器 | VCP-CORE-003 | ObligationCompiler | 每类 ContextUnit 生成预期义务 |
| 证明验证器 | VCP-CORE-004、VCP-SEC-003 | ProofVerifier | Missing、未知扩展失败关闭 |
| 指令生命周期 | VCP-CTX-004、VCP-STATE-001 | DirectiveReducer | 冲突和取消必须有可信事件 |

### M2：投影运行时

| 任务 | 需求 ID | 输出 | 完成定义 |
|---|---|---|---|
| R0 算子 | VCP-CORE-005 | ExactDedup | 等价与非等价性质测试通过 |
| R1 算子 | VCP-CTX-002、VCP-DATA-001 | ArtifactOffload | 恢复、损坏和 Lease 测试通过 |
| R2 算子 | VCP-CTX-003 | ExtractiveProjection | 字节映射和组闭包通过 |
| 求解器 | VCP-CORE-007 | DeterministicSolver | 相同输入结果字节一致 |
| 降级控制器 | VCP-CORE-005、VCP-CORE-006 | DowngradeController | 不能反向提升，穷尽后安全失败 |

### M3：状态与存储

| 任务 | 需求 ID | 输出 | 完成定义 |
|---|---|---|---|
| 单进程协调器 | VCP-STATE-001、002、004 | StateCoordinator | 并发和冲突测试通过 |
| MVCC 与 Lease | VCP-STATE-003、VCP-DATA-003 | Snapshot/Lease API | 在途调用不受新发布影响 |
| LocalCAS | VCP-DATA-001、002 | 文件存储实现 | 原子落盘、摘要和故障恢复通过 |
| 本地审计 | VCP-AUDIT-001 | HashChainAuditStore | 篡改检测和本地导出通过 |

### M4：认证与宿主集成

| 任务 | 需求 ID | 输出 | 完成定义 |
|---|---|---|---|
| Token 计数 | VCP-CERT-001 | TokenMeter profiles | 精确或上界测试通过 |
| 组合哈希 | VCP-CERT-001、003 | CombinationManifest | 任一绑定字段变化导致失配 |
| 质量评测 | VCP-CERT-002 | QualityReport | RAW 对照和不确定结果规则通过 |
| 效率评测 | VCP-CERT-002 | EfficiencyReport | 所有辅助开销计入 |
| Dispatch 适配 | VCP-PROT-002、003 | Host receipt helpers | 额外拼接和部分流负例通过 |

## 5. 实施顺序

1. 先写协议兼容与失败测试，再实现 Schema 和规范编码。
2. 先写安全内核负例，再实现任何压缩算子。
3. 先实现 R0、R1 和受限 R2，R3 最后。
4. 先建立 RAW 对照与 Shadow 模式，再运行 Canary。
5. 每个里程碑执行独立安全评审，不等待全部代码完成。

## 6. 验证命令占位

具体包管理器在仓库初始化时确定。至少提供等价命令：

- 类型检查。
- 单元测试。
- 性质测试。
- 协议兼容测试。
- 故障注入测试。
- 无网络依赖静态检查。
- 确定性重放。
- 基准与证书生成。
- 许可证和依赖扫描。

占位命令不是已执行验证；实现仓库建立后必须用真实命令替换。

## 7. 发布门

- DEV-GATE-001：P0 验收全部通过。
- DEV-GATE-002：关键不变量零已知违规。
- DEV-GATE-003：Shadow 数据达到预设样本量。
- DEV-GATE-004：专利与许可决策完成。
- DEV-GATE-005：第三方依赖、SBOM、NOTICE 和安全评审完成。

