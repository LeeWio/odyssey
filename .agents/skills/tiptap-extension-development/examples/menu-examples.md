# Odyssey 菜单示例

以下片段摘自当前项目的编辑器菜单。新扩展将专属入口与菜单内容放入自己的 `menu/`。

## 图片菜单用 NodeSelection 锚定操作

[ImageMenu](../../../../components/rich-text/extensions/image/menu/image-menu.tsx) 的显示条件确认当前为整图选中，并排除只读和拖拽。图片宽度、对齐、替换等操作共享这个选区语义。

```ts
const shouldShow = useCallback(
  ({ editor: currentEditor, state }: ShouldShowProps) => {
    if (isReadOnly || !currentEditor.isEditable || currentEditor.view.dragging) {
      return false;
    }

    const { selection } = state;

    return isNodeSelection(selection) && selection.node.type.name === "image";
  },
  [isReadOnly]
);
```

使用现有 [BubbleMenu 包装器](../../../../components/rich-text/menus/bubble-menu.tsx) 进入模态焦点域。图片替换跨越异步操作，参考 [替换 Hook](../../../../components/rich-text/extensions/image/hooks/use-image-replacement.ts)核对原始目标。

## 多栏菜单锚定节点容器

[ColumnsMenu](../../../../components/rich-text/extensions/multi-column/menu/columns-menu.tsx) 的适用入口是多栏内的空文本选区。菜单获得焦点时仍保留该入口，根据嵌套表格等结构判断竞争的菜单是否优先。

```tsx
<BubbleMenu
  aria-label={t("actions")}
  pluginKey="columns-menu"
  shouldShow={shouldShow}
  getReferencedVirtualElement={() => getColumnsElement(editor)}
>
  {/* 此处省略列数与布局操作。 */}
</BubbleMenu>
```

`getColumnsElement` 从当前位置找到多栏元素，为弹层提供容器锚点。菜单将列数和列宽交给 [Columns 命令](../../../../components/rich-text/extensions/multi-column/columns.ts)。

## 表格菜单保持已打开的目标

[TableMenu](../../../../components/rich-text/extensions/table/menu/table-menu.tsx) 挂载 [TableControls](../../../../components/rich-text/extensions/table/menu/table-controls.tsx) 和列宽对话框。表格控件从手柄或键盘获取单元格、行、列目标。菜单打开后，控件将原始事务及追加事务都交给 [mapMenuTarget](../../../../components/rich-text/extensions/table/utils/table-target.ts)。

```ts
const transactions = [tr, ...appendedTransactions];
if (menu.current) {
  menu.current = mapMenuTarget(menu.current, transactions);
  setOpenTarget(menu.current);
}
```

映射会重新核对单元格选区、跨行列单元格中的位置与所属表格，目标移除时返回 `null`。其余表格操作由 [表格命令与操作](../../../../components/rich-text/extensions/table/commands/actions.ts)负责。
