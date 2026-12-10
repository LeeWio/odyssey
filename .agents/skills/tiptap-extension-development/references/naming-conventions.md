# 扩展命名规范

## 目录名称

扩展目录使用小写或 kebab-case，例如 `image`、`file-handler`、`table`、`code-block`。存量模块在明确的目录整理任务中迁移。

## 新建文件

所有新文件使用 kebab-case，包括 TypeScript、TSX、Hook、测试和辅助文件。扩展内部的路径已经提供上下文，文件名优先描述职责，只在省略扩展名会造成歧义时保留必要前缀。

| 推荐                   | 避免                               |
| ---------------------- | ---------------------------------- |
| `menu/image-menu.tsx`  | `menu/image-block-bubble-menu.tsx` |
| `views/image-view.tsx` | `views/image-block-view.tsx`       |
| `commands/insert.ts`   | `commands/insert-image-block.ts`   |
| `commands/update.ts`   | `commands/update-image-block.ts`   |
| `hooks/use-upload.ts`  | `hooks/use-image-block-upload.ts`  |

## 代码符号与持久标识

| 符号                   | 写法                                            |
| ---------------------- | ----------------------------------------------- |
| React 组件、类型、接口 | PascalCase，例如 `ImagePreview`、`ImageOptions` |
| Hook                   | `use` 前缀与 camelCase，例如 `useUpload`        |
| 函数、变量、命令       | camelCase，例如 `insertImage`                   |
| 扩展导出值             | 沿当前扩展用法，例如 `Image`、`TableKit`        |
| 常量                   | 沿文件或模块惯例，例如 `MAX_IMAGE_SIZE`         |

持久化 Node 或 Mark 名称、公开命令名和插件键按各自的兼容契约维护。文件重命名不能顺带改变它们。
