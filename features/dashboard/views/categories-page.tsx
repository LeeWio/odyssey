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
  type CategoryRequest,
  type CategoryResponse,
  useCreateCategoryMutation,
  useDeleteCategoryMutation,
  useGetCategoriesQuery,
  useUpdateCategoryMutation,
} from "@/lib/features/category";
import { toUrlSlug, validateUrlSlug } from "@/lib/utils/slug";
import {
  TranslationFields,
  type TranslationValues,
  compactTranslations,
  translationValues,
} from "@/components/content-translations/translation-fields";
import { IconButton } from "../icon-button";
import { usePortalContainer } from "../use-portal-container";

export function CategoriesPage() {
  const t = useTranslations("ContentTranslations");
  const dashboardT = useTranslations("Dashboard");
  const locale = useLocale();
  const portalContainer = usePortalContainer();

  const { data: categories = [], isLoading, error } = useGetCategoriesQuery();
  const [createCategory, { isLoading: isCreating }] = useCreateCategoryMutation();
  const [updateCategory, { isLoading: isUpdating }] = useUpdateCategoryMutation();
  const [deleteCategory, { isLoading: isDeleting }] = useDeleteCategoryMutation();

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
  const [selectedCategory, setSelectedCategory] = useState<CategoryResponse | null>(null);

  // Form Fields
  const [formName, setFormName] = useState("");
  const [formSlug, setFormSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [formDescription, setFormDescription] = useState("");
  const [formTranslations, setFormTranslations] = useState<TranslationValues>({ en: {} });
  const [translationLocale, setTranslationLocale] = useState<"zh" | "en">("zh");

  const translationFields = useMemo(
    () => [
      { key: "name", label: t("name"), placeholder: t("namePlaceholder"), required: true },
      {
        key: "description",
        label: t("descriptionField"),
        placeholder: t("descriptionPlaceholder"),
        multiline: true,
      },
    ],
    [t]
  );

  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
  }, []);

  // Filter Categories
  const filteredCategories = useMemo(() => {
    let result = [...categories];

    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (cat) =>
          cat.name.toLowerCase().includes(q) ||
          cat.slug.toLowerCase().includes(q) ||
          cat.description?.toLowerCase().includes(q)
      );
    }

    return result;
  }, [categories, search]);

  // Sort Categories
  const sortedCategories = useMemo(() => {
    if (!sortDescriptor.column) return filteredCategories;
    const col = sortDescriptor.column as keyof CategoryResponse;

    return [...filteredCategories].sort((a, b) => {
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
  }, [filteredCategories, sortDescriptor]);

  // Open Form Modal for Create
  const handleCreateOpen = () => {
    setSelectedCategory(null);
    setFormName("");
    setFormSlug("");
    setSlugTouched(false);
    setFormDescription("");
    setFormTranslations({ en: {} });
    setTranslationLocale("zh");
    setIsFormModalOpen(true);
  };

  // Open Form Modal for Edit
  const handleEditClick = useCallback(
    (category: CategoryResponse) => {
      setSelectedCategory(category);
      setFormName(category.name);
      setFormSlug(category.slug);
      setSlugTouched(true);
      setFormDescription(category.description || "");
      setFormTranslations(translationValues(category.translations, translationFields));
      setTranslationLocale("zh");
      setIsFormModalOpen(true);
    },
    [translationFields]
  );

  // Open Delete Confirmation
  const handleDeleteClick = useCallback((category: CategoryResponse) => {
    setSelectedCategory(category);
    setIsDeleteAlertOpen(true);
  }, []);

  const handleNameChange = (value: string) => {
    setFormName(value);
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
    const body: CategoryRequest = {
      name: formName.trim(),
      slug,
      description: formDescription.trim(),
      translations: compactTranslations(
        formTranslations,
        "name"
      ) as CategoryRequest["translations"],
    };

    try {
      if (selectedCategory) {
        await updateCategory({ id: selectedCategory.id, body }).unwrap();
      } else {
        await createCategory(body).unwrap();
      }
      setIsFormModalOpen(false);
    } catch {
      // RTK Query's onQueryStarted already displays toast errors
    }
  };

  // Delete Category
  const handleDeleteConfirm = async () => {
    if (!selectedCategory) return;
    try {
      await deleteCategory(selectedCategory.id).unwrap();
      setIsDeleteAlertOpen(false);
    } catch {
      // Handled globally/in slice
    }
  };

  const columns = useMemo<DataGridColumn<CategoryResponse>[]>(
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
        minWidth: 160,
      },
      {
        accessorKey: "slug",
        allowsSorting: true,
        cell: (item) => item.slug,
        header: dashboardT("common.slug"),
        id: "slug",
        minWidth: 160,
      },
      {
        accessorKey: "description",
        allowsSorting: false,
        cell: (item) => <span className="text-muted text-xs">{item.description || "-"}</span>,
        header: dashboardT("common.description"),
        id: "description",
        minWidth: 260,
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
        minWidth: 140,
      },
      {
        align: "end",
        cell: (item) => (
          <div className="flex items-center justify-end gap-0.5">
            <IconButton
              label={dashboardT("categories.edit")}
              size="sm"
              variant="tertiary"
              onPress={() => handleEditClick(item)}
            >
              <Pencil className="size-4" />
            </IconButton>
            <IconButton
              label={dashboardT("categories.delete")}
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
              {dashboardT("categories.all")}
            </span>
            <Chip size="sm" variant="soft">
              {categories.length}
            </Chip>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="tertiary">
                <Sliders className="size-4" />
                {dashboardT("categories.filter")}
              </Button>
              <Button size="sm" variant="tertiary">
                <BarsDescendingAlignCenter className="size-4" />
                {dashboardT("categories.sort")}
              </Button>
              <Button size="sm" variant="tertiary">
                <LayoutColumns3 className="size-4" />
                {dashboardT("categories.columns")}
              </Button>
              <Button size="sm" onPress={handleCreateOpen}>
                <CirclePlus className="size-4" />
                {dashboardT("categories.add")}
              </Button>
            </div>
            <SearchField
              className="w-full sm:w-55"
              name="category-search"
              value={search}
              onChange={handleSearchChange}
            >
              <SearchField.Group>
                <SearchField.SearchIcon />
                <SearchField.Input placeholder={dashboardT("categories.search")} />
                <SearchField.ClearButton />
              </SearchField.Group>
            </SearchField>
          </div>
        </div>
      </div>

      {error ? (
        <div className="bg-danger-soft/10 border-danger/20 mt-4 flex flex-col items-center justify-center rounded-2xl border p-12 text-center">
          <p className="text-danger font-semibold">{dashboardT("categories.failed")}</p>
        </div>
      ) : (
        <DataGrid
          aria-label={dashboardT("categories.table")}
          columns={columns}
          contentClassName="min-w-[700px]"
          data={sortedCategories}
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
            <Modal.Dialog className="sm:max-w-md" aria-label={dashboardT("categories.modal")}>
              <Modal.CloseTrigger />
              <Form onSubmit={handleFormSubmit}>
                <Modal.Header>
                  <Modal.Heading>
                    {selectedCategory
                      ? dashboardT("categories.edit")
                      : dashboardT("categories.create")}
                  </Modal.Heading>
                  <p className="text-muted text-sm">
                    {selectedCategory
                      ? dashboardT("categories.editDescription")
                      : dashboardT("categories.createDescription")}
                  </p>
                </Modal.Header>
                <Modal.Body className="flex flex-col gap-4">
                  <TranslationFields
                    fields={translationFields}
                    locale={translationLocale}
                    values={{
                      zh: { name: formName, description: formDescription },
                      ...formTranslations,
                    }}
                    onChange={(locale, field, value) => {
                      if (locale === "zh") {
                        if (field === "name") handleNameChange(value);
                        if (field === "description") setFormDescription(value);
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
                    <Input variant="secondary" placeholder={dashboardT("categories.slugExample")} />
                    <FieldError />
                  </TextField>
                </Modal.Body>
                <Modal.Footer>
                  <Button slot="close" variant="tertiary" size="sm">
                    {dashboardT("common.cancel")}
                  </Button>
                  <Button type="submit" size="sm" isDisabled={isCreating || isUpdating}>
                    {(isCreating || isUpdating) && <Spinner size="sm" className="mr-1" />}
                    {selectedCategory
                      ? dashboardT("categories.save")
                      : dashboardT("categories.create")}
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
              aria-label={dashboardT("categories.deleteQuestion")}
            >
              <AlertDialog.CloseTrigger />
              <AlertDialog.Header>
                <AlertDialog.Icon status="danger" />
                <AlertDialog.Heading>{dashboardT("categories.deleteQuestion")}</AlertDialog.Heading>
              </AlertDialog.Header>
              <AlertDialog.Body>
                <p className="text-sm">
                  {dashboardT("categories.deleteDescription")}{" "}
                  <strong className="text-foreground">&quot;{selectedCategory?.name}&quot;</strong>?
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
