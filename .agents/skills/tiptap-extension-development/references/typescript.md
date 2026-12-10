# TypeScript 类型

## 适用场景

为扩展配置、持久属性、命令、Plugin State、NodeView Props 或 Hook 的接口建模。优先使用项目锁定的 Tiptap 类型，结合运行时校验表达外部输入的边界。

## 开发步骤

1. **给配置和存储建模。** 使用 `Extension.create<Options, Storage>()`、`Node.create<Options, Storage>()` 或 `Mark.create<Options, Storage>()` 按需声明泛型。由 `addOptions`、`addStorage` 提供真实默认值。泛型描述扩展配置与存储，节点的持久属性仍由 schema 定义。
2. **验证持久属性。** 把来自 JSON、HTML 或 `node.attrs` 的值视为待验证数据。用常量字面量联合、类型守卫或规范化函数产生领域类型。类型守卫应检查原值本身，若需从字符串转成数字，应由返回已转换值的函数承担。
3. **声明公开命令。** 在所属扩展附近用 `declare module "@tiptap/core"` 扩充 `Commands<ReturnType>`。声明中的命令名、参数和可选性应与 `addCommands` 一致。命令分组用于类型声明，调用方使用实际命令名，例如 `editor.commands.setColumnCount(3)`。
4. **借用边界类型。** 编辑器和命令上下文复用 `Editor`、`CommandProps` 或从回调推导。ProseMirror 的模型、状态和视图类型使用 `@tiptap/pm/*` 对应入口。用 `PluginKey<State>` 表达插件状态，处理插件未注册时 `getState()` 的空值。
5. **限制 UI 类型的传播。** NodeView 入口使用 Tiptap 的 `NodeViewProps`。展示子组件使用所需的领域值和动作回调。Hook 在推导清晰时直接返回，在有多种状态或跨模块契约时声明明确的返回类型。扩展内多处共享的领域类型可放入 `types.ts`，仅供一处使用的类型就近定义。

## 项目接入

- Heading 从 `as const` 的层级集合派生 `HeadingLevel`，并用 `satisfies` 核对上游类型。分栏命令用 `2 | 3` 表达调用约束，运行时仍验证范围。 [标题定义](../../../../components/rich-text/extensions/heading/heading.ts) · [分栏定义](../../../../components/rich-text/extensions/multi-column/columns.ts)
- Indent 与 Columns 将项目自定义命令的声明放在其定义附近。富文本根目录的现有声明文件载入 Link 和 StarterKit 的上游类型。新声明的落点由所有权和模块可见性决定。 [缩进定义](../../../../components/rich-text/extensions/indent/indent.ts) · [上游类型入口](../../../../components/rich-text/tiptap-command-types.d.ts)

## 验收

用类型检查验证真实调用方能识别公开命令。另通过编辑器实例确认该命令实际注册。对外部输入验证空值、未知值和非法转换，避免用 `any` 或断言替代运行时校验。 [命令示例](../examples/command-examples.md)
