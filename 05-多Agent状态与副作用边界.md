---
title: "VCP 多 Agent 状态与副作用边界"
version: "v1.0"
status: "approved-design"
updated: "2026-08-22"
doc_role: "coordination-design"
doc_authority: "preferred"
doc_confidentiality: "confidential-before-patent-decision"
tags:
  - topic/vcp
  - architecture/multi-agent
  - safety/action-boundary
---

# VCP 多 Agent 状态与副作用边界

## 1. 产品边界

首版支持同一进程内多个 Agent 共享权威事实状态，各自拥有能力受限的任务视图。它不是任意分布式 Agent 图，也不承诺跨进程共识。

## 2. 权威状态

### FactEvent

所有权威变化表现为不可变 FactEvent：

- eventId。
- baseVersion。
- actorCapability。
- operation。
- sourceRefs。
- dependencyRefs。
- resourceVersions。
- proposedValue。
- validationResult。

StateCoordinator 是唯一能够推进 authoritativeHead 的组件。

### 写入规则

1. 当前 baseVersion 一致：正常验证并提交。
2. baseVersion 落后但变化与新版本可证明交换或幂等：重新验证后提交。
3. 无法证明安全：返回 StateConflict。
4. 事实互斥：创建 ConflictUnit，不采用最后写入获胜。
5. 模型、摘要器和检索器只能提交候选。

## 3. MVCC 调用语义

- 每个模型调用固定 snapshotHash。
- 在途调用继续使用固定快照，即使新版本已经发布。
- 响应回写时重新验证 baseVersion、资源版本和指令生命周期。
- 旧响应不能取消新指令、覆盖新事实或重复完成已完成副作用。
- 发布新版本不回收旧快照；VersionLease 释放后才可成为 GC 候选。

## 4. AgentCapability

能力对象至少限制：

- 可读取的任务和 Fact 命名空间。
- 可见 Artifact 视图。
- 可提出的事件类型。
- 可使用的工具和作用域。
- 可申请的 TokenBudget 上限。
- 是否可以请求 R3 摘要或外部检索。

能力模型不是操作系统沙箱。没有宿主强制执行时，不得宣称隔离或并行安全。

## 5. 任务视图

TaskView 从 SharedFactState 投影而来，包含：

- 当前任务目标和验收条件。
- 有效用户指令。
- 与任务相关的 supported Facts。
- 当前未解决 ConflictUnit。
- 被允许的 ArtifactRef。
- 最近任务事件。
- 能力内的工具定义。

TaskView 不得制造新的权威事实，也不得隐藏影响当前任务正确性的冲突或未完成条件。

## 6. 完成语义

Agent 只能提出 CompletionClaim：

| 字段 | 说明 |
|---|---|
| taskId | 目标任务 |
| acceptanceMappings | 每个验收条件到 EvidenceRef |
| unresolvedItems | 未完成或不确定项 |
| snapshotHash | 证明所基于的状态 |
| proposer | Agent 身份 |

StateCoordinator 逐项验证后才能产生 TaskCompleted 事件。缺少任一 P0 验收证据时不得完成。

## 7. 副作用边界

VCP 不把 ActionGuard 作为专利核心创新，但必须与它集成，以保证压缩不会绕过宿主安全边界。

### ActionProposal

- 只能来自完整 ModelResponseReceipt。
- 引用 EnvelopeDispatchReceipt 和 snapshotHash。
- 包含工具、参数、预期作用域、资源前置版本和幂等键。

### ActionPermit

宿主 ActionGuard 验证：

- AgentCapability。
- 当前用户意图和审批。
- 完整响应而非部分流。
- 工具声明、参数和 ActionScope。
- 资源版本和外部前置条件。
- 并行不相交证明。
- 重试和副作用历史。

ActionPermit 绑定具体 ActionProposal 和资源版本，不能授权其他操作。

### ActionReceipt 生命周期

| 状态 | 含义 | 自动行为 |
|---|---|---|
| Permitted | 已授权但未开始 | 可以安全取消 |
| Started | 执行入口已经越过 | 不得盲目重试 |
| Completed | 有可验证完成结果 | 写入结果证据 |
| Failed | 确认未完成 | 按宿主策略重试 |
| Uncertain | 无法确认是否产生效果 | 必须显式对账 |

## 8. 并行规则

并行执行必须同时满足：

1. 工具声明可计算或验证的 ActionScope。
2. 宿主沙箱、事务或代理实际强制该 Scope。
3. 写集合与资源版本前置条件不冲突。
4. 失败和回滚不会跨作用域传播。

缺少任一条件时，只能串行或标记为未认证并行。

## 9. Artifact 与状态非对称提交

1. ArtifactStore.put 完成并验证 StorageDigest。
2. 创建 ArtifactRef。
3. StateCoordinator 在事务中提交引用。
4. 状态提交失败时 Artifact 成为未引用候选，但不得立即删除。
5. 后台引用分析生成 GC 候选。
6. 只有宿主明确策略授权才执行删除。

该协议避免权威状态引用一个尚未成功持久化的对象。

