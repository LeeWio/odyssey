# Hook 实例

## 图片替换的请求生命周期

**项目现状。** [图片菜单的 useImageReplacement](../../../../components/rich-text/extensions/image/hooks/use-image-replacement.ts) 用请求对应的目标标识跟踪上传，完成时仅处理仍登记的请求。以下片段来自该 Hook 的文件选择回调。

```ts
let src: string | undefined;
try {
  src = (await request.unwrap()).fileUrl;
} catch {
  if (uploads.current.has(target)) toast.danger(t("failed"));
} finally {
  if (uploads.current.delete(target)) finishImageReplacement(editor, target, src);
}
```

菜单更换 editor 或组件卸载时，Effect 清理会取消请求并清除登记。[图片替换插件](../../../../components/rich-text/extensions/image/plugins/image-replacement.ts) 再核对该装饰目标和原始图片地址。因此，React Hook 管理请求寿命，插件和文档操作负责找到正确目标并提交事务。

**使用场景。** 异步操作期间光标可能移动，节点可能删除或替换，文章可能切换。验证时分别观察编辑其他段落、删除原图和切换文章。参考 [图片替换浏览器测试](../../../../tests/e2e/rich-text-image-replacement.spec.ts)。

## 图片上传的组件边界

**项目现状。** [ImageUploadView](../../../../components/rich-text/extensions/image-upload/views/image-upload-view.tsx) 负责占位节点与编辑器接线，[上传 Hook](../../../../components/rich-text/extensions/image-upload/hooks/use-image-uploader.ts) 负责校验、请求、重试和清理，位于扩展的 `hooks/`。

**新建约定。** 新扩展的同类 Hook 放在本模块的 `hooks/`。需要支持请求重叠时，进一步核对旧请求的完成及清理是否可能覆盖新一轮状态。具体原则见 [Hooks](../references/hooks.md)。
