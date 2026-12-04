"use client";

import {
  Autocomplete,
  EmptyState,
  FieldError,
  Input,
  Label,
  ListBox,
  SearchField,
  Select,
  Switch,
  Tag,
  TagGroup,
  TextArea,
  TextField,
  Typography,
  useFilter,
} from "@heroui/react";
import { type Key, type Ref } from "react";
import { useTranslations } from "next-intl";

import { useGetCategoriesQuery } from "@/lib/features/category";
import { useGetColumnsQuery } from "@/lib/features/column";
import { useGetAllTagsQuery } from "@/lib/features/tag";
import type { PostRequest } from "@/lib/features/post";

interface FormProps {
  data: Partial<PostRequest>;
  onChange: (data: Partial<PostRequest>) => void;
}

export function ArticleDetailsFields({
  data,
  onChange,
  titleInput,
  titleMissing,
  slugInput,
  slugMissing,
}: FormProps & {
  titleInput: Ref<HTMLInputElement>;
  titleMissing: boolean;
  slugInput: Ref<HTMLInputElement>;
  slugMissing: boolean;
}) {
  const t = useTranslations("EditorDraft");
  return (
    <div className="flex flex-col gap-6">
      <TextField
        name="title"
        isRequired
        isInvalid={titleMissing}
        value={data.title ?? ""}
        onChange={(title) => onChange({ ...data, title })}
      >
        <Label>{t("titleField")}</Label>
        <Input ref={titleInput} variant="secondary" placeholder={t("titlePlaceholder")} />
        {titleMissing && <FieldError>{t("titleRequired")}</FieldError>}
      </TextField>
      <TextField
        name="slug"
        isRequired
        isInvalid={slugMissing}
        value={data.slug ?? ""}
        onChange={(slug) => onChange({ ...data, slug })}
      >
        <Label>{t("slugField")}</Label>
        <Input
          ref={slugInput}
          placeholder="art-of-design"
          autoCapitalize="none"
          spellCheck={false}
        />
        {slugMissing && <FieldError>{t("slugRequired")}</FieldError>}
      </TextField>
      <TextField
        name="summary"
        value={data.summary ?? ""}
        variant="secondary"
        onChange={(value) => onChange({ ...data, summary: value })}
      >
        <Label className="text-sm font-medium">{t("summaryField")}</Label>
        <TextArea className="min-h-20" placeholder={t("summaryPlaceholder")} />
      </TextField>
    </div>
  );
}

export function OrganizationFields({ data, onChange }: FormProps) {
  const t = useTranslations("EditorDraft");
  const { data: categories = [] } = useGetCategoriesQuery();
  const { data: columns = [] } = useGetColumnsQuery();
  const { data: tags = [] } = useGetAllTagsQuery();
  const { contains } = useFilter({ sensitivity: "base" });

  function handleFieldChange<K extends keyof PostRequest>(field: K, value: PostRequest[K]) {
    onChange({ ...data, [field]: value });
  }

  const handleTagChange = (keys: Key | Key[] | null) => {
    const numericKeys = Array.isArray(keys) ? keys.map(Number) : keys ? [Number(keys)] : [];
    handleFieldChange("tagIds", numericKeys);
  };

  const onRemoveTags = (keys: Set<Key>) => {
    const currentTagIds = data.tagIds || [];
    handleFieldChange(
      "tagIds",
      currentTagIds.filter((id) => !keys.has(id))
    );
  };
  return (
    <div className="flex flex-col gap-6">
      <Select
        className="w-full"
        placeholder={t("selectCategory")}
        value={data.categoryId}
        onChange={(key) => handleFieldChange("categoryId", key ? Number(key) : undefined)}
      >
        <Label className="text-sm font-medium">{t("categoryField")}</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            {categories.map((cat) => (
              <ListBox.Item key={cat.id} id={cat.id} textValue={cat.name}>
                {cat.name}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>

      <Select
        className="w-full"
        placeholder={t("noColumn")}
        value={data.seriesId}
        onChange={(key) => handleFieldChange("seriesId", key ? Number(key) : undefined)}
      >
        <Label className="text-sm font-medium">{t("columnField")}</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            {columns.map((column) => (
              <ListBox.Item key={column.id} id={column.id} textValue={column.name}>
                {column.name}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>

      {data.seriesId ? (
        <TextField fullWidth>
          <Label>{t("columnOrder")}</Label>
          <Input
            min={0}
            type="number"
            value={String(data.seriesOrder ?? 0)}
            onChange={(event) => handleFieldChange("seriesOrder", Number(event.target.value))}
          />
        </TextField>
      ) : null}

      <Autocomplete
        className="w-full"
        placeholder={t("addTags")}
        selectionMode="multiple"
        value={data.tagIds || []}
        onChange={handleTagChange}
      >
        <Label className="text-sm font-medium">{t("tagsField")}</Label>
        <Autocomplete.Trigger>
          <Autocomplete.Value>
            {({ defaultChildren, isPlaceholder, state }) => {
              if (isPlaceholder || state.selectedItems.length === 0) {
                return defaultChildren;
              }

              const selectedItemsKeys = state.selectedItems.map((item) => item.key);

              return (
                <TagGroup aria-label={t("tagsField")} size="sm" onRemove={onRemoveTags}>
                  <TagGroup.List>
                    {selectedItemsKeys.map((selectedItemKey) => {
                      const tag = tags.find((t) => t.id === selectedItemKey);
                      if (!tag) return null;
                      return (
                        <Tag key={tag.id} id={tag.id}>
                          {tag.name}
                        </Tag>
                      );
                    })}
                  </TagGroup.List>
                </TagGroup>
              );
            }}
          </Autocomplete.Value>
          <Autocomplete.ClearButton />
          <Autocomplete.Indicator />
        </Autocomplete.Trigger>
        <Autocomplete.Popover>
          <Autocomplete.Filter filter={contains}>
            <SearchField aria-label={t("searchTags")} autoFocus name="search">
              <SearchField.Group>
                <SearchField.SearchIcon />
                <SearchField.Input placeholder={t("searchTags")} />
                <SearchField.ClearButton />
              </SearchField.Group>
            </SearchField>
            <ListBox renderEmptyState={() => <EmptyState>{t("noTags")}</EmptyState>}>
              {tags.map((tag) => (
                <ListBox.Item key={tag.id} id={tag.id} textValue={tag.name}>
                  {tag.name}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Autocomplete.Filter>
        </Autocomplete.Popover>
      </Autocomplete>
    </div>
  );
}

export function FeaturedField({ data, onChange }: FormProps) {
  const t = useTranslations("EditorDraft");
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex flex-col gap-1">
        <Typography className="text-sm font-medium">{t("featuredField")}</Typography>
        <Typography className="text-muted-foreground text-xs">
          {t("featuredDescription")}
        </Typography>
      </div>
      <Switch
        aria-label={t("featuredField")}
        isSelected={data.isFeatured || false}
        onChange={(selected) => onChange({ ...data, isFeatured: selected })}
      >
        <Switch.Content>
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
        </Switch.Content>
      </Switch>
    </div>
  );
}
