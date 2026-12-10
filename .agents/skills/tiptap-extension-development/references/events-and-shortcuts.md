# 事件、快捷键与 ProseMirror 插件

## 适用场景

为扩展绑定快捷键、监听编辑器生命周期、处理底层 DOM 事件，或维护随事务变化的状态。先确定哪个层级拥有事件。

| 需求                                   | 入口                                            |
| -------------------------------------- | ----------------------------------------------- |
| 在编辑上下文中响应按键                 | `addKeyboardShortcuts`                          |
| 监听正文、选区、事务和焦点             | 对应的 Tiptap 生命周期或编辑器事件              |
| 接管特殊粘贴或点击，管理装饰及插件状态 | `addProseMirrorPlugins`                         |
| 处理浮动菜单和表单的导航               | 由菜单、Suggestion 或 HeroUI 组件按交互语义处理 |

## 开发步骤

1. **确认触发上下文。** 检查编辑器可写状态、当前选区、目标节点、是否处于合成输入及修饰键。测试原本已有动作的冲突，例如表格、分栏、Suggestion 与浏览器焦点顺序都可能处理 Tab。
2. **定义事件交接。** 事件不适用时返回 `false`，有效处理时返回 `true`。ProseMirror 普通事件属性在处理器返回 true 后会阻止默认行为。直接使用 `handleDOMEvents` 时，由处理器自行按需调用 `preventDefault()`。 [ProseMirror EditorProps](https://prosemirror.net/docs/ref/#view.EditorProps)
3. **合并并核对优先级。** 扩展父扩展的快捷键时保留应继续生效的键。Tiptap 根据扩展优先级决定 schema 与插件的排序，ProseMirror 按实际插件顺序询问处理器。调整 `priority` 前核对两种影响，并用实际注册后的实例验证同键行为。`Mod` 对应 macOS 的 Command 和其他平台的 Control。 [Tiptap 快捷键](https://tiptap.dev/docs/editor/core-concepts/keyboard-shortcuts)
4. **选择状态和资源所有者。** 同一插件的状态用明确的 `PluginKey` 访问。在 `state.apply` 中按事务更新状态并映射需要保留的位置。装饰用于临时高亮。由插件视图管理的观察器、DOM 监听和定时器在 `destroy` 中释放。组件订阅在各自的 effect 清理。
5. **收敛事务。** `appendTransaction` 只在满足修正条件时返回新事务。重复应用后应无额外变更。保存只由有效内容变更推进。格式化、焦点恢复和撤销边界遵守操作语义。

## 项目接入

- 表格扩展给原生快捷键补充 Escape 与退出表格的快捷键。参考父键合并、表格选区守卫和只读状态处理。 [表格定义](../../../../components/rich-text/extensions/table/table.ts) · [表格键盘动作](../../../../components/rich-text/extensions/table/commands/keyboard.ts)
- 分栏按目标上下文处理 Tab 与 Enter。新增同键行为前应确认分栏、列表、表格和菜单间的事件交接。 [分栏快捷键](../../../../components/rich-text/extensions/multi-column/columns.ts)
- 代码块插件的键盘处理保护只读与输入法合成。表格调整宽度插件示范了 DOM 事件接管和视图销毁时清理。 [代码编辑](../../../../components/rich-text/extensions/code-block/code-editing.ts) · [表格宽度交互](../../../../components/rich-text/extensions/table/plugins/resize.ts)

## 验收

验证命中目标时动作生效，其他位置保留默认行为。覆盖 `Mod` 跨平台、菜单显示与关闭、中文输入法、只读状态、选择变化、销毁重建。输入或选区的高频监听应避免全篇计算。 [状态管理](state-management.md) · [测试](testing.md)
