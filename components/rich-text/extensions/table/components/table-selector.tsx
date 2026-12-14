"use client";

import { useTranslations } from "next-intl";

import { Button, Popover } from "@heroui/react";
import { LayoutCellsLarge } from "@/components/icons/gravity";
import { useState, type KeyboardEvent } from "react";

const MAX_ROWS = 10;
const MAX_COLS = 10;

interface TableSelectorProps {
  onSelect?: (rows: number, cols: number) => void;
}

export function TableSelector({ onSelect }: TableSelectorProps) {
  const t = useTranslations("EditorDraft");
  const [isOpen, setIsOpen] = useState(false);
  const [hoveredGrid, setHoveredGrid] = useState({
    rows: 0,
    cols: 0,
  });
  const isSelecting = hoveredGrid.rows > 0 && hoveredGrid.cols > 0;

  const highlightSize = (rows: number, cols: number) => {
    setHoveredGrid((current) =>
      current.rows === rows && current.cols === cols ? current : { rows, cols }
    );
  };

  const handleSelect = (rows: number, cols: number) => {
    handleOpenChange(false);

    requestAnimationFrame(() => {
      onSelect?.(rows, cols);
    });
  };

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (!open) highlightSize(0, 0);
  };

  const navigateGrid = (event: KeyboardEvent<HTMLButtonElement>, row: number, col: number) => {
    const next = {
      ArrowUp: [Math.max(1, row - 1), col],
      ArrowDown: [Math.min(MAX_ROWS, row + 1), col],
      ArrowLeft: [row, Math.max(1, col - 1)],
      ArrowRight: [row, Math.min(MAX_COLS, col + 1)],
      Home: [row, 1],
      End: [row, MAX_COLS],
    }[event.key];
    if (!next) return;
    event.preventDefault();
    const grid = event.currentTarget.closest('[role="grid"]');
    grid
      ?.querySelector<HTMLButtonElement>(`button[data-rows="${next[0]}"][data-cols="${next[1]}"]`)
      ?.focus();
  };

  return (
    <Popover isOpen={isOpen} onOpenChange={handleOpenChange}>
      <Button aria-label={t("toolbar.table")} size="sm" variant="ghost">
        <LayoutCellsLarge aria-hidden="true" className="h-4 w-4" />
        {t("slash.commands.table")}
      </Button>

      <Popover.Content placement="bottom">
        <Popover.Dialog className="flex w-max flex-col gap-3">
          <Popover.Arrow />

          <Popover.Heading aria-live="polite">
            {isSelecting ? t("toolbar.tableSize", hoveredGrid) : t("toolbar.table")}
          </Popover.Heading>

          <div
            role="grid"
            aria-label={t("toolbar.tableGrid")}
            className="grid gap-1"
            style={{ gridTemplateColumns: `repeat(${MAX_COLS}, 1fr)` }}
            onMouseLeave={() => highlightSize(0, 0)}
          >
            {Array.from({ length: MAX_ROWS }, (_, row) => (
              <div key={row} role="row" className="contents">
                {Array.from({ length: MAX_COLS }, (_, col) => {
                  const rows = row + 1;
                  const cols = col + 1;
                  const isActive = row < hoveredGrid.rows && col < hoveredGrid.cols;

                  return (
                    <div role="gridcell" key={col} className="contents">
                      <Button
                        excludeFromTabOrder={
                          rows !== (hoveredGrid.rows || 1) || cols !== (hoveredGrid.cols || 1)
                        }
                        type="button"
                        aria-label={t("toolbar.insertTableSize", { cols, rows })}
                        isIconOnly
                        size="sm"
                        variant={isActive ? "primary" : "secondary"}
                        className="size-5"
                        data-cols={cols}
                        data-rows={rows}
                        onKeyDown={(event) => navigateGrid(event, rows, cols)}
                        onFocus={() => highlightSize(rows, cols)}
                        onPress={() => handleSelect(rows, cols)}
                        onHoverStart={() => highlightSize(rows, cols)}
                      />
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
