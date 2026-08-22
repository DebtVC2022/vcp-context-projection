# VCP v0.1 API 与可信边界

VCP 是进程内 SDK。它生成上下文和证据对象，但不调用模型、不发起检索、不执行工具、不发送遥测。

## 最小流水线

1. 宿主把消息、指令、事实、冲突和证据切分成 `ContextUnit`。
2. `mergeAtomicGroups` 将重叠的 `AtomicGroup` 归并为不可分割分量。
3. 宿主或受控算子为每个 `ProjectionComponent` 提供 RAW 基线与压缩候选。
4. `solveProjection` 在逐次提供的 `TokenBudget` 下确定性选择完整组合。
5. `ProjectionTransaction.run` 编译并验证强制保存义务。
6. 只有所有义务通过，事务才同时返回 `ContextEnvelope`、`CompactionManifest` 和 `ProjectionSafetyCase`。
7. 宿主在真正调用模型前创建 `DispatchReceipt`，在接收内容后创建 `ResponseReceipt`，在副作用前创建 `ActionPermit`。

## 关键类型

### ContextUnit 与 AtomicGroup

`ContextUnit` 是最小可投影单元。它带有稳定 ID、权威性、信任等级、来源、双区域位置和可选指令生命周期。用户自然语言指令应设置：

```ts
{
  kind: "directive",
  authority: "user",
  originalText: "原始文本",
  zone: "stable"
}
```

安全内核要求活动用户指令的 `originalText` 精确保留。`AtomicGroup` 可以重叠；求解前必须用 `mergeAtomicGroups` 归并为传递闭包。

带 `acceptanceCriteria` 的任务会生成 `ACCEPTANCE_COVERAGE` 义务。只有 `validator: "host"` 且每条 criterion 都带来源的通过证据才能满足它；模型自检不能提升证据等级。

### 风险等级与算子

风险从安全到高表达依次为 `RAW`、`R0`、`R1`、`R2`、`R3`：

| 等级 | v0.1 内置能力 | 主要证明 |
|---|---|---|
| RAW | `identityChoice` | 内容恒等 |
| R0 | `exactDedupe` | 内容、权限、信任、区域和完整 provenance 恒等 |
| R1 | `offloadArtifact` | Artifact 字节恢复与完整性 |
| R2 | `extractSpan` | UTF-8 来源跨度 |
| R3 | 无内置实现，事务失败关闭 | 首版不接受生成式候选 |

无证明的自定义算子不能自行宣称更低风险。首版事务只接受内置 RAW/R0/R1/R2 算子，并独立重算输入摘要、输出语义与恢复/跨度条件；候选自报的证明或风险标签不能授权自身。

### ArtifactStore

`MemoryArtifactStore` 用于测试和进程内场景；`LocalCasArtifactStore` 用于本地内容寻址持久化。两者都使用：

- HMAC-SHA-256 生成部署键控 `artifactId`，降低跨部署内容关联风险。
- 普通 SHA-256 生成 `storageDigest`，验证密文或存储字节完整性。
- `stat` 在投影和状态提交前验证可恢复性。
- `listGcCandidates` 只生成候选；SDK 不自动删除任何 Artifact。

协议顺序是 Artifact 先落盘并校验，包含该引用的状态 CAS 后提交，CAS 成功后才登记引用存活关系。失败 CAS 不会留下虚假引用；提交后引用登记失败会抛出必须对账的 `REFERENCE_TRACKING_FAILED`。

### ProjectionTransaction

`ProjectionTransaction.run(input)` 的宿主输入必须冻结：事务 ID、快照哈希、PolicyPack 哈希、完整组合哈希、候选集、预算、算子版本和已知关键扩展。`authorization` 必须由 `authorizeProjection` 在同一 SDK 实例中签发；伪造对象、哈希不匹配、超出策略预算、禁用风险或未认证算子版本都会失败关闭。

返回联合类型：

```ts
type ProjectionResult =
  | { status: "committed"; envelope; manifest; safetyCase }
  | { status: "rejected"; code; reason; safetyCase };
```

失败结果不暴露部分 Envelope 或 Manifest。`verifyProjectionBindings` 可重新计算三份产物的绑定摘要。为避免循环摘要，协议对 Envelope 的两个交叉摘要字段和 Manifest 的 SafetyCase 摘要字段使用空字符串形成规范化绑定视图；最终对象仍携带完整交叉引用。

### StateStore 与多 Agent

`StateCoordinator` 让同一进程内多个 Agent 共享权威事实快照，各自仍可构造不同任务视图。旧版本写入只在以下情形自动接受：

