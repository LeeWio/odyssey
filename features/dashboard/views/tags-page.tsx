"use client";

import {
  BarsDescendingAlignCenter,
  CirclePlus,
  Copy,
  LayoutColumns3,
  Pencil,
  Sliders,
  TrashBin,
} from "@/components/icons/gravity";
import {
  AlertDialog,
  Button,
  Chip,
  FieldError,
  Form,
  Input,
  Label,
  Modal,
  SearchField,
  Spinner,
  TextField,
} from "@heroui/react";
import { DataGrid, type DataGridColumn, type DataGridSortDescriptor } from "@heroui-pro/react";
import { type FormEvent, useCallback, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";

import {
  type TagRequest,
  type TagResponse,
  useCreateTagMutation,
  useDeleteTagMutation,
  useGetAllTagsQuery,
  useUpdateTagMutation,
} from "@/lib/features/tag";
import { toUrlSlug, validateUrlSlug } from "@/lib/utils/slug";
import {
  TranslationFields,
  type TranslationValues,
  compactTranslations,
  translationValues,
} from "@/components/content-translations/translation-fields";
import { IconButton } from "../icon-button";
import { usePortalContainer } from "../use-portal-container";

export function TagsPage() {
  const t = useTranslations("ContentTranslations");
  const dashboardT = useTranslations("Dashboard");
  const locale = useLocale();
  const portalContainer = usePortalContainer();

  const { data: tags = [], isLoading, error } = useGetAllTagsQuery();
  const [createTag, { isLoading: isCreating }] = useCreateTagMutation();
  const [updateTag, { isLoading: isUpdating }] = useUpdateTagMutation();
  const [deleteTag, { isLoading: isDeleting }] = useDeleteTagMutation();

  // Search & Filter State
  const [search, setSearch] = useState("");
  const [sortDescriptor, setSortDescriptor] = useState<DataGridSortDescriptor>({
    column: "id",
    direction: "ascending",
  });

  // Modal & Alert States
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isDeleteAlertOpen, setIsDeleteAlertOpen] = useState(false);

  // Editing State
  const [selectedTag, setSelectedTag] = useState<TagResponse | null>(null);

  // Form Fields
  const [formName, setFormName] = useState("");
  const [formSlug, setFormSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [formTranslations, setFormTranslations] = useState<TranslationValues>({ en: {} });
  const [translationLocale, setTranslationLocale] = useState<"zh" | "en">("zh");

  const translationFields = useMemo(
    () => [{ key: "name", label: t("name"), placeholder: t("namePlaceholder"), required: true }],
    [t]
  );

  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
  }, []);

  // Filter Tags
  const filteredTags = useMemo(() => {
    let result = [...tags];

    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (tag) => tag.name.toLowerCase().includes(q) || tag.slug.toLowerCase().includes(q)
      );
    }

    return result;
  }, [tags, search]);

  // Sort Tags
  const sortedTags = useMemo(() => {
    if (!sortDescriptor.column) return filteredTags;
    const col = sortDescriptor.column as keyof TagResponse;

    return [...filteredTags].sort((a, b) => {
      const first = a[col];
      const second = b[col];

      let cmp = 0;
      if (typeof first === "number" && typeof second === "number") {
        cmp = first - second;
      } else {
        cmp = String(first ?? "").localeCompare(String(second ?? ""));
      }

      const direction = sortDescriptor.direction === "descending" ? -1 : 1;
      return cmp * direction;
    });
  }, [filteredTags, sortDescriptor]);

  // Open Form Modal for Create
  const handleCreateOpen = () => {
    setSelectedTag(null);
    setFormName("");
    setFormSlug("");
    setSlugTouched(false);
    setFormTranslations({ en: {} });
    setTranslationLocale("zh");
    setIsFormModalOpen(true);
  };

  // Open Form Modal for Edit
  const handleEditClick = useCallback(
    (tag: TagResponse) => {
      setSelectedTag(tag);
      setFormName(tag.name);
      setFormSlug(tag.slug);
      setSlugTouched(true);
      setFormTranslations(translationValues(tag.translations, translationFields));
      setTranslationLocale("zh");
      setIsFormModalOpen(true);
    },
    [translationFields]
  );

  // Open Delete Confirmation
  const handleDeleteClick = useCallback((tag: TagResponse) => {
    setSelectedTag(tag);
    setIsDeleteAlertOpen(true);
  }, []);

  const handleNameChange = (value: string) => {
    setFormName(value);
    // Keep slug in sync while typing so Create does not validate an empty field.
    if (!slugTouched) {
      setFormSlug(toUrlSlug(value));
    }
  };

  // Form Submit (Create or Update)
  const handleFormSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const slug = formSlug.trim() || toUrlSlug(formName);
    if (!slugTouched && slug !== formSlug) {
      setFormSlug(slug);
    }
    const body: TagRequest = {
      name: formName.trim(),
      slug,
      translations: compactTranslations(formTranslations, "name") as TagRequest["translations"],
    };

    try {
      if (selectedTag) {
        await updateTag({ id: selectedTag.id, body }).unwrap();
      } else {
        await createTag(body).unwrap();
      }
      setIsFormModalOpen(false);
    } catch {
      // RTK Query's onQueryStarted already displays toast errors
    }
  };

  // Delete Tag
  const handleDeleteConfirm = async () => {
    if (!selectedTag) return;
    try {
      await deleteTag(selectedTag.id).unwrap();
      setIsDeleteAlertOpen(false);
    } catch {
      // Handled globally/in slice
    }
  };

  const columns = useMemo<DataGridColumn<TagResponse>[]>(
    () => [
      {
        accessorKey: "id",
        allowsSorting: true,
        cell: (item) => (
          <div className="flex items-center gap-2">
            <span className="font-medium tabular-nums">{item.id}</span>
            <Button
              isIconOnly
              aria-label={dashboardT("common.copyId")}
              size="sm"
              variant="ghost"
              onPress={() => void navigator.clipboard.writeText(String(item.id))}
            >
              <Copy className="text-muted size-3.5" />
            </Button>
          </div>
        ),
        header: dashboardT("common.id"),
        id: "id",
        isRowHeader: true,
        minWidth: 80,
      },
      {
        accessorKey: "name",
        allowsSorting: true,
        cell: (item) => <span className="text-xs font-medium">{item.name}</span>,
        header: dashboardT("common.name"),
        id: "name",
        minWidth: 180,
      },
      {
        accessorKey: "slug",
        allowsSorting: true,
        cell: (item) => item.slug,
        header: dashboardT("common.slug"),
        id: "slug",
        minWidth: 180,
      },
      {
        accessorKey: "createdAt",
        allowsSorting: true,
        cell: (item) => (
          <span className="text-muted text-xs tabular-nums">
            {new Date(item.createdAt).toLocaleDateString(locale, {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </span>
        ),
        header: dashboardT("common.createdAt"),
        id: "createdAt",
        minWidth: 200,
      },
      {
        align: "end",
        cell: (item) => (
          <div className="flex items-center justify-end gap-0.5">
            <IconButton
              label={dashboardT("tags.edit")}
              size="sm"
              variant="tertiary"
              onPress={() => handleEditClick(item)}
            >
              <Pencil className="size-4" />
            </IconButton>
            <IconButton
              label={dashboardT("tags.delete")}
              size="sm"
              variant="danger-soft"
              onPress={() => handleDeleteClick(item)}
            >
              <TrashBin className="size-4" />
            </IconButton>
          </div>
        ),
        header: dashboardT("common.actions"),
        id: "actions",
        minWidth: 120,
      },
    ],
    [dashboardT, handleEditClick, handleDeleteClick, locale]
  );

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 pt-4 pb-10">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-foreground text-base font-semibold">
              {dashboardT("tags.all")}
            </span>
            <Chip size="sm" variant="soft">
              {tags.length}
            </Chip>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="tertiary">
                <Sliders className="size-4" />
                {dashboardT("tags.filter")}
              </Button>
              <Button size="sm" variant="tertiary">
                <BarsDescendingAlignCenter className="size-4" />
                {dashboardT("tags.sort")}
              </Button>
              <Button size="sm" variant="tertiary">
                <LayoutColumns3 className="size-4" />
                {dashboardT("tags.columns")}
              </Button>
              <Button size="sm" onPress={handleCreateOpen}>
                <CirclePlus className="size-4" />
                {dashboardT("tags.add")}
              </Button>
            </div>
            <SearchField
              className="w-full sm:w-[220px]"
              name="tag-search"
              value={search}
              onChange={handleSearchChange}
            >
              <SearchField.Group>
                <SearchField.SearchIcon />
                <SearchField.Input placeholder={dashboardT("tags.search")} />
                <SearchField.ClearButton />
              </SearchField.Group>
            </SearchField>
          </div>
        </div>
      </div>

      {error ? (
        <div className="bg-danger-soft/10 border-danger/20 mt-4 flex flex-col items-center justify-center rounded-2xl border p-12 text-center">
          <p className="text-danger font-semibold">{dashboardT("tags.failed")}</p>
        </div>
      ) : (
        <DataGrid
          aria-label={dashboardT("tags.table")}
          columns={columns}
          contentClassName="min-w-[700px]"
          data={sortedTags}
          getRowId={(item) => item.id}
          isLoadingMore={isLoading}
          sortDescriptor={sortDescriptor}
          onSortChange={setSortDescriptor}
        />
      )}

      {/* Create / Edit Form Modal */}
      <Modal>
        <Modal.Backdrop
          isOpen={isFormModalOpen}
          onOpenChange={setIsFormModalOpen}
          variant="blur"
          UNSTABLE_portalContainer={portalContainer || undefined}
        >
          <Modal.Container size="sm">
            <Modal.Dialog className="sm:max-w-md" aria-label={dashboardT("tags.modal")}>
              <Modal.CloseTrigger />
              <Form onSubmit={handleFormSubmit}>
                <Modal.Header>
                  <Modal.Heading>
                    {selectedTag ? dashboardT("tags.edit") : dashboardT("tags.create")}
                  </Modal.Heading>
                  <p className="text-muted text-sm">
                    {selectedTag
                      ? dashboardT("tags.editDescription")
                      : dashboardT("tags.createDescription")}
                  </p>
                </Modal.Header>
                <Modal.Body className="flex flex-col gap-4">
                  <TranslationFields
                    fields={translationFields}
                    locale={translationLocale}
                    values={{ zh: { name: formName }, ...formTranslations }}
                    onChange={(locale, field, value) => {
                      if (locale === "zh") {
                        if (field === "name") handleNameChange(value);
                        return;
                      }
                      setFormTranslations((current) => ({
                        ...current,
                        [locale]: { ...current[locale], [field]: value },
                      }));
                    }}
                    onLocaleChange={setTranslationLocale}
                  />

                  <TextField
                    isRequired
                    name="slug"
                    type="text"
                    value={formSlug}
                    validate={(val) => validateUrlSlug(val)}
                    onChange={(value) => {
                      setSlugTouched(true);
                      setFormSlug(value);
                    }}
                  >
                    <Label className="text-sm font-medium">{dashboardT("common.slug")}</Label>
                    <Input variant="secondary" placeholder={dashboardT("tags.slugExample")} />
                    <FieldError />
                  </TextField>
                </Modal.Body>
                <Modal.Footer>
                  <Button slot="close" variant="tertiary" size="sm">
                    {dashboardT("common.cancel")}
                  </Button>
                  <Button type="submit" size="sm" isDisabled={isCreating || isUpdating}>
                    {(isCreating || isUpdating) && <Spinner size="sm" className="mr-1" />}
                    {selectedTag ? dashboardT("tags.save") : dashboardT("tags.create")}
                  </Button>
                </Modal.Footer>
              </Form>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>

      {/* Delete Confirmation Alert */}
      <AlertDialog>
        <AlertDialog.Backdrop
          isOpen={isDeleteAlertOpen}
          onOpenChange={setIsDeleteAlertOpen}
          variant="blur"
          UNSTABLE_portalContainer={portalContainer || undefined}
        >
          <AlertDialog.Container>
            <AlertDialog.Dialog
              className="sm:max-w-md"
              aria-label={dashboardT("tags.deleteQuestion")}
            >
              <AlertDialog.CloseTrigger />
              <AlertDialog.Header>
                <AlertDialog.Icon status="danger" />
                <AlertDialog.Heading>{dashboardT("tags.deleteQuestion")}</AlertDialog.Heading>
              </AlertDialog.Header>
              <AlertDialog.Body>
                <p className="text-sm">
                  {dashboardT("tags.deleteDescription")}{" "}
                  <strong className="text-foreground">&quot;{selectedTag?.name}&quot;</strong>? This
                </p>
              </AlertDialog.Body>
              <AlertDialog.Footer>
                <Button slot="close" variant="tertiary" size="sm">
                  {dashboardT("common.cancel")}
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onPress={handleDeleteConfirm}
                  isDisabled={isDeleting}
                >
                  {isDeleting && <Spinner size="sm" className="mr-1" />}
                  {dashboardT("common.delete")}
                </Button>
              </AlertDialog.Footer>
            </AlertDialog.Dialog>
          </AlertDialog.Container>
        </AlertDialog.Backdrop>
      </AlertDialog>
    </div>
  );
}
