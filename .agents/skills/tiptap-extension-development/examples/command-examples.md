# 命令示例

以下为 Odyssey 分栏功能中的真实摘录。命令开发的事务与能力探测约定见 [命令](../references/commands.md)。

## 声明并注册 · 调整分栏宽度

适合在工具栏、菜单或快捷键之间共享可链式调用的编辑操作。项目在 Columns 定义附近扩充命令类型。下例省略其他分栏命令。

```ts
declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    columns: {
      setColumnWidths: (widths: number[]) => ReturnType;
    };
  }
}
```

`Columns.addCommands()` 返回同名命令。下面是命令表中的条目，`this.name` 由扩展方法提供。

```ts
export const Columns = ColumnsSchema.extend({
  addCommands() {
    return {
      setColumnWidths:
        (widths: number[]) =>
        ({ state, tr, dispatch }) => {
          const columnsType = state.schema.nodes[this.name];

          if (!columnsType) return false;

          const context = findColumnsContext(tr.doc, tr.selection, columnsType);

          if (!context || !isValidColumnWidths(widths, context.node.childCount)) {
            return false;
          }

          const normalizedWidths = normalizeColumnWidths(widths, context.node.childCount);

          if (dispatch) {
            tr.setNodeMarkup(context.pos, undefined, {
              ...context.node.attrs,
              widths: normalizedWidths,
            });
          }

          return true;
        },
      // 省略其他命令。
    };
  },
});
```

从当前事务解析选区与节点。先确定目标和属性合法，再用当前事务更新，保留其他节点属性。能力探测缺少 `dispatch`，仍能得到是否允许这个宽度。 [分栏命令定义](../../../../components/rich-text/extensions/multi-column/columns.ts)

## 菜单调用 · 应用布局预设

菜单将用户选择转换为所需参数，节点定位和属性更新由命令负责。这里的列数和编辑器来自菜单在当前文档上的订阅。

```ts
const setLayoutPreset = useCallback(
  (preset: ColumnLayoutPreset) => {
    if (!editor || !columnCount) return;

    const widths = getColumnLayoutPresetWidths(columnCount, preset);

    if (widths) {
      editor.commands.setColumnWidths(widths);
    }
  },
  [columnCount, editor]
);
```

回调保留在 UI 侧。若多个入口都接受同一种布局预设，可继续复用纯转换函数。 [分栏菜单](../../../../components/rich-text/extensions/multi-column/menu/columns-menu.tsx) · [布局预设转换](../../../../components/rich-text/extensions/multi-column/utils/column-widths.ts)

## 命令链 · 工具栏插入分栏

项目工具栏从 HeroUI 菜单选择取得列数，再用同一条命令链恢复编辑焦点和插入分栏。

```ts
const handleAction = (key: string) =>
  editor
    ?.chain()
    .focus()
    .insertColumns(key === "two" ? 2 : 3)
    .run();
```

该摘录将原有 `onAction` 内联回调展开为命名函数。项目的 Slash 菜单另有 `deleteRange(range)` 后再调用 `insertColumns(2)` 的链，菜单可用性检查基于调用前选区。新建会先修改文档的组合操作时，应预检删除后的实际结构，并验证插入失败时触发文本仍保留。 [分栏工具栏](../../../../components/rich-text/extensions/multi-column/components/multi-column-menu.tsx) · [Slash 分栏入口](../../../../components/rich-text/toolbar/slash-commands.tsx)
