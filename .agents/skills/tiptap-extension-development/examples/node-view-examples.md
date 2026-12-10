# Odyssey NodeView 示例

以下片段摘自当前项目，可顺着链接查看上下游。新扩展采用 [React 组件目录说明](../references/react-components.md)中的 `views/` 与 `components/` 同级结构。

## 已提交图片的叶节点视图

[Image 定义](../../../../components/rich-text/extensions/image/image.ts) 从持久 schema 扩展交互。运行时为图片增加替换插件和 NodeView。

```ts
export const Image = ImageSchema.extend({
  addProseMirrorPlugins() {
    return [...(this.parent?.() ?? []), imageReplacements()];
  },
  addNodeView() {
    return ReactNodeViewRenderer(ImageView);
  },
});
```

[ImageView](../../../../components/rich-text/extensions/image/views/image-view.tsx) 的节点包装不可编辑，正文插图和说明从节点属性读取。交互时从当下的 `getPos()` 定位，选中图片后由图片菜单提供编辑操作。查看 [图片 schema](../../../../components/rich-text/extensions/image/schema/image-schema.ts) 对照静态输出。

## 图片上传占位视图

[ImageUploadView](../../../../components/rich-text/extensions/image-upload/views/image-upload-view.tsx) 负责把上传结果接回文档，上传界面通过回调触发节点操作。

```tsx
return (
  <NodeViewWrapper contentEditable={false} data-drag-handle>
    <ImageUploader initialFile={pendingFile} onCancel={() => deleteNode()} onUpload={commitImage} />
  </NodeViewWrapper>
);
```

[上传 Hook](../../../../components/rich-text/extensions/image-upload/hooks/use-image-uploader.ts) 管理文件请求和清理。新增类似异步操作时按 [NodeView 验收](../references/node-view.md)核对目标身份、会话与过期回调。图片菜单中 [图片替换插件](../../../../components/rich-text/extensions/image/plugins/image-replacement.ts) 展示了跨事务保留待替换目标的方式。

## 多栏容器的可编辑子内容

[ColumnsNodeView](../../../../components/rich-text/extensions/multi-column/views/columns-node-view.tsx) 用同一个 `NodeViewContent` 承载各栏，由 schema 决定子节点的结构。缩放控件另行装配。

```tsx
<NodeViewContent className="contents *:grid *:[grid-template-columns:var(--column-widths)] *:gap-4" />
```

拖动中的预览宽度由视图管理，确认后的宽度写入节点属性。核对 [多栏 schema](../../../../components/rich-text/extensions/multi-column/schema/columns-schema.ts)与 [Columns 命令](../../../../components/rich-text/extensions/multi-column/columns.ts)可分别理解持久布局和编辑操作。

## 目录面板的 React 集成

[目录功能扩展](../../../../components/rich-text/extensions/table-of-contents/table-of-contents.ts) 采集标题。[浮动目录](../../../../components/rich-text/extensions/table-of-contents/components/floating-outline.tsx) 和 [编辑器大纲菜单](../../../../components/rich-text/extensions/table-of-contents/menu/editor-outline-menu.tsx) 通过同一个 [标题 Hook](../../../../components/rich-text/extensions/table-of-contents/hooks/use-outline-items.ts) 读取数据。浮动目录监听自己的滚动容器，编辑器大纲按当前选区标记章节。

目录面板从扩展存储读取可展示的标题，再用实际标题锚点导航。阅读侧的 HTML 锚点由独立的 [阅读渲染](../../../../components/rich-text/reading-html.ts)提供。
