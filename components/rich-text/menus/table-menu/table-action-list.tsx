"use client";

import { useTranslations } from "next-intl";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowsExpandHorizontal,
  BarsAscendingAlignLeftArrowDown,
  BarsDescendingAlignLeftArrowDown,
  BucketPaint,
  Copy,
  Eraser,
  LayoutCellsLarge,
  LayoutHeader,
  LayoutHeaderColumns,
  LetterAUnderline,
  ObjectAlignTop,
  ObjectAlignCenterVertical,
  ObjectAlignBottom,
  Plus,
  TextAlignCenter,
  TextAlignLeft,
  TextAlignRight,
  TrashBin,
} from "@gravity-ui/icons";
import { Dropdown, Header, Label } from "@heroui/react";
import type { Editor } from "@tiptap/core";
import { useMediaQuery } from "@mantine/hooks";
import { CellSelection, selectedRect } from "@tiptap/pm/tables";
import {
  applyTableAction,
  type TableAction,
  type TableTargetKind,
} from "../../extensions/table/actions";

type FormatAction = Extract<TableAction, { attribute: string }>;

interface TableActionListProps {
  editor: Editor;
  kind: TableTargetKind;
  sortColumn?: number;
  onAction: (action: TableAction) => void;
  ownerId: string;
  onClose: () => void;
  onEditWidth: () => void;
}

const palette = [
  ["Default", null, null],
  ["Gray", "#78716c", "#e7e5e4"],
  ["Brown", "#986344", "#ead9cd"],
  ["Orange", "#c76a20", "#ffdfbf"],
  ["Yellow", "#a77d14", "#fef08a"],
  ["Green", "#30815b", "#bbf7d0"],
  ["Blue", "#3975ad", "#bfdbfe"],
  ["Purple", "#8359af", "#ddd6fe"],
  ["Pink", "#b44d88", "#fbcfe8"],
  ["Red", "#bf5550", "#fecdd3"],
] as const;

function colorOptions(attribute: "cellTextColor" | "cellBackgroundColor") {
  const isText = attribute === "cellTextColor";
  return palette.map(([name, text, background]) => ({
    label: name,
    value: isText ? text : background,
    icon: isText ? LetterAUnderline : BucketPaint,
  }));
}

const formatGroups = {
  Color: [
    { title: "Text color", attribute: "cellTextColor", options: colorOptions("cellTextColor") },
    {
      title: "Background color",
      attribute: "cellBackgroundColor",
      options: colorOptions("cellBackgroundColor"),
    },
  ],
  Alignment: [
    {
      title: "Horizontal alignment",
      attribute: "align",
      options: [
        { label: "Align left", value: "left", icon: TextAlignLeft },
        { label: "Align center", value: "center", icon: TextAlignCenter },
        { label: "Align right", value: "right", icon: TextAlignRight },
      ],
    },
    {
      title: "Vertical alignment",
      attribute: "verticalAlign",
      options: [
        { label: "Align top", value: "top", icon: ObjectAlignTop },
        { label: "Align middle", value: "middle", icon: ObjectAlignCenterVertical },
        { label: "Align bottom", value: "bottom", icon: ObjectAlignBottom },
      ],
    },
  ],
} as const;

function selectionFormat(editor: Editor) {
  const { selection } = editor.state;
  const common = new Map<FormatAction["attribute"], string | null>();
  let allHeaders = selection instanceof CellSelection;
  if (selection instanceof CellSelection) {
    selection.forEachCell((node) => {
      allHeaders &&= node.type.spec.tableRole === "header_cell";
      for (const groups of Object.values(formatGroups)) {
        for (const { attribute } of groups) {
          const value =
            node.attrs[attribute] ??
            (attribute === "align" ? "left" : attribute === "verticalAlign" ? "top" : null);
          if (!common.has(attribute) || common.get(attribute) === value)
            common.set(attribute, value);
          else common.set(attribute, "mixed");
        }
      }
    });
  }
  return { common, allHeaders };
}

