# React NodeView 开发

## 适用场景

节点需要在编辑区内展示可交互控件、自定义预览或可编辑子内容时，选择 React NodeView。静态正文已经可以用 schema 与阅读映射表达时，直接使用对应的静态渲染能力。现有节点只缺一个选区操作时，先评估专属菜单。

## 开发步骤

1. 在扩展定义的 `addNodeView()` 中调用 `ReactNodeViewRenderer`。新扩展将视图入口放在 `views/`，并通过现有交互扩展注册入口接入。保留 schema 的节点名、属性和内容约束。
2. 以 `NodeViewProps` 接收 Tiptap 提供的 `node`、`editor`、`getPos` 和视图操作。用 `NodeViewWrapper` 包住根节点。按节点语义确定稳定的标签和布局，避免交互过程中替换根结构。
3. 按 schema 放置编辑区域。有可编辑子内容时，保留一个稳定的 `NodeViewContent`，由 ProseMirror 渲染其内部内容。独立编辑的标题和正文应由 schema 的子节点表达。叶节点通常只需要不可编辑的视图。按钮、表单、说明文字和手柄单独标记 `contentEditable={false}`。
4. 直接从 `node.attrs` 读取持久属性，并在 NodeView 边界归一化后传给子组件。用 `updateAttributes` 更新当前节点属性，用 `deleteNode` 删除当前节点。结构性编辑或跨节点操作交给编辑命令。
5. 操作前核对可编辑性和目标。回调执行时读取 `getPos()`，位置可能已变化或者不可用。异步任务还须核对会话和节点身份，避免回写到同一位置的新节点。拖动预览、进度和表单草稿保留在短生命周期的界面状态，持久化最终值。
6. 区分 `NodeSelection` 和节点内部的文本选区。默认的 `selected` 表示节点本身被选中。确需跟踪完全位于节点内部的文本选区时，可按已安装版本使用 `selectedOnTextSelection`，部分相交的选区单独判断。拖拽同时核对 schema 的 `draggable` 与视图的 `data-drag-handle`。
7. 将监听器、观察器、请求、定时器和临时对象 URL 的生命周期绑定到当前视图或编辑器实例。节点删除、视图卸载或会话切换时清理。优先在事件发生时读取位置，只有位置确实参与渲染时才考虑 `trackNodeViewPosition`。

## 验收

- 有子内容的视图能正常输入、跨节点移动光标、选择、复制和撤销。节点内控件可获焦，且不会进入正文。
- 属性修改、拖拽和删除命中当前节点。节点移除后结束异步任务，过期结果不会写入新节点。
- 对照真实阅读入口验证，无 NodeView 的渲染仍能表达节点语义。观察较长文档，确认视图不会因其他节点编辑而反复重渲染。

## 参考

- [Odyssey NodeView 示例](../examples/node-view-examples.md)
- [扩展内的 React 组件](react-components.md)
- [官方 React NodeView 文档](https://tiptap.dev/docs/editor/extensions/custom-extensions/node-views/react)
- [Tiptap ReactNodeViewRenderer 源码](https://github.com/ueberdosis/tiptap/blob/main/packages/react/src/ReactNodeViewRenderer.tsx)
