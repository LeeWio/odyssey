"use client";

import circlePlusIcon from "@iconify-icons/gravity-ui/circle-plus";
import commentIcon from "@iconify-icons/gravity-ui/comment";
import heartIcon from "@iconify-icons/gravity-ui/heart";
import heartFillIcon from "@iconify-icons/gravity-ui/heart-fill";
import pencilIcon from "@iconify-icons/gravity-ui/pencil";
import trashBinIcon from "@iconify-icons/gravity-ui/trash-bin";
import {
  AlertDialog,
  Button,
  Chip,
  Modal,
  Spinner,
  Tag,
  TagGroup,
  Tabs,
  Tooltip,
} from "@heroui/react";
import {
  DataGrid,
  EmptyState,
  type DataGridColumn,
  type DataGridSortDescriptor,
} from "@heroui-pro/react";
import { Carousel } from "@heroui-pro/react/carousel";
import { RichTextEditor } from "@heroui-pro/react/rich-text-editor";
import type { EmblaCarouselType } from "embla-carousel";
import { Icon } from "@iconify/react";
import { motion, useReducedMotion } from "motion/react";
import { useCallback, useMemo, useState, useEffect } from "react";

import {
  type MomentResponse,
  useDeleteMomentMutation,
  useGetAllMomentsQuery,
  useGetPublicMomentsQuery,
} from "@/lib/features/moment";
import { MomentPublisher } from "@/features/moment/components/publisher";
import { useMomentLike } from "@/features/moment/hooks/use-moment-like";
import {
  extractMomentPlainText,
  isDocumentEmpty,
  parseMomentContent,
} from "@/features/moment/utils/content-parser";
import { RemoteMedia } from "@/components/ui/remote-media";
import { usePortalContainer } from "../use-portal-container";

// --- Single Timeline Node Component ---
interface TimelineItemProps {
  moment: MomentResponse;
}

