"use client";

import circlePlusIcon from "@iconify-icons/gravity-ui/circle-plus";
import { Button, Typography } from "@heroui/react";
import { Icon } from "@iconify/react";
import { useState } from "react";

import { type PostCollectionResponse, useGetPostCollectionsQuery } from "@/lib/features/library";
import { useTranslations } from "next-intl";

import { CollectionFormDialog, DeleteCollectionDialog } from "./collection-management-dialogs";
import { CollectionContents } from "./collection-contents";
import { CollectionCard, EmptyLibrarySection, LibrarySkeleton } from "./library-cards";

export function CollectionsSection() {
  const t = useTranslations("Library");
  const [collectionForm, setCollectionForm] = useState<{
    collection: PostCollectionResponse | null;
  } | null>(null);
  const [selectedCollectionId, setSelectedCollectionId] = useState<number | null>(null);
  const [collectionPendingDeletion, setCollectionPendingDeletion] =
    useState<PostCollectionResponse | null>(null);
  const collections = useGetPostCollectionsQuery();
  const selectedCollection = collections.data?.find(
    (collection) => collection.id === selectedCollectionId
  );

  return (
    <>
      <section aria-labelledby="collections-title" className="mt-20">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Typography id="collections-title" type="h2" weight="semibold">
              {t("collectionsTitle")}
            </Typography>
            <Typography color="muted" type="body-sm" className="mt-1">
              {t("collectionsDescription")}
            </Typography>
          </div>
          <Button size="sm" onPress={() => setCollectionForm({ collection: null })}>
            <Icon icon={circlePlusIcon} aria-hidden="true" className="size-4" />
            {t("newCollection")}
          </Button>
        </div>

        {collections.isLoading ? (
          <LibrarySkeleton />
        ) : collections.isError ? (
          <EmptyLibrarySection
            title={t("collectionsUnavailable")}
            description={t("tryAgainHint")}
          />
        ) : (collections.data?.length ?? 0) > 0 ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-4">
            {collections.data?.map((collection) => (
              <CollectionCard
                key={collection.id}
                collection={collection}
                isSelected={collection.id === selectedCollectionId}
                onDelete={setCollectionPendingDeletion}
                onEdit={(next) => setCollectionForm({ collection: next })}
                onSelect={setSelectedCollectionId}
              />
            ))}
          </div>
        ) : (
          <EmptyLibrarySection
            title={t("startCollection")}
            description={t("startCollectionHint")}
          />
        )}

        {selectedCollection ? (
          <div
            role="region"
            aria-label={t("articlesIn", { name: selectedCollection.name })}
            className="border-default-200 mt-8 border-t pt-8"
          >
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <Typography type="h3" weight="semibold">
                  {selectedCollection.name}
                </Typography>
                {selectedCollection.description ? (
                  <Typography color="muted" type="body-sm" className="mt-1">
                    {selectedCollection.description}
                  </Typography>
                ) : null}
              </div>
              <Button size="sm" variant="ghost" onPress={() => setSelectedCollectionId(null)}>
                {t("close")}
              </Button>
            </div>

            <CollectionContents key={selectedCollection.id} collection={selectedCollection} />
          </div>
        ) : null}
      </section>

      {collectionForm ? (
        <CollectionFormDialog
          key={collectionForm.collection?.id ?? "new"}
          collection={collectionForm.collection}
          onClose={() => setCollectionForm(null)}
          onSaved={(collection) => {
            setSelectedCollectionId(collection.id);
            setCollectionForm(null);
          }}
        />
      ) : null}
      {collectionPendingDeletion ? (
        <DeleteCollectionDialog
          key={collectionPendingDeletion.id}
          collection={collectionPendingDeletion}
          onClose={() => setCollectionPendingDeletion(null)}
          onDeleted={(collectionId) => {
            setSelectedCollectionId((current) => (current === collectionId ? null : current));
            setCollectionPendingDeletion(null);
          }}
        />
      ) : null}
    </>
  );
}
