"use client";

import type { DataGridColumn, DataGridSortDescriptor } from "@heroui-pro/react";

import {
  BarsDescendingAlignCenter,
  Copy,
  LayoutColumns3,
  Sliders,
} from "@/components/icons/gravity";
import { Avatar, Button, Chip, SearchField } from "@heroui/react";
import { DataGrid } from "@heroui-pro/react";
import { useTranslations } from "next-intl";
import { useCallback, useMemo, useState } from "react";

import { useGetAllUsersQuery, type UserResponse } from "@/lib/features/user";

import { RowActions } from "./employees-table-row-actions";

type MemberRow = {
  avatar: string;
  email: string;
  id: string;
  name: string;
  role: string;
  user: UserResponse;
  workerId: string;
  workerType: string;
};

export function EmployeesTable() {
  const t = useTranslations("Dashboard");
  const { data: users = [] } = useGetAllUsersQuery();
  const members = useMemo<MemberRow[]>(
    () =>
      users.map((user) => ({
        avatar: user.avatar ?? "",
        email: user.email,
        id: String(user.id),
        name: user.nickname || user.username,
        role: user.roles[0] ?? t("overview.member"),
        user,
        workerId: `#${user.id}`,
        workerType: user.status,
      })),
    [t, users]
  );
  const [search, setSearch] = useState("");
  const [sortDescriptor, setSortDescriptor] = useState<DataGridSortDescriptor>({
    column: "name",
    direction: "ascending",
  });

  // Derived during render — no useState + useEffect mirror.
  const filteredEmployees = useMemo<MemberRow[]>(() => {
    if (!search) return members;
    const q = search.toLowerCase();

    return members.filter(
      (employee) =>
        employee.name.toLowerCase().includes(q) ||
        employee.email.toLowerCase().includes(q) ||
        employee.workerId.toLowerCase().includes(q)
    );
  }, [members, search]);

  const sortedEmployees = useMemo<MemberRow[]>(() => {
    if (!sortDescriptor.column) return filteredEmployees;
    const column = sortDescriptor.column as keyof MemberRow;

    return [...filteredEmployees].sort((a, b) => {
      const first = String(a[column] ?? "");
      const second = String(b[column] ?? "");
      const direction = sortDescriptor.direction === "descending" ? -1 : 1;

      return first.localeCompare(second) * direction;
    });
  }, [filteredEmployees, sortDescriptor]);

  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
  }, []);

  const columns = useMemo<DataGridColumn<MemberRow>[]>(
    () => [
      {
        accessorKey: "workerId",
        allowsSorting: true,
        cell: (item) => (
          <div className="flex items-center gap-2">
            <span className="font-medium tabular-nums">{item.workerId}</span>
            <Button isIconOnly aria-label={t("common.copyId")} size="sm" variant="ghost">
              <Copy className="text-muted size-3.5" />
            </Button>
          </div>
        ),
        header: t("overview.workerId"),
        id: "workerId",
        isRowHeader: true,
        minWidth: 140,
      },
      {
        accessorKey: "name",
        allowsSorting: true,
        cell: (item) => (
          <div className="flex items-center gap-3">
            <Avatar className="size-8">
              <Avatar.Image alt={item.name} src={item.avatar} />
              <Avatar.Fallback>
                {item.name
                  .split(" ")
                  .map((part) => part[0])
                  .join("")}
              </Avatar.Fallback>
            </Avatar>
            <div className="flex min-w-0 flex-col">
              <span className="text-xs font-medium">{item.name}</span>
              <span className="text-muted text-xs">{item.email}</span>
            </div>
          </div>
        ),
        header: t("overview.member"),
        id: "name",
        minWidth: 220,
      },
      {
        accessorKey: "role",
        allowsSorting: true,
        header: t("overview.role"),
        id: "role",
        minWidth: 200,
      },
      {
        accessorKey: "workerType",
        allowsSorting: true,
        header: t("overview.workerType"),
        id: "workerType",
        minWidth: 120,
      },
      {
        align: "end",
        cell: (item) => <RowActions user={item.user} />,
        header: t("common.actions"),
        id: "actions",
        minWidth: 140,
      },
    ],
    [t]
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-foreground text-base font-semibold">
            {t("overview.allEmployees")}
          </span>
          <Chip size="sm" variant="soft">
            {members.length}
          </Chip>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="tertiary">
              <Sliders className="size-4" />
              {t("common.search")}
            </Button>
            <Button size="sm" variant="tertiary">
              <BarsDescendingAlignCenter className="size-4" />
              {t("common.actions")}
            </Button>
            <Button size="sm" variant="tertiary">
              <LayoutColumns3 className="size-4" />
              {t("overview.columns")}
            </Button>
          </div>
          <SearchField
            className="w-full sm:w-[220px]"
            name="employee-search"
            onChange={handleSearchChange}
          >
            <SearchField.Group>
              <SearchField.SearchIcon />
              <SearchField.Input placeholder={t("overview.searchEmployees")} />
              <SearchField.ClearButton />
            </SearchField.Group>
          </SearchField>
        </div>
      </div>

      <DataGrid
        aria-label={t("overview.employeesTable")}
        columns={columns}
        contentClassName="min-w-[700px]"
        data={sortedEmployees}
        getRowId={(item) => item.id}
        sortDescriptor={sortDescriptor}
        onSortChange={setSortDescriptor}
      />
    </div>
  );
}