function TimelineItem({ moment }: TimelineItemProps) {
  const shouldReduceMotion = useReducedMotion() ?? false;
  const { isLiked, likesCount, isLiking, toggleLike } = useMomentLike(moment.id, moment.likesCount);
  const [activeImageIndex, setActiveImageIndex] = useState<number | null>(null);
  const [carouselApi, setCarouselApi] = useState<EmblaCarouselType>();
  const parsedContent = useMemo(() => parseMomentContent(moment.content), [moment.content]);
  const hasContent = !isDocumentEmpty(parsedContent);

  useEffect(() => {
    if (activeImageIndex !== null && carouselApi) {
      carouselApi.scrollTo(activeImageIndex, true);
    }
  }, [activeImageIndex, carouselApi]);

  const carouselImages = useMemo(() => {
    return (
      moment.images?.map((img) => ({
        src: img.fileUrl,
        alt: img.altText || "Moment Image",
      })) || []
    );
  }, [moment.images]);

  return (
    <motion.div
      initial={shouldReduceMotion ? undefined : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{
        duration: shouldReduceMotion ? 0 : 0.45,
        ease: [0.16, 1, 0.3, 1],
      }}
      className="relative flex gap-6 pl-1"
    >
      {/* Axis Marker Circle */}
      <div className="relative flex flex-col items-center">
        <div className="bg-primary/10 border-primary/40 bg-surface ring-background z-10 flex size-9 items-center justify-center rounded-full border-2 shadow-sm ring-4">
          <Icon icon={commentIcon} className="text-primary size-4" aria-hidden="true" />
        </div>
        <div className="bg-border absolute top-9 bottom-0 -mb-10 w-0.5 last:hidden" />
      </div>

      {/* Message Bubble Card */}
      <div className="bg-surface border-border flex flex-1 flex-col gap-4 rounded-3xl border p-5 shadow-sm transition-all duration-350 hover:shadow-md md:p-6">
        <div className="border-border/60 flex items-center justify-between gap-3 border-b pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-muted text-xs font-semibold tracking-tight uppercase">
              MOMENT #{moment.id}
            </span>
            <Chip
              size="sm"
              variant="soft"
              color={moment.visibility === "public" ? "success" : "warning"}
            >
              <span className="capitalize">{moment.visibility}</span>
            </Chip>
            {moment.stockSymbol ? (
              <Chip size="sm" variant="soft" color="accent">
                ${moment.stockSymbol}
              </Chip>
            ) : null}
            {moment.xSync?.status === "POSTED" && moment.xSync.url ? (
              <a
                href={moment.xSync.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex"
                aria-label="Open post on X"
              >
                <Chip size="sm" variant="soft" color="accent">
                  Posted to X
                </Chip>
              </a>
            ) : null}
            {moment.xSync?.status === "PENDING" ? (
              <Chip size="sm" variant="soft" color="warning">
                X sync pending
              </Chip>
            ) : null}
            {moment.xSync?.status === "FAILED" ? (
              <Tooltip>
                <span className="inline-flex">
                  <Chip size="sm" variant="soft" color="danger">
                    X sync failed
                  </Chip>
                </span>
                <Tooltip.Content>
                  {moment.xSync.error || "Could not post this moment to X."}
                </Tooltip.Content>
              </Tooltip>
            ) : null}
          </div>
          <span className="text-muted shrink-0 text-xs tabular-nums">
            {new Date(moment.createdAt).toLocaleString()}
          </span>
        </div>

        {hasContent ? (
          <RichTextEditor
            isReadOnly
            defaultValue={parsedContent}
            className="h-auto min-h-0 w-full min-w-0"
          >
            <RichTextEditor.Shell className="h-auto min-h-0 w-full min-w-0 rounded-none border-none bg-transparent p-0 shadow-none outline-none">
              <RichTextEditor.Content className="text-foreground/95 h-auto min-h-0 bg-transparent text-sm leading-relaxed outline-none md:text-base [&_.ProseMirror]:h-auto [&_.ProseMirror]:min-h-0 [&_.ProseMirror]:p-0 [&_.ProseMirror]:break-words" />
            </RichTextEditor.Shell>
          </RichTextEditor>
        ) : null}

        {moment.topics.length > 0 ? (
          <TagGroup aria-label={`Topics for moment ${moment.id}`} size="sm" selectionMode="none">
            <TagGroup.List className="flex flex-wrap gap-1.5">
              {moment.topics.map((topic) => (
                <Tag key={topic.id} id={topic.id} textValue={topic.slug}>
                  {topic.slug}
                </Tag>
              ))}
            </TagGroup.List>
          </TagGroup>
        ) : null}

        {moment.images && moment.images.length > 0 && (
          <div className="flex flex-row gap-2 overflow-x-auto pb-1">
            {moment.images.map((img, idx) => (
              <div key={img.id} className="size-16 min-w-16 overflow-hidden rounded-xl">
                <Button
                  isIconOnly
                  variant="tertiary"
                  aria-label={img.altText || `Open image ${idx + 1}`}
                  onPress={() => setActiveImageIndex(idx)}
                >
                  <RemoteMedia
                    src={img.thumbnailUrl || img.fileUrl}
                    alt=""
                    className="size-full object-cover"
                  />
                </Button>
              </div>
            ))}
          </div>
        )}

        {/* Action Bar */}
        <div className="border-border/40 flex items-center gap-2 border-t pt-3">
          <Button
            size="sm"
            variant={isLiked ? "danger-soft" : "ghost"}
            onPress={() => void toggleLike()}
            isDisabled={isLiking}
            aria-label={isLiked ? "Unlike moment" : "Like moment"}
          >
            <motion.div
              animate={shouldReduceMotion ? undefined : { scale: isLiked ? [1, 1.35, 1] : 1 }}
              transition={{ duration: 0.3 }}
            >
              <Icon
                icon={isLiked ? heartFillIcon : heartIcon}
                className={`size-4 ${isLiked ? "text-danger" : ""}`}
                aria-hidden="true"
              />
            </motion.div>
            <span className="font-semibold tabular-nums">{likesCount}</span>
          </Button>
        </div>
      </div>

      {/* Modal image viewer using exact HeroUI Pro Carousel code */}
      <Modal>
        <Modal.Backdrop
          isOpen={activeImageIndex !== null}
          onOpenChange={(open) => !open && setActiveImageIndex(null)}
          variant="blur"
        >
          <Modal.Container>
            <Modal.Dialog
              aria-label="Moment image viewer"
              className="max-w-md border-none bg-transparent p-0 shadow-none"
            >
              <Modal.CloseTrigger className="z-50 text-white" />
              <Modal.Body className="flex items-center justify-center overflow-visible p-0">
                <div className="w-full max-w-sm">
                  <Carousel opts={{ loop: true }} setApi={setCarouselApi}>
                    <Carousel.Content>
                      {carouselImages.map((image, i) => (
                        <Carousel.Item key={i}>
                          <div className="overflow-hidden rounded-3xl">
                            <RemoteMedia
                              alt={image.alt}
                              className="aspect-[1/1] w-full object-cover select-none"
                              draggable={false}
                              src={image.src}
                            />
                          </div>
                        </Carousel.Item>
                      ))}
                    </Carousel.Content>
                    <Carousel.Previous />
                    <Carousel.Next />
                    <Carousel.Dots />
                    <Carousel.Thumbnails>
                      {carouselImages.map((image, i) => (
                        <Carousel.Thumbnail key={i} alt={image.alt} index={i} src={image.src} />
                      ))}
                    </Carousel.Thumbnails>
                  </Carousel>
                </div>
              </Modal.Body>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>
    </motion.div>
  );
}

export function MomentsPage() {
  const portalContainer = usePortalContainer();
  const [activeTab, setActiveTab] = useState<string>("admin"); // Default to admin inside dashboard

  // --- Public Timeline State ---
  const { data: publicData, isLoading: isPublicLoading } = useGetPublicMomentsQuery({
    page: 0,
    size: 50,
  });
  const publicMoments = publicData?.list || [];

  // --- Management Console State ---
  const { data: adminData, isLoading: isAdminLoading } = useGetAllMomentsQuery({
    page: 0,
    size: 50,
  });

  const [deleteMoment, { isLoading: isDeleting }] = useDeleteMomentMutation();

  // --- Dialog & Modal States ---
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [momentToEdit, setMomentToEdit] = useState<MomentResponse>();
  const [momentToDelete, setMomentToDelete] = useState<MomentResponse | null>(null);

  const [adminSort, setAdminSort] = useState<DataGridSortDescriptor>({
    column: "createdAt",
    direction: "descending",
  });

  const handleCreateOpen = () => {
    setMomentToEdit(undefined);
    setIsFormOpen(true);
  };

  const handleEditClick = useCallback((moment: MomentResponse) => {
    setMomentToEdit(moment);
    setIsFormOpen(true);
  }, []);

  const handleDeleteConfirm = async () => {
    if (!momentToDelete) return;
    try {
      await deleteMoment(momentToDelete.id).unwrap();
      setMomentToDelete(null);
    } catch {
      // Keep the dialog open; mutation toast already reports the failure.
    }
  };

  const sortedAdminMoments = useMemo(() => {
    const list = adminData?.list || [];
    const col = adminSort.column as keyof MomentResponse;
    return [...list].sort((a, b) => {
      const first = a[col] ?? "";
      const second = b[col] ?? "";
      let cmp = 0;
      if (typeof first === "number" && typeof second === "number") {
        cmp = first - second;
      } else {
        cmp = String(first).localeCompare(String(second));
      }
      return adminSort.direction === "descending" ? -cmp : cmp;
    });
  }, [adminData?.list, adminSort]);

  const adminColumns = useMemo<DataGridColumn<MomentResponse>[]>(
    () => [
      {
        accessorKey: "id",
        header: "ID",
        id: "id",
        minWidth: 80,
        cell: (item) => <span className="font-medium tabular-nums">{item.id}</span>,
      },
      {
        accessorKey: "content",
        header: "Content",
        id: "content",
        isRowHeader: true,
        minWidth: 320,
        cell: (item) => (
          <span className="line-clamp-2 text-sm">
            {extractMomentPlainText(item.content) || "—"}
          </span>
        ),
      },
      {
        accessorKey: "visibility",
        header: "Status",
        id: "visibility",
        minWidth: 120,
        cell: (item) => (
          <Chip
            size="sm"
            variant="soft"
            color={item.visibility === "public" ? "success" : "warning"}
          >
            <span className="capitalize">{item.visibility}</span>
          </Chip>
        ),
      },
      {
        accessorKey: "images",
        header: "Media",
        id: "images",
        minWidth: 100,
        cell: (item) => (
          <span className="text-muted text-sm tabular-nums">
            {item.images.length} image{item.images.length === 1 ? "" : "s"}
          </span>
        ),
      },
      {
        accessorKey: "likesCount",
        header: "Likes",
        id: "likesCount",
        minWidth: 100,
        cell: (item) => <span className="font-medium tabular-nums">{item.likesCount}</span>,
      },
      {
        accessorKey: "createdAt",
        allowsSorting: true,
        header: "Created At",
        id: "createdAt",
        minWidth: 180,
        cell: (item) => (
          <span className="text-muted text-sm tabular-nums">
            {new Date(item.createdAt).toLocaleString()}
          </span>
        ),
      },
      {
        align: "end",
        header: "Actions",
        id: "actions",
        minWidth: 160,
        cell: (item) => (
          <div className="flex items-center justify-end gap-2">
            <Tooltip>
              <Button
                isIconOnly
                aria-label={`Edit moment ${item.id}`}
                size="sm"
                variant="tertiary"
                onPress={() => handleEditClick(item)}
              >
                <Icon icon={pencilIcon} className="size-4" aria-hidden="true" />
              </Button>
              <Tooltip.Content>Edit moment</Tooltip.Content>
            </Tooltip>
            <Tooltip>
              <Button
                isIconOnly
                aria-label={`Delete moment ${item.id}`}
                size="sm"
                variant="danger-soft"
                onPress={() => setMomentToDelete(item)}
              >
                <Icon icon={trashBinIcon} className="size-4" aria-hidden="true" />
              </Button>
              <Tooltip.Content>Delete moment</Tooltip.Content>
            </Tooltip>
          </div>
        ),
      },
    ],
    [handleEditClick]
  );

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 py-8">
      {/* Header Title Section */}
      <div className="border-border flex flex-col gap-2 border-b pb-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-foreground text-2xl font-bold tracking-tight">
              Moments & Microblogs
            </h1>
            {!isPublicLoading && (
              <Chip size="sm" variant="soft">
                {publicMoments.length} Published
              </Chip>
            )}
          </div>
          <p className="text-muted mt-1 text-sm">
            Publish and manage short social updates, moments, or work logs. Supports likes tracking
            and logical deletion.
          </p>
        </div>
        <Button onPress={handleCreateOpen}>
          <Icon icon={circlePlusIcon} className="size-4" aria-hidden="true" />
          Add Moment
        </Button>
      </div>

      {/* Tabs */}
      <Tabs selectedKey={activeTab} onSelectionChange={(key) => setActiveTab(key as string)}>
        <Tabs.ListContainer>
          <Tabs.List aria-label="Moment views">
            <Tabs.Tab id="admin">
              Management Console
              <Tabs.Indicator />
            </Tabs.Tab>
            <Tabs.Tab id="public">
              Timeline Preview
              <Tabs.Indicator />
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.ListContainer>
      </Tabs>

      {/* Public Tab */}
      {activeTab === "public" && (
        <div className="mx-auto w-full max-w-2xl">
          {isPublicLoading ? (
            <div
              className="flex flex-col gap-6 py-6"
              aria-busy="true"
              aria-label="Loading timeline"
            >
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="flex gap-6 pl-1">
                  <div className="bg-surface-secondary size-9 shrink-0 rounded-full" />
                  <div className="bg-surface-secondary h-36 flex-1 rounded-3xl" />
                </div>
              ))}
            </div>
          ) : publicMoments.length === 0 ? (
            <div className="bg-surface border-border rounded-2xl border">
              <EmptyState>
                <EmptyState.Header>
                  <EmptyState.Title>No moments on the timeline yet</EmptyState.Title>
                  <EmptyState.Description>
                    Publish a short update from the Management Console to see it previewed here with
                    the same rich text readers will see.
                  </EmptyState.Description>
                </EmptyState.Header>
                <EmptyState.Content>
                  <Button
                    size="sm"
                    onPress={() => {
                      setActiveTab("admin");
                      handleCreateOpen();
                    }}
                  >
                    <Icon icon={circlePlusIcon} aria-hidden="true" />
                    Create moment
                  </Button>
                </EmptyState.Content>
              </EmptyState>
            </div>
          ) : (
            <div className="relative flex flex-col gap-8 pl-4">
              {/* Timeline Vertical Axis Line */}
              <div className="bg-border/60 absolute top-0 bottom-0 left-[21px] w-0.5" />
              {publicMoments.map((moment) => (
                <TimelineItem key={moment.id} moment={moment} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Admin Tab */}
      {activeTab === "admin" && (
        <div className="bg-surface border-border overflow-hidden rounded-2xl border">
          <DataGrid
            aria-label="Admin Moments"
            columns={adminColumns}
            contentClassName="min-w-[900px]"
            data={sortedAdminMoments}
            getRowId={(item) => item.id}
            isLoadingMore={isAdminLoading}
            sortDescriptor={adminSort}
            onSortChange={setAdminSort}
            renderEmptyState={() => (
              <EmptyState size="sm">
                <EmptyState.Header>
                  <EmptyState.Title>No moments yet</EmptyState.Title>
                  <EmptyState.Description>
                    Create your first moment to start the timeline.
                  </EmptyState.Description>
                </EmptyState.Header>
                <EmptyState.Content>
                  <Button size="sm" onPress={handleCreateOpen}>
                    <Icon icon={circlePlusIcon} className="size-4" aria-hidden="true" />
                    Add Moment
                  </Button>
                </EmptyState.Content>
              </EmptyState>
            )}
          />
        </div>
      )}

      {isFormOpen && (
        <MomentPublisher
          key={momentToEdit?.id ?? "new"}
          initialMoment={momentToEdit}
          isOpen={isFormOpen}
          onOpenChange={setIsFormOpen}
        />
      )}

      {/* Delete Confirmation AlertDialog */}
      <AlertDialog>
        <AlertDialog.Backdrop
          isOpen={!!momentToDelete}
          onOpenChange={(open) => !open && setMomentToDelete(null)}
          variant="blur"
          UNSTABLE_portalContainer={portalContainer || undefined}
        >
          <AlertDialog.Container>
            <AlertDialog.Dialog className="sm:max-w-md" aria-label="Alert dialog">
              <AlertDialog.CloseTrigger />
              <AlertDialog.Header>
                <AlertDialog.Icon status="danger" />
                <AlertDialog.Heading>Delete Moment?</AlertDialog.Heading>
              </AlertDialog.Header>
              <AlertDialog.Body>
                This will remove the moment from the timeline. It can still be recovered from the
                database while retention is enabled.
              </AlertDialog.Body>
              <AlertDialog.Footer>
                <Button variant="ghost" onPress={() => setMomentToDelete(null)}>
                  Cancel
                </Button>
                <Button variant="danger" onPress={handleDeleteConfirm} isDisabled={isDeleting}>
                  {isDeleting ? <Spinner size="sm" className="text-white" /> : "Delete"}
                </Button>
              </AlertDialog.Footer>
            </AlertDialog.Dialog>
          </AlertDialog.Container>
        </AlertDialog.Backdrop>
      </AlertDialog>
    </div>
  );
}