- 目标键从写入者基线到当前版本未变化；或
- 当前值已等于提议值，可证明为语义幂等。

其他重叠写入返回 `conflict`，不会静默覆盖。每个已应用事件还保存完整规范 mutation 摘要；相同事件 ID 只有摘要相同才算幂等，否则返回 `EVENT_ID_COLLISION`。可用实现为 `MemoryStateStore` 和 `SqliteStateStore`。

### PolicyPack

`PolicyPack` 只包含规范 JSON 数据。`validatePolicyPack` 允许策略收窄风险等级、算子、算子语义版本和预算，但下列安全字段必须保持 `true`：指令完整单元恒等、来源可达、冲突可见、Artifact 恢复、信任不升级。

`signPolicyPack` 和 `verifyPolicySignatures` 使用 Ed25519，并由宿主指定可信根集合和所需签名阈值；阈值只按不同根 ID 计数。关键扩展及其 `criticalExtensionHandlerVersions` 必须同时进入已签名策略，宿主声明的已知扩展集合必须与策略完全相等。`authorizeProjection` 还会验证部署绑定的 `CombinationCertificate`、质量证据状态、证书多签，并要求证书组合中的 `extensionHandlerVersions` 与策略完全相等。未知、未版本绑定或未认证的关键扩展均失败关闭。

### RetrievalAdapter 与模型角色

`RetrievalAdapter` 和 `ModelDispatchAdapter` 都是宿主接口；SDK 不带实现。`ingestRetrievalCandidates` 将检索证据降为 `untrusted` 工作区单元。`authority: "inference"` 的候选只进入 `inferenceHints`，不能成为主 Agent 上下文事实。

`ModelCapabilityProfile.role` 必须显式绑定 `candidate_generator`、`planner`、`validator` 或 `main_agent`。认证只覆盖哈希完全匹配的运行组合。

### 调度、响应与副作用回执

- `createDispatchReceipt` 绑定最终请求正文、模型能力档案和三份投影产物。
- `createResponseReceipt` 按分段保存内容摘要；整个响应流完成前任何分段都不可行动，完整流中只有标记完整且内容摘要匹配的分段可行动。
- `createActionPermit` 检查 Agent 能力、工具声明、作用域、幂等键和外部资源版本。
- `assertParallelPermits` 要求同一并行组、有效作用域证明和互不重叠的可执行作用域。
- `retryDisposition` 对 `uncertain` 只返回 `reconciliation_required`。

这些函数只生成和验证数据，不执行外部副作用。

## 认证与度量

`combinationHash` 绑定 SDK、宿主、PolicyPack、算子、模型角色档案、适配器、tokenizer、工具协议和关键扩展处理器版本。除关键扩展处理器在没有关键扩展时允许为空外，其余绑定集合必须非空；未知 own property、访问器、Symbol、重复或畸形绑定均失败关闭，不能被哈希静默忽略。任何一项变化都会失去原组合认证覆盖。`issueCombinationCertificate` 只接受 certified 质量结果，`signCombinationCertificate`/`verifyCombinationCertificate` 将证书绑定到具体部署和不同信任根阈值。

`evaluateQuality` 使用配对成功差异和保守 Hoeffding 下界。关键义务违规或确定性重放漂移直接拒绝；证据不足返回 `inconclusive`，绝不升级为 certified。

`netTokenSavings` 把结果上下文、压缩执行、检索、恢复和验证 token 全部计入成本。`evaluateEfficiency` 独立计算原始中位净节省；对外发布效率等级必须使用 `publishEfficiencyLevel`，质量未认证时它只返回 `withheld`。

## 审计边界

`HashChainAuditStore` 可使用内存或本地 JSONL backing。审计链能在给定可信 `AuditCheckpoint` 时检测记录改写、删除和重排。它不防御恶意宿主、已攻陷进程、被替换的可信检查点或操作系统级篡改。

## JSON Schema 与扩展

公开协议的 JSON Schema 位于 [`../schemas/vcp-protocol.schema.json`](../schemas/vcp-protocol.schema.json)。安全关键嵌套对象均声明必填字段并禁止未知字段，测试使用 Draft 2020-12 验证器执行正反向夹具。提交态 SafetyCase 必须携带两个 SHA-256 绑定摘要；拒绝态没有 Envelope/Manifest，因此两个字段必须为空字符串。普通扩展可以被未知实现保留；出现在 `criticalExtensions` 的未知扩展必须在算子运行前失败关闭，且算子不得剥离已知关键扩展。
