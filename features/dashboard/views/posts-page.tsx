"use client";

import type { DataGridColumn, DataGridSortDescriptor } from "@heroui-pro/react";
import type { ReactNode } from "react";
import type { Selection } from "react-aria-components";

import {
  Archive,
  ArrowDownToLine,
  BarsDescendingAlignCenter,
  CirclePlus,
  Copy,
  EllipsisVertical,
  Eye,
  Funnel,
  LayoutColumns3,
  Magnifier,
  Pencil,
  TrashBin,
} from "@/components/icons/gravity";
import {
  Alert,
  AlertDialog,
  Avatar,
  Button,
  Chip,
  Dropdown,
  Input,
  Label,
  Modal,
  Separator,
  Spinner,
  TextField,
  Tooltip,
} from "@heroui/react";
import { ActionBar, DataGrid, EmptyState } from "@heroui-pro/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";

import { NEW_RICH_TEXT_DRAFT_ID } from "@/components/rich-text/utils/editor-draft";
import { getApiErrorMessage } from "@/lib/api/errors";
import { useArchivePostMutation } from "@/lib/features/openapi";
import {
  postApi,
  type PostResponse,
  type PostStatus,
  useDeletePostMutation,
  useLazySearchAdminPostsQuery,
} from "@/lib/features/post";
import { openRichText } from "@/lib/features/ui";
import { useAppDispatch } from "@/lib/hooks";

import { downloadCsv } from "@/lib/features/dashboard/csv";
import { PostEntryContextDialog } from "./post-entry-context-dialog";
import { usePortalContainer } from "../use-portal-container";

const ALL_COLUMN_IDS = [
  "title",
  "status",
  "category",
  "series",
  "authorName",
  "views",
  "likesCount",
  "createdAt",
  "updatedAt",
  "actions",
] as const;

const STATUS_OPTIONS = [
  { id: "all", label: "allStages" },
  { id: "DRAFT", label: "draft" },
  { id: "PENDING_REVIEW", label: "review" },
  { id: "SCHEDULED", label: "scheduled" },
  { id: "PUBLISHED", label: "publishedStage" },
  { id: "REJECTED", label: "rejected" },
  { id: "ARCHIVED", label: "archived" },
] as const satisfies readonly { id: PostStatus | "all"; label: string }[];

const STATUS_COLORS: Record<string, "success" | "warning" | "danger" | "default"> = {
  ARCHIVED: "default",
  DRAFT: "warning",
  PENDING_REVIEW: "warning",
  PUBLISHED: "success",
  REJECTED: "danger",
  SCHEDULED: "default",
};

const COLUMN_OPTIONS = [
  { id: "title", label: "Article" },
  { id: "status", label: "Status" },
  { id: "category", label: "Category" },
  { id: "series", label: "Column" },
  { id: "authorName", label: "Author" },
  { id: "views", label: "Views" },
  { id: "likesCount", label: "Likes" },
  { id: "createdAt", label: "Published" },
  { id: "updatedAt", label: "Updated" },
  { id: "actions", label: "Row actions" },
] as const;

function canDeletePost(status: PostStatus) {
  return status === "DRAFT" || status === "REJECTED" || status === "ARCHIVED";
}

