# Suggestion 开发

## 适用场景

向斜杠命令、用户提及、Emoji 等文字触发的建议菜单新增选项，或为扩展实现自己的匹配、数据源和执行行为时使用。

## 项目接入

| 能力         | 当前的注册方                                             | 修改入口                                                                                                                                                                     |
| ------------ | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/` 插入命令 | HeroUI `RichTextEditor.SuggestionMenu`                   | [共享菜单装配](../../../../components/rich-text/toolbar/suggestion-toolbar.tsx)与[插入项](../../../../components/rich-text/toolbar/slash-commands.tsx)                       |
| `@` 用户提及 | 同一共享入口下的另一个 HeroUI SuggestionMenu，插件键独立 | [提及查找及命令](../../../../components/rich-text/extensions/mention/menu/mention-suggestion-menu.tsx)                                                                       |
| Emoji 短码   | Tiptap Emoji 扩展的 `suggestion` 配置                    | [Emoji 配置](../../../../components/rich-text/extensions/emoji/emoji.ts)与[渲染生命周期](../../../../components/rich-text/extensions/emoji/suggestions/emoji-suggestion.tsx) |

新增共享斜杠动作时扩展现有选项。新增扩展独有的建议菜单时，将 UI 放入其 `menu/`，保持每个触发能力由单一入口注册。明确区分 HeroUI 包装层和底层 Tiptap 的公开参数。

## 开发步骤

1. 定义触发契约。选定 `char`、独立的 `pluginKey`、允许上下文与前缀，明确是否限行首、允许空格，以及退出后何时可再次触发。只有标准匹配无法表达需求时才考虑 `findSuggestionMatch`。
2. 定义候选项的数据类型、稳定唯一的标识和展示字段。使用当前注册方公开的泛型类型，例如 `RichTextEditorSuggestionMenuRenderProps<T>` 或 `SuggestionProps<Item, Selected>`，使渲染、选择和命令共享同一个契约。
3. 以当前匹配提供的 `range` 作为替换范围。提交前确认编辑器可编辑且建议会话有效。命令原子地替换查询文本并插入目标节点或文字，失败时保留原文。
4. 让键盘主动项与菜单视图同步。HeroUI 自定义列表按项目模式通过 `selectedIndex` 显示主动项，通过 `selectItem` 提交。按需支持方向键、Enter、Escape 和指针，并保留编辑器对中文输入法的处理。只消费菜单实际处理的按键。
5. 异步数据区分查询中、空结果和失败。Tiptap 3.34.0 底层 `items` 支持 `signal`，并提供 `minQueryLength`、`debounce`。HeroUI 包装层须以锁定版本公开 Props 为准。无取消能力的入口实现请求身份校验，旧查询、关闭或切换编辑器后的返回不得更新当前菜单。
6. 自定义 Tiptap 渲染使用 `onStart`、`onUpdate`、`onKeyDown`、`onExit` 对称管理实例。使用 `props.mount` 时保存其返回的清理函数，并释放 ReactRenderer、监听器和失效的异步结果。程序化退出调用对应插件键的 `exitSuggestion`。模态内确认 Escape 的消费顺序、弹层可聚焦以及退出后的焦点位置。

## 验收

- 触发与禁止触发的上下文可区分。连续输入、快速清除、移动光标、撤销、中文输入和只读切换都有明确行为。
- 较旧的网络结果晚到、请求失败、菜单提前关闭均不会误选或误写。键盘与触屏可从候选项提交到同一个真实编辑操作。
- 打开建议菜单后按 Escape，建议退出并按预期返回编辑器，当前模态仍保持打开。

## 参考

- [Tiptap Suggestion 文档](https://tiptap.dev/docs/editor/api/utilities/suggestion)
- [Tiptap Suggestion 源码](https://github.com/ueberdosis/tiptap/tree/main/packages/suggestion/src)
- [HeroUI Pro RichTextEditor](https://heroui.pro/docs/react/components/rich-text-editor)
