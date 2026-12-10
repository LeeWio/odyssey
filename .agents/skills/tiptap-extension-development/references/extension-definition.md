# 扩展定义

## 适用场景

新建或调整扩展的定义、配置、schema 字段及组合关系。先查官方已有扩展的配置能力，再决定使用 `.configure()`、`.extend()` 或创建新定义。核对项目锁定版本的导出。当前使用 `Extension.create()`、`Node.create()` 和 `Mark.create()`，没有独立的 `createExtension()` 入口。 [Tiptap 扩展定义](https://tiptap.dev/docs/editor/extensions/custom-extensions/create-new/extension)

## 选择定义类型

| 需求                               | 实现入口                  | 边界                                                           |
| ---------------------------------- | ------------------------- | -------------------------------------------------------------- |
| 命令、事件、行为或扩展套件         | `Extension.create()`      | 可声明全局属性和子扩展。它本身不增加可写入 JSON 的节点或标记。 |
| 文档中新的一类结构                 | `Node.create()`           | 定义 `group`、`content`、允许的 `marks` 及必要的节点边界行为。 |
| 文档中可附着于内容的格式或语义     | `Mark.create()`           | 定义属性、重叠与排除规则、光标边界行为及解析渲染。             |
| 事务状态、装饰、底层事件或视图资源 | `addProseMirrorPlugins()` | 由所属扩展返回 ProseMirror 插件，按职责分配 `PluginKey`。      |

## 开发步骤

1. **确定兼容契约。** 写明扩展名、持久属性和默认值。Node 的内容表达式应约束有意义的子节点。Mark 应确认同其他标记共存时的表现。稳定保留已有名称和属性语义，具体写法见 [序列化](serialization.md)。
2. **区分配置、运行时状态和文档属性。** `addOptions` 提供可配置默认值，调用方用 `.configure()` 定制。用 `addStorage` 初始化实例级运行时状态，避免将可变对象放在模块作用域。Node/Mark 自身的持久属性由 `addAttributes` 定义。需要跨多个已有节点或标记共享的属性，用 `addGlobalAttributes` 声明作用范围。
3. **定义文档输入输出。** `parseHTML` 匹配具有区分度的标签或属性，`renderHTML` 一并考虑 `HTMLAttributes` 和子内容插槽。可编辑 NodeView 放在交互实现层。HTML 和静态输出均使用可独立运行的 schema 定义。
4. **接入编辑行为。** 用 `addCommands` 发布需要调用方复用的命令。用 `addKeyboardShortcuts` 绑定有明确上下文的键。需要输入或粘贴规则时优先核对 `addInputRules`、`addPasteRules`，有底层状态或事件需求时再接入插件。 [命令](commands.md) · [事件与快捷键](events-and-shortcuts.md)
5. **核对继承和组合。** 覆盖父扩展配置时逐一判断应沿用的父行为，必要时用 `this.parent?.()` 合并。使用 `addExtensions` 组成套件时，检查展开后的名称和依赖。替换 StarterKit 或宿主已有能力时关闭对应旧入口，避免注册两份。
6. **分配资源所有权。** 安装前后的工作分别在 `onBeforeCreate`、`onCreate` 承担适合阶段的职责，编辑器级资源在 `onDestroy` 释放。监听内容、选区、事务分别考虑 `onUpdate`、`onSelectionUpdate`、`onTransaction`，缩小回调职责。

## 项目接入

- **共享 schema。** 持久化定义接入共享 schema。编辑器工厂按扩展名以对应交互版本替换 schema 定义。注册前检查宿主配置以及静态阅读、转换入口。 [共享 schema](../../../../components/rich-text/extensions/reading-schema.ts) · [编辑器扩展工厂](../../../../components/rich-text/extensions/extension-kit.ts)
- **单一职责。** 参考 ColumnsSchema 与 Columns 的分工构建新定义。纯 schema 包含属性与 HTML 行为，交互版本复用 schema 并加入 NodeView、快捷键和命令。 [分栏 schema](../../../../components/rich-text/extensions/multi-column/schema/columns-schema.ts) · [分栏交互定义](../../../../components/rich-text/extensions/multi-column/columns.ts)
- **保留有效默认行为。** 表格套件映射父扩展，只替换内部 table 扩展的相关行为。 [表格套件](../../../../components/rich-text/extensions/table/table.ts)

## 验收

对照实际展开的扩展、类型与默认配置，确认名称唯一、原有套件能力可用、实例状态独立。涉及文档结构时再检查旧内容与实际使用格式的往返。 [项目示例](../examples/extension-examples.md)
