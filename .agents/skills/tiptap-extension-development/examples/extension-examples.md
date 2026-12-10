# 扩展定义示例

以下为项目代码摘录。每个示例只展示一种定义决策，完整实现和注册位置链接在各节末尾。创建新扩展前先走 [扩展定义](../references/extension-definition.md) 的流程。

## 简单 Extension · Typography

适用于官方扩展已有所需行为的场景。项目直接配置 Typography，沿用其输入规则。

```ts
import { Typography as TiptapTypography } from "@tiptap/extension-typography";

export const Typography = TiptapTypography.configure({});
```

需要调整规则时先确认上游可配置项。共享定义由文档扩展工厂纳入实际注册。 [Typography 定义](../../../../components/rich-text/extensions/typography/typography.ts) · [共享定义](../../../../components/rich-text/extensions/reading-schema.ts)

## 简单 Node · Column

适用于约束可编辑子内容的结构节点。Column 沿用其所在容器需要的边界和内容约束。

```ts
export const Column = Node.create<ColumnOptions>({
  name: "column",
  content: "block+",
  defining: true,
  isolating: true,
  selectable: false,
  // 省略 Options、HTML 解析和渲染。
});
```

`block+` 要求至少一个块。为新节点选择 `defining`、`isolating` 和 `selectable` 时，根据实际的拆分、选区及删除行为逐项决定。 [Column 定义](../../../../components/rich-text/extensions/multi-column/column.ts)

## Mark · Subscript

适用于保留已有行内语义的场景。项目继续使用官方 Subscript 的标记行为。

```ts
import { Subscript as TiptapSubscript } from "@tiptap/extension-subscript";

export const Subscript = TiptapSubscript.extend({}).configure({});
```

这里的空调用属于现有写法。新实现可直接使用满足需求的官方 Mark，有定制时再调用 `.configure()` 或 `.extend()`。 [Subscript 定义](../../../../components/rich-text/extensions/subscript/subscript.ts)

## 多 Node 组合 · Columns 和 Column

适用于父节点必须约束子节点类型和数量的场景。共享 schema 同时注册两个定义。

```ts
export const ColumnsSchema = Node.create<ColumnsOptions>({
  name: "columns",
  group: "block",
  content: "column{2,3}",
  // 省略其他 schema 字段。
});
```

父节点允许两或三个 `column`，每个 `column` 再约束其子内容。交互版本 `Columns` 由同名扩展替换，共享文档仍由 `ColumnsSchema` 表达。 [分栏 schema](../../../../components/rich-text/extensions/multi-column/schema/columns-schema.ts) · [注册工厂](../../../../components/rich-text/extensions/extension-kit.ts)

## 带配置的扩展 · Heading

适用于扩展上游定义并保留已有存储属性的场景。Heading 保留原有属性，再接入项目的标题和目录锚点。

```ts
export const Heading = TiptapHeading.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      id: { default: null, parseHTML: (element) => element.id || null },
      "data-toc-id": {
        default: null,
        parseHTML: (element) => element.dataset.tocId || null,
      },
    };
  },
  // 省略 renderHTML。
}).configure({ levels: [...HEADING_LEVELS] });
```

新增节点属性时，连同父属性、上游配置和序列化输出一起检查。 [Heading 定义](../../../../components/rich-text/extensions/heading/heading.ts)
