# 扩展专属菜单开发

## 适用场景

按触发方式选择入口。专属菜单由所属扩展维护，并通过编辑器装配入口挂载。

| 类型          | 触发方式                                   | 接入方式                                                                        |
| ------------- | ------------------------------------------ | ------------------------------------------------------------------------------- |
| Bubble Menu   | 文本选区、指定节点选中、光标位于目标结构内 | 复用 Odyssey 的 `BubbleMenu` 包装器，按目标定制 `shouldShow`                    |
| Floating Menu | 空段落等适合展示插入操作的位置             | 使用经版本确认的 HeroUI Pro `RichTextEditor.FloatingMenu`，核对默认空文本块条件 |
| Context Menu  | 右键、触屏长按或键盘上下文菜单入口         | 按真实交互评估 HeroUI Pro `ContextMenu`，表格单元格沿用现有表格操作入口         |
| Suggestion    | 文本输入命中特定字符和查询范围             | 按当前触发器的注册所有权接入 [Suggestion 开发](suggestion.md)                   |

FloatingMenu 和 ContextMenu 是经 HeroUI MCP 查证的公开能力。Odyssey 当前的图片、多栏菜单使用 BubbleMenu。表格拥有自己的单元格、行和列操作方式，包含键盘入口。

## 开发步骤

1. 在新扩展的 `menu/` 中放置菜单入口与菜单专属内容，专属 Hook 放 `hooks/`，通用展示放扩展内的 `components/`。在宿主的既有菜单组合点装配，并保证需要插件键的菜单具有独立且稳定的 `pluginKey`。
2. 明确目标、显隐和禁用。文本选区、整节点、光标所在节点、表格单元格选区采用各自的类型与判定。对当前宿主的只读、禁用、拖动和相邻菜单冲突设计优先级。`shouldShow` 保持同步、轻量、无副作用。
3. 选择锚点。默认选区几何适合文本操作。节点菜单按实际需要锚定节点或容器，使用已验证的虚拟锚点接口，例如多栏菜单的 `getReferencedVirtualElement`。处理滚动、窗口缩放、容器裁切、窄屏和多行选择。
4. 显示状态从当前目标和命令能力推导。菜单负责收集输入和调用已有命令。菜单或对话框跨事务保留操作目标时，按事务映射位置，执行前重新验证目标，目标失效时关闭或禁用对应操作。
5. 为关闭、取消、成功执行和删除目标分别确定焦点去向。表单输入继续保持焦点，编辑动作完成后按需要恢复光标或返回触发器。Escape 优先关闭当前操作层，键盘入口与中文输入合成互不干扰。
6. 弹层在真实宿主中验证其 DOM 与焦点作用域。现有 BubbleMenu 包装器会通过 `appendTo` 选取模态容器。复用时通过包装器保持一致，遇到新宿主时先验证插槽、滚动层和交互性。

## 验收

- 图片节点、多栏文本光标和表格单元格各自打开预期操作。只读和禁用状态无编辑入口。
- 打开菜单后滚动、调整选区、删除目标或切换会话，定位和目标都能正确更新。
- 窄屏、长按、键盘操作与模态框内的焦点都可用。关闭内层弹层不会意外关闭编辑器。

## 参考

- [Odyssey 菜单示例](../examples/menu-examples.md)
- [HeroUI Pro RichTextEditor](https://heroui.pro/docs/react/components/rich-text-editor)
- [HeroUI Pro ContextMenu](https://heroui.pro/docs/react/components/context-menu)
- [Tiptap BubbleMenu](https://tiptap.dev/docs/editor/extensions/functionality/bubble-menu)
- [Tiptap FloatingMenu](https://tiptap.dev/docs/editor/extensions/functionality/floatingmenu)