export function PostsPage() {
  const t = useTranslations("Dashboard");
  const locale = useLocale();
  const portalContainer = usePortalContainer();
  const dispatch = useAppDispatch();
  const pageSize = 30;
  const [sortDescriptor, setSortDescriptor] = useState<DataGridSortDescriptor>({
    column: "createdAt",
    direction: "descending",
  });
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<PostStatus | "all">("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [visibleColumns, setVisibleColumns] = useState<Selection>(new Set(ALL_COLUMN_IDS));
  const [selectedKeys, setSelectedKeys] = useState<Selection>(new Set());
  const [posts, setPosts] = useState<PostResponse[]>([]);
  const [totalPosts, setTotalPosts] = useState(0);
  const [nextPage, setNextPage] = useState(0);
  const requestSequence = useRef(0);
  const [loadPosts, { isFetching, isLoading }] = useLazySearchAdminPostsQuery();
  const [deletePost, { isLoading: isDeleting }] = useDeletePostMutation();
  const [isDeleteAlertOpen, setIsDeleteAlertOpen] = useState(false);
  const [postToDelete, setPostToDelete] = useState<PostResponse | null>(null);
  const [archivePost, { isLoading: isArchiving }] = useArchivePostMutation();
  const [postToEditContext, setPostToEditContext] = useState<PostResponse | null>(null);
  const [postToArchive, setPostToArchive] = useState<PostResponse | null>(null);
  const [archiveReason, setArchiveReason] = useState("");
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const statusOptions = useMemo(
    () => STATUS_OPTIONS.map(({ id, label }) => ({ id, label: t(`posts.${label}`) })),
    [t]
  );
  const columnOptions = useMemo(
    () =>
      COLUMN_OPTIONS.map((option) => ({
        ...option,
        label: t(
          `posts.${
            (
              {
                title: "article",
                status: "status",
                category: "category",
                series: "column",
                authorName: "author",
                views: "views",
                likesCount: "likes",
                createdAt: "published",
                updatedAt: "updated",
                actions: "rowActions",
              } as Record<string, string>
            )[option.id]
          }`
        ),
      })),
    [t]
  );

  const loadPage = useCallback(
    async (page: number, replace = false) => {
      const sequence = ++requestSequence.current;
      const response = await loadPosts({
        page,
        size: pageSize,
        status: statusFilter === "all" ? undefined : statusFilter,
        sort: sortDescriptor.column
          ? [
              `${sortDescriptor.column},${sortDescriptor.direction === "descending" ? "desc" : "asc"}`,
            ]
          : undefined,
      })
        .unwrap()
        .catch(() => null);

      if (!response || sequence !== requestSequence.current) return;

      setPosts((current) => {
        if (replace) return response.list;

        const existingIds = new Set(current.map((post) => post.id));
        return [...current, ...response.list.filter((post) => !existingIds.has(post.id))];
      });
      setNextPage(page + 1);
      setTotalPosts(response.total);
    },
    [loadPosts, sortDescriptor, statusFilter]
  );

  useEffect(() => {
    void loadPage(0, true);
  }, [loadPage]);

  function changeStatusFilter(value: PostStatus | "all") {
    if (value === statusFilter) return;
    requestSequence.current++;
    setSelectedKeys(new Set());
    setPosts([]);
    setTotalPosts(0);
    setNextPage(0);
    setStatusFilter(value);
  }

  const hasMore = posts.length < totalPosts;
  const handleLoadMore = useCallback(() => {
    if (!isFetching && hasMore) void loadPage(nextPage);
  }, [hasMore, isFetching, loadPage, nextPage]);

  const openEditor = useCallback(
    (post?: PostResponse) => {
      dispatch(
        post
          ? openRichText({ activeId: post.id.toString(), isReadOnly: false })
          : openRichText({
              activeId: NEW_RICH_TEXT_DRAFT_ID,
              initialValue: null,
              isReadOnly: false,
            })
      );
    },
    [dispatch]
  );

  const categories = useMemo(
    () => [...new Set(posts.map((post) => post.category?.name).filter(Boolean) as string[])],
    [posts]
  );
  const filteredPosts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return posts.filter((post) => {
      const matchesQuery =
        !normalizedQuery ||
        [post.title, post.slug, post.category?.name || "", post.authorName || ""].some((value) =>
          value.toLowerCase().includes(normalizedQuery)
        );
      const matchesStatus = statusFilter === "all" || post.status === statusFilter;
      const matchesCategory = categoryFilter === "all" || post.category?.name === categoryFilter;

      return matchesQuery && matchesStatus && matchesCategory;
    });
  }, [categoryFilter, posts, query, statusFilter]);
  const totalViews = filteredPosts.reduce((sum, post) => sum + post.views, 0);
  const selectedIds = useMemo(
    () =>
      selectedKeys === "all"
        ? new Set(filteredPosts.map((post) => String(post.id)))
        : new Set([...selectedKeys].map(String)),
    [filteredPosts, selectedKeys]
  );
  const selectedCount = selectedIds.size;
  const firstSelectedPost = filteredPosts.find((post) => selectedIds.has(String(post.id)));

  const openArchiveDialog = useCallback((post: PostResponse) => {
    setPostToArchive(post);
    setArchiveReason("");
    setArchiveError(null);
  }, []);

  async function confirmArchive() {
    const reason = archiveReason.trim();
    if (!postToArchive || !reason || isArchiving) return;
    const { id } = postToArchive;
    setArchiveError(null);
    try {
      await archivePost({ id, body: { reason } }).unwrap();
      setPosts((current) =>
        current.map((post) => (post.id === id ? { ...post, status: "ARCHIVED" } : post))
      );
      dispatch(
        postApi.util.invalidateTags([
          { type: "Post", id },
          { type: "Post", id: "LIST" },
          { type: "Post", id: "DIGEST" },
        ])
      );
      setPostToArchive(null);
    } catch (error) {
      setArchiveError(getApiErrorMessage(error, t("posts.archiveFailed")));
    }
  }

  const columns = useMemo<DataGridColumn<PostResponse>[]>(() => {
    const visibleColumnSet =
      visibleColumns === "all" ? new Set<string>(ALL_COLUMN_IDS) : (visibleColumns as Set<string>);
    const allColumns: DataGridColumn<PostResponse>[] = [
      {
        align: "end",
        allowsResizing: false,
        cell: (post) => (
          <PostRowMenu
            portalContainer={portalContainer}
            onArchive={post.status === "PUBLISHED" ? () => openArchiveDialog(post) : undefined}
            onCopy={() => void navigator.clipboard.writeText(post.slug)}
            onDelete={
              canDeletePost(post.status)
                ? () => {
                    setPostToDelete(post);
                    setIsDeleteAlertOpen(true);
                  }
                : undefined
            }
            onEdit={() => openEditor(post)}
            onEditContext={
              post.status === "PUBLISHED" ? () => setPostToEditContext(post) : undefined
            }
            t={t}
          />
        ),
        header: "",
        id: "actions",
        minWidth: 48,
        pinned: "start",
        width: 48,
      },
      {
        accessorKey: "title",
        allowsResizing: true,
        allowsSorting: true,
        cell: (post) => (
          <Tooltip delay={400}>
            <div className="flex w-full min-w-0 items-center gap-2">
              <Avatar className="size-5" size="sm">
                {post.coverImage ? <Avatar.Image alt="" src={post.coverImage} /> : null}
                <Avatar.Fallback className="text-[9px]">{initials(post.title)}</Avatar.Fallback>
              </Avatar>
              <div className="flex min-w-0 flex-1 flex-col items-start text-left leading-tight">
                <span className="block w-full truncate text-xs font-medium">{post.title}</span>
                <span className="text-muted block w-full truncate text-[11px]">/{post.slug}</span>
              </div>
            </div>
            <Tooltip.Content>
              <p className="text-sm font-medium">{post.title}</p>
              <p className="text-muted text-xs">/{post.slug}</p>
            </Tooltip.Content>
          </Tooltip>
        ),
        header: t("posts.article"),
        headerClassName: "whitespace-nowrap",
        id: "title",
        isRowHeader: true,
        minWidth: 280,
        pinned: "start",
      },
      {
        accessorKey: "status",
        allowsResizing: true,
        allowsSorting: true,
        cell: (post) => (
          <Chip
            className="shrink-0 whitespace-nowrap"
            color={STATUS_COLORS[post.status]}
            size="sm"
            variant="soft"
          >
            {statusLabel(post.status, statusOptions)}
          </Chip>
        ),
        header: t("posts.status"),
        headerClassName: "whitespace-nowrap",
        id: "status",
        minWidth: 88,
        width: 96,
      },
      {
        allowsResizing: true,
        cell: (post) => (
          <div className="flex max-w-full flex-nowrap items-center gap-1 overflow-hidden">
            {post.category ? (
              <Chip className="shrink-0 whitespace-nowrap" size="sm" variant="soft">
                {post.category.name}
              </Chip>
            ) : (
              <span className="text-muted text-xs">{t("posts.none")}</span>
            )}
          </div>
        ),
        header: t("posts.category"),
        headerClassName: "whitespace-nowrap",
        id: "category",
        minWidth: 120,
        width: 160,
      },
      {
        allowsResizing: true,
        cell: (post) =>
          post.series ? (
            <span className="block truncate text-xs">{post.series.name}</span>
          ) : (
            <span className="text-muted text-xs">{t("posts.none")}</span>
          ),
        header: t("posts.column"),
        headerClassName: "whitespace-nowrap",
        id: "series",
        minWidth: 96,
        width: 120,
      },
      {
        accessorKey: "authorName",
        allowsResizing: true,
        allowsSorting: true,
        cell: (post) => (
          <div className="flex items-center gap-2">
            <Avatar className="size-5" size="sm">
              {post.authorAvatar ? (
                <Avatar.Image alt={post.authorName || t("posts.author")} src={post.authorAvatar} />
              ) : null}
              <Avatar.Fallback className="text-[9px]">
                {initials(post.authorName || "A")}
              </Avatar.Fallback>
            </Avatar>
            <span className="text-xs">{post.authorName || t("ArticleCard.unknownAuthor")}</span>
          </div>
        ),
        header: t("posts.author"),
        headerClassName: "whitespace-nowrap",
        id: "authorName",
        minWidth: 140,
        width: 168,
      },
      {
        accessorKey: "views",
        align: "end",
        allowsResizing: true,
        allowsSorting: true,
        cell: (post) => <span className="font-medium tabular-nums">{post.views}</span>,
        header: t("posts.views"),
        headerClassName: "whitespace-nowrap",
        id: "views",
        minWidth: 80,
        width: 96,
      },
      {
        accessorKey: "likesCount",
        align: "end",
        allowsResizing: true,
        allowsSorting: true,
        cell: (post) => <span className="tabular-nums">{post.likesCount}</span>,
        header: t("posts.likes"),
        headerClassName: "whitespace-nowrap",
        id: "likesCount",
        minWidth: 72,
        width: 88,
      },
      {
        accessorKey: "createdAt",
        allowsResizing: true,
        allowsSorting: true,
        cell: (post) => (
          <span className="text-muted text-xs whitespace-nowrap">
            {new Date(post.createdAt).toLocaleDateString(locale, {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </span>
        ),
        header: t("posts.published"),
        headerClassName: "whitespace-nowrap",
        id: "createdAt",
        minWidth: 100,
        width: 108,
      },
      {
        accessorKey: "updatedAt",
        allowsResizing: true,
        allowsSorting: true,
        cell: (post) => (
          <span className="text-muted text-xs whitespace-nowrap">
            {new Date(post.updatedAt).toLocaleDateString(locale, {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </span>
        ),
        header: t("posts.updated"),
        headerClassName: "whitespace-nowrap",
        id: "updatedAt",
        minWidth: 100,
        width: 108,
      },
    ];

    return allColumns.filter((column) => visibleColumnSet.has(column.id));
  }, [locale, openArchiveDialog, openEditor, portalContainer, statusOptions, t, visibleColumns]);

  const exportPosts = (records: readonly PostResponse[]) => {
    downloadCsv("posts.csv", [
      [
        "Title",
        "Slug",
        "Status",
        "Category",
        "Column",
        "Author",
        "Views",
        "Likes",
        "Created",
        "Updated",
      ],
      ...records.map((post) => [
        post.title,
        post.slug,
        post.status,
        post.category?.name ?? "",
        post.series?.name ?? "",
        post.authorName ?? "",
        post.views,
        post.likesCount,
        post.createdAt,
        post.updatedAt,
      ]),
    ]);
  };

  return (
    <>
      <main className="flex h-full min-h-0 w-full min-w-0 flex-1 flex-col gap-3 overflow-hidden px-6 pt-4 pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <FilterSearch portalContainer={portalContainer} query={query} t={t} onChange={setQuery} />
          <FilterMenu
            icon={<BarsDescendingAlignCenter className="size-4" />}
            label={t("posts.sortPublished")}
            options={[
              { id: "descending", label: t("posts.newestFirst") },
              { id: "ascending", label: t("posts.oldestFirst") },
            ]}
            portalContainer={portalContainer}
            selected={sortDescriptor.direction}
            onChange={(direction) =>
              setSortDescriptor({
                column: "createdAt",
                direction: direction as "ascending" | "descending",
              })
            }
          />
          <FilterMenu
            icon={<Funnel className="size-4" />}
            label={
              statusFilter === "all" ? t("posts.stage") : statusLabel(statusFilter, statusOptions)
            }
            options={statusOptions}
            portalContainer={portalContainer}
            selected={statusFilter}
            onChange={(value) => changeStatusFilter(value as PostStatus | "all")}
          />
          <FilterMenu
            icon={<Funnel className="size-4" />}
            label={categoryFilter === "all" ? t("posts.category") : categoryFilter}
            options={[
              { id: "all", label: t("posts.allCategories") },
              ...categories.map((category) => ({ id: category, label: category })),
            ]}
            portalContainer={portalContainer}
            selected={categoryFilter}
            onChange={setCategoryFilter}
          />
          <div className="ml-auto flex items-center gap-2">
            <Button size="sm" onPress={() => openEditor()}>
              <CirclePlus className="size-4" />
              {t("posts.newArticle")}
            </Button>
            <Button size="sm" variant="ghost" onPress={() => exportPosts(filteredPosts)}>
              <ArrowDownToLine className="size-4" />
              {t("posts.exportCsv")}
            </Button>
            <Dropdown>
              <Button size="sm" variant="tertiary">
                <LayoutColumns3 className="size-4" />
                {t("posts.display")}
              </Button>
              <Dropdown.Popover UNSTABLE_portalContainer={portalContainer || undefined}>
                <Dropdown.Menu
                  disallowEmptySelection
                  selectedKeys={visibleColumns}
                  selectionMode="multiple"
                  onSelectionChange={setVisibleColumns}
                >
                  {columnOptions.map((option) => (
                    <Dropdown.Item key={option.id} id={option.id} textValue={option.label}>
                      <Label>{option.label}</Label>
                      <Dropdown.ItemIndicator />
                    </Dropdown.Item>
                  ))}
                </Dropdown.Menu>
              </Dropdown.Popover>
            </Dropdown>
          </div>
        </div>

        <div className="flex min-h-0 max-w-full min-w-0 flex-1 flex-col gap-2 overflow-hidden">
          <DataGrid
            allowsColumnResize
            showSelectionCheckboxes
            aria-label={t("posts.table")}
            className="min-h-0 max-w-full min-w-0 flex-1 [&_.table__column]:sticky [&_.table__column]:top-0 [&_.table__column]:z-[3]"
            columns={columns}
            contentClassName="w-max min-w-full"
            data={filteredPosts}
            getRowId={(post) => String(post.id)}
            headingHeight={40}
            isLoadingMore={isLoading || isFetching}
            loadMoreContent={<Spinner size="sm" />}
            rowHeight={56}
            scrollContainerClassName="h-full min-h-0 overflow-auto"
            selectedKeys={selectedKeys}
            selectionMode="multiple"
            sortDescriptor={sortDescriptor}
            variant="primary"
            virtualized
            renderEmptyState={() => (
              <div className="py-8">
                <EmptyState size="sm">
                  <EmptyState.Header>
                    <EmptyState.Media variant="icon">
                      <Magnifier />
                    </EmptyState.Media>
                    <EmptyState.Title>{t("posts.noPosts")}</EmptyState.Title>
                    <EmptyState.Description>{t("posts.clearFilters")}</EmptyState.Description>
                  </EmptyState.Header>
                  <EmptyState.Content>
                    <Button
                      size="sm"
                      variant="outline"
                      onPress={() => {
                        setQuery("");
                        changeStatusFilter("all");
                        setCategoryFilter("all");
                      }}
                    >
                      {t("posts.clearFilters")}
                    </Button>
                  </EmptyState.Content>
                </EmptyState>
              </div>
            )}
            onLoadMore={hasMore ? handleLoadMore : undefined}
            onSelectionChange={setSelectedKeys}
            onSortChange={setSortDescriptor}
          />
          <div className="text-muted flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-xs">
            <span>
              {t("posts.countSummary", { visible: filteredPosts.length, total: totalPosts })}
            </span>
            <span>
              {t("posts.views")} {totalViews.toLocaleString(locale)}
            </span>
          </div>
        </div>
      </main>

      {postToEditContext && (
        <PostEntryContextDialog
          key={postToEditContext.id}
          id={postToEditContext.id}
          onClose={() => setPostToEditContext(null)}
          onSaved={(saved) =>
            setPosts((current) => current.map((post) => (post.id === saved.id ? saved : post)))
          }
        />
      )}

      <ActionBar aria-label={t("posts.bulkActions")} isOpen={selectedCount > 0}>
        <ActionBar.Prefix>
          <Chip className="shrink-0 tabular-nums" size="sm">
            {t("users.selected", { count: selectedCount })}
          </Chip>
        </ActionBar.Prefix>
        <Separator />
        <ActionBar.Content>
          <Button
            aria-label={t("posts.export")}
            size="sm"
            variant="ghost"
            onPress={() =>
              exportPosts(filteredPosts.filter((post) => selectedIds.has(String(post.id))))
            }
          >
            <ArrowDownToLine />
            <span>{t("posts.export")}</span>
          </Button>
          <Button
            aria-label={t("common.delete")}
            isDisabled={!firstSelectedPost || !canDeletePost(firstSelectedPost.status)}
            size="sm"
            variant="danger-soft"
            onPress={() => {
              if (!firstSelectedPost || !canDeletePost(firstSelectedPost.status)) return;
              setPostToDelete(firstSelectedPost);
              setIsDeleteAlertOpen(true);
            }}
          >
            <TrashBin />
            <span>{t("common.delete")}</span>
          </Button>
        </ActionBar.Content>
        <Separator />
        <ActionBar.Suffix>
          <Button
            isIconOnly
            aria-label={t("posts.clearSelection")}
            size="sm"
            variant="ghost"
            onPress={() => setSelectedKeys(new Set())}
          >
            <span className="text-sm">×</span>
          </Button>
        </ActionBar.Suffix>
      </ActionBar>

      <Modal>
        <Modal.Backdrop
          UNSTABLE_portalContainer={portalContainer || undefined}
          isDismissable={!isArchiving}
          isKeyboardDismissDisabled={isArchiving}
          isOpen={postToArchive !== null}
          onOpenChange={(open) => {
            if (!open && !isArchiving) setPostToArchive(null);
          }}
        >
          <Modal.Container>
            <Modal.Dialog className="sm:max-w-md">
              <Modal.CloseTrigger isDisabled={isArchiving} />
              <Modal.Header>
                <Modal.Heading>{t("posts.archiveArticle")}</Modal.Heading>
              </Modal.Header>
              <Modal.Body className="flex flex-col gap-4">
                <p className="text-sm">
                  {t("posts.archiveArticleDescription", { title: postToArchive?.title ?? "" })}
                </p>
                <TextField
                  isDisabled={isArchiving}
                  isRequired
                  value={archiveReason}
                  onChange={setArchiveReason}
                >
                  <Label>{t("posts.archiveReason")}</Label>
                  <Input maxLength={1000} />
                </TextField>
                {archiveError ? (
                  <Alert role="alert" status="danger">
                    <Alert.Content>
                      <Alert.Description>{archiveError}</Alert.Description>
                    </Alert.Content>
                  </Alert>
                ) : null}
              </Modal.Body>
              <Modal.Footer>
                <Button isDisabled={isArchiving} slot="close" size="sm" variant="tertiary">
                  {t("common.cancel")}
                </Button>
                <Button
                  isDisabled={!archiveReason.trim()}
                  isPending={isArchiving}
                  size="sm"
                  onPress={() => void confirmArchive()}
                >
                  {t("posts.archiveArticle")}
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>

      <AlertDialog>
        <AlertDialog.Backdrop
          isOpen={isDeleteAlertOpen}
          variant="blur"
          UNSTABLE_portalContainer={portalContainer || undefined}
          onOpenChange={setIsDeleteAlertOpen}
        >
          <AlertDialog.Container>
            <AlertDialog.Dialog aria-label={t("posts.deleteArticle")} className="sm:max-w-md">
              <AlertDialog.CloseTrigger />
              <AlertDialog.Header>
                <AlertDialog.Icon status="danger" />
                <AlertDialog.Heading>{t("posts.deleteArticleQuestion")}</AlertDialog.Heading>
              </AlertDialog.Header>
              <AlertDialog.Body>
                <p className="text-sm">
                  Are you sure you want to delete the article{" "}
                  <strong className="text-foreground">&quot;{postToDelete?.title}&quot;</strong>?
                  This action cannot be undone.
                </p>
              </AlertDialog.Body>
              <AlertDialog.Footer>
                <Button slot="close" size="sm" variant="tertiary">
                  {t("common.cancel")}
                </Button>
                <Button
                  isDisabled={isDeleting}
                  size="sm"
                  variant="danger"
                  onPress={async () => {
                    if (!postToDelete) return;
                    await deletePost(postToDelete.id).unwrap();
                    setPosts((current) => current.filter((post) => post.id !== postToDelete.id));
                    setTotalPosts((current) => Math.max(0, current - 1));
                    setSelectedKeys(new Set());
                    setIsDeleteAlertOpen(false);
                    setPostToDelete(null);
                  }}
                >
                  {isDeleting ? <Spinner size="sm" className="mr-1" /> : null}
                  {t("common.delete")}
                </Button>
              </AlertDialog.Footer>
            </AlertDialog.Dialog>
          </AlertDialog.Container>
        </AlertDialog.Backdrop>
      </AlertDialog>
    </>
  );
}

function FilterSearch({
  onChange,
  portalContainer,
  query,
  t,
}: {
  onChange: (value: string) => void;
  portalContainer: HTMLElement | null;
  query: string;
  t: ReturnType<typeof useTranslations>;
}) {
  return (
    <Dropdown>
      <Button size="sm" variant="tertiary">
        <Funnel className="size-4" />
        {query || t("posts.filterSearch")}
      </Button>
      <Dropdown.Popover UNSTABLE_portalContainer={portalContainer || undefined}>
        <div className="px-2 pt-2">
          <input
            aria-label={t("posts.filterSearch")}
            className="border-border bg-surface text-foreground w-full rounded-lg border px-3 py-2 text-sm outline-none"
            placeholder={t("posts.search")}
            value={query}
            onChange={(event) => onChange(event.target.value)}
          />
        </div>
        <Dropdown.Menu
          disabledKeys={query ? [] : ["clear"]}
          onAction={(key) => {
            if (key === "clear") onChange("");
          }}
        >
          <Dropdown.Item id="clear" textValue={t("common.clear")}>
            <Label>{t("common.clear")}</Label>
          </Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}

function FilterMenu({
  icon,
  label,
  onChange,
  options,
  portalContainer,
  selected,
}: {
  icon: ReactNode;
  label: string;
  onChange: (value: string) => void;
  options: readonly { id: string; label: string }[];
  portalContainer: HTMLElement | null;
  selected: string;
}) {
  return (
    <Dropdown>
      <Button size="sm" variant="tertiary">
        {icon}
        {label}
      </Button>
      <Dropdown.Popover UNSTABLE_portalContainer={portalContainer || undefined}>
        <Dropdown.Menu
          disallowEmptySelection
          selectedKeys={new Set([selected])}
          selectionMode="single"
          onSelectionChange={(keys) => {
            const value = [...keys][0];
            if (value) onChange(String(value));
          }}
        >
          {options.map((option) => (
            <Dropdown.Item key={option.id} id={option.id} textValue={option.label}>
              <Label>{option.label}</Label>
              <Dropdown.ItemIndicator />
            </Dropdown.Item>
          ))}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}

function PostRowMenu({
  onArchive,
  onCopy,
  onDelete,
  onEdit,
  onEditContext,
  portalContainer,
  t,
}: {
  onArchive?: () => void;
  onCopy: () => void;
  onDelete?: () => void;
  onEdit: () => void;
  onEditContext?: () => void;
  portalContainer: HTMLElement | null;
  t: ReturnType<typeof useTranslations>;
}) {
  const entryContext = useTranslations("EntryContext");
  return (
    <Dropdown>
      <Button isIconOnly aria-label={t("posts.articleActions")} size="sm" variant="ghost">
        <EllipsisVertical className="size-4" />
      </Button>
      <Dropdown.Popover UNSTABLE_portalContainer={portalContainer || undefined}>
        <Dropdown.Menu>
          <Dropdown.Item id="open" textValue={t("posts.openArticle")} onAction={onEdit}>
            <Eye className="size-4" />
            <Label>{t("posts.openArticle")}</Label>
          </Dropdown.Item>
          <Dropdown.Item id="edit" textValue={t("posts.editArticle")} onAction={onEdit}>
            <Pencil className="size-4" />
            <Label>{t("posts.editArticle")}</Label>
          </Dropdown.Item>
          {onEditContext && (
            <Dropdown.Item
              id="entry-context"
              textValue={entryContext("edit")}
              onAction={onEditContext}
            >
              <Label>{entryContext("edit")}</Label>
            </Dropdown.Item>
          )}
          <Dropdown.Item id="copy" textValue={t("posts.copySlug")} onAction={onCopy}>
            <Copy className="size-4" />
            <Label>{t("posts.copySlug")}</Label>
          </Dropdown.Item>
          {onArchive || onDelete ? <Separator /> : null}
          {onArchive ? (
            <Dropdown.Item id="archive" textValue={t("posts.archiveArticle")} onAction={onArchive}>
              <Archive className="size-4" />
              <Label>{t("posts.archiveArticle")}</Label>
            </Dropdown.Item>
          ) : null}
          {onDelete ? (
            <Dropdown.Item
              id="delete"
              textValue={t("common.delete")}
              variant="danger"
              onAction={onDelete}
            >
              <TrashBin className="size-4" />
              <Label>{t("common.delete")}</Label>
            </Dropdown.Item>
          ) : null}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}

function initials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function statusLabel(status: string, options: readonly { id: string; label: string }[]): string {
  return options.find((option) => option.id === status)?.label ?? status;
}