export function TableActionList({
  editor,
  kind,
  sortColumn,
  onAction,
  ownerId,
  onClose,
  onEditWidth,
}: TableActionListProps) {
  const t = useTranslations("EditorDraft.tableActions");
  const { common, allHeaders } = selectionFormat(editor);
  const narrow = useMediaQuery("(max-width: 600px)");
  const row = kind === "row";
  const axis = kind !== "cell";
  const rect =
    axis && editor.state.selection instanceof CellSelection ? selectedRect(editor.state) : null;
  const count = rect ? (row ? rect.bottom - rect.top : rect.right - rect.left) : 1;
  const scope = t(row ? "rowScope" : "columnScope", { count });
  const canSplit = !axis && applyTableAction(editor, kind, "split", false);
  const canMerge = !axis && applyTableAction(editor, kind, "merge", false);
  const atStart = rect && (row ? rect.top === 0 : rect.left === 0);
  const atEnd = rect && (row ? rect.bottom === rect.map.height : rect.right === rect.map.width);

  function item(
    action: Extract<TableAction, string>,
    label: string,
    Icon: typeof Plus,
    danger = false
  ) {
    return (
      <Dropdown.Item
        key={action}
        id={action}
        textValue={label}
        isDisabled={!applyTableAction(editor, kind, action, false, sortColumn)}
        variant={danger ? "danger" : undefined}
        className={action === "header" ? "ps-2.5! pe-7!" : undefined}
        onAction={() => onAction(action)}
      >
        <Icon aria-hidden="true" className="size-4 shrink-0" />
        <Label>{label}</Label>
        {action === "header" && <Dropdown.ItemIndicator className="start-auto! end-2.5!" />}
      </Dropdown.Item>
    );
  }

  function formatSections(name: keyof typeof formatGroups) {
    return formatGroups[name].map(({ title, attribute, options }) => {
      const current = options.find((option) => option.value === common.get(attribute));
      return (
        <Dropdown.Section
          key={attribute}
          aria-label={t(`labels.${title}`)}
          selectionMode="single"
          selectedKeys={current ? [`${attribute}-${current.label}`] : []}
        >
          <Header>{t(`labels.${title}`)}</Header>
          {options.map(({ label, value, icon: Icon }) => {
            const name = t(`labels.${label}`);
            const text =
              attribute === "cellTextColor"
                ? t("textColorValue", { color: name })
                : attribute === "cellBackgroundColor"
                  ? t("backgroundValue", { color: name })
                  : name;
            return (
              <Dropdown.Item
                key={label}
                id={`${attribute}-${label}`}
                textValue={text}
                onAction={() => onAction({ attribute, value })}
              >
                {attribute === "cellBackgroundColor" && value ? (
                  <span
                    aria-hidden="true"
                    className="size-4 rounded-sm border border-current/15"
                    style={{ backgroundColor: value }}
                  />
                ) : (
                  <Icon
                    aria-hidden="true"
                    className="size-4"
                    style={attribute === "cellTextColor" && value ? { color: value } : undefined}
                  />
                )}
                <Label>{text}</Label>
                <Dropdown.ItemIndicator />
              </Dropdown.Item>
            );
          })}
        </Dropdown.Section>
      );
    });
  }

  return (
    <div data-table-menu-owner={ownerId}>
      {rect && (
        <p className="text-muted px-3 pt-2 text-xs">
          {count > 1
            ? t("selected", { scope })
            : t(row ? "rowIndex" : "columnIndex", { index: (row ? rect.top : rect.left) + 1 })}
        </p>
      )}
      <Dropdown.Menu
        key="actions"
        shouldCloseOnSelect
        aria-label={t("actions")}
        autoFocus="first"
        onClose={onClose}
        className="w-56 max-w-full"
      >
        {axis && (
          <Dropdown.Section
            aria-label={t("headers")}
            selectionMode="multiple"
            selectedKeys={allHeaders ? ["header"] : []}
          >
            <Header>{t("headers")}</Header>
            {item(
              "header",
              t(row ? "headerRow" : "headerColumn", { count }),
              row ? LayoutHeader : LayoutHeaderColumns
            )}
          </Dropdown.Section>
        )}
        {axis && (
          <Dropdown.Section aria-label={t("arrange")}>
            <Header>{t("arrange")}</Header>
            {!atStart &&
              item(
                "move-before",
                row ? t("up", { scope }) : t("left", { scope }),
                row ? ArrowUp : ArrowLeft
              )}
            {!atEnd &&
              item(
                "move-after",
                row ? t("down", { scope }) : t("right", { scope }),
                row ? ArrowDown : ArrowRight
              )}
            {item("insert-before", row ? t("above") : t("before"), Plus)}
            {item("insert-after", row ? t("below") : t("after"), Plus)}
            {item("duplicate", t("duplicate", { scope }), Copy)}
          </Dropdown.Section>
        )}
        {kind === "column" && (
          <Dropdown.Section aria-label={t("sort")}>
            <Header>{t("sort")}</Header>
            {item("sort-asc", t("asc"), BarsAscendingAlignLeftArrowDown)}
            {item("sort-desc", t("desc"), BarsDescendingAlignLeftArrowDown)}
          </Dropdown.Section>
        )}
        {kind === "column" && (
          <Dropdown.Section aria-label={t("widths")}>
            <Header>{t("widths")}</Header>
            <Dropdown.Item id="set-column-width" textValue={t("width")} onAction={onEditWidth}>
              <ArrowsExpandHorizontal aria-hidden="true" className="size-4 shrink-0" />
              <Label>{t("width")}</Label>
            </Dropdown.Item>
            {item("distribute-columns", t("distribute"), ArrowsExpandHorizontal)}
            {item("fit-columns", t("fit"), ArrowsExpandHorizontal)}
            {item("reset-column-widths", t("reset"), Eraser)}
          </Dropdown.Section>
        )}
        {!axis && (canSplit || canMerge) && (
          <Dropdown.Section aria-label={t("structure")}>
            <Header>{t("structure")}</Header>
            {canSplit
              ? item("split", t("split"), ArrowsExpandHorizontal)
              : item("merge", t("merge"), LayoutCellsLarge)}
          </Dropdown.Section>
        )}
        <Dropdown.Section aria-label={t("format")}>
          <Header>{t("format")}</Header>
          {(["Color", "Alignment"] as const).map((name) => {
            const TriggerIcon = name === "Color" ? BucketPaint : TextAlignLeft;
            return (
              <Dropdown.SubmenuTrigger key={name}>
                <Dropdown.Item id={name} textValue={t(`labels.${name}`)}>
                  <TriggerIcon aria-hidden="true" className="size-4 shrink-0" />
                  <Label>{t(`labels.${name}`)}</Label>
                  <Dropdown.SubmenuIndicator />
                </Dropdown.Item>
                <Dropdown.Popover
                  placement={narrow ? "bottom start" : "right top"}
                  className="pointer-events-auto max-h-[min(24rem,75dvh)] w-56 overflow-y-auto data-[exiting=true]:pointer-events-none"
                >
                  <Dropdown.Menu
                    aria-label={t(`labels.${name}`)}
                    className="max-h-[min(24rem,75dvh)] overflow-y-auto"
                  >
                    {formatSections(name)}
                  </Dropdown.Menu>
                </Dropdown.Popover>
              </Dropdown.SubmenuTrigger>
            );
          })}
        </Dropdown.Section>
        <Dropdown.Section aria-label={t("contents")}>
          <Header>{t("contents")}</Header>
          {item(
            "clear",
            axis
              ? count > 1
                ? t("clearMany", { scope })
                : t("clearOne", { scope })
              : t("clearCells"),
            Eraser
          )}
        </Dropdown.Section>
        {axis && (
          <Dropdown.Section aria-label={t("deleteGroup")}>
            <Header>{t("deleteGroup")}</Header>
            {item("delete", t("delete", { scope }), TrashBin, true)}
            {item("delete-table", t("deleteTable"), TrashBin, true)}
          </Dropdown.Section>
        )}
      </Dropdown.Menu>
    </div>
  );
}
