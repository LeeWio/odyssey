"use client";

import { Alert, Button, Modal, Spinner, toast } from "@heroui/react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { EntryContextFields } from "@/components/ui/entry-context-fields";
import { getApiErrorMessage } from "@/lib/api/errors";
import {
  cleanEntryContext,
  type EntryContextData,
} from "@/lib/features/entry-context/entry-context-contract";
import {
  useGetAdminPostByIdQuery,
  useUpdatePostEntryContextMutation,
  type PostResponse,
} from "@/lib/features/post";

export function PostEntryContextDialog({
  id,
  onClose,
  onSaved,
}: {
  id: number;
  onClose: () => void;
  onSaved: (post: PostResponse) => void;
}) {
  const t = useTranslations("EntryContext");
  const editor = useTranslations("EditorDraft");
  const [weatherPending, setWeatherPending] = useState(false);
  const [draft, setDraft] = useState<EntryContextData>();
  const [error, setError] = useState<string>();
  const [save, { isLoading: isSaving }] = useUpdatePostEntryContextMutation();
  const post = useGetAdminPostByIdQuery(id, { refetchOnMountOrArgChange: true });
  const value = draft ?? post.data?.entryContext;

  async function submit() {
    const body = cleanEntryContext(draft);
    if (!body || isSaving) return;
    setError(undefined);
    try {
      const result = await save({ id, body }).unwrap();
      onSaved(result);
      toast.success(t("saved"));
      onClose();
    } catch (failure) {
      setError(getApiErrorMessage(failure, editor("saveFailureDetail")));
    }
  }

  return (
    <Modal>
      <Modal.Backdrop
        isOpen
        isDismissable={!isSaving}
        isKeyboardDismissDisabled={isSaving}
        onOpenChange={(open) => {
          if (!open && !isSaving) onClose();
        }}
      >
        <Modal.Container size="md">
          <Modal.Dialog aria-label={t("edit")}>
            <Modal.Header>
              <Modal.Heading>{t("edit")}</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              {post.isFetching && !post.data && <Spinner aria-label={t("edit")} />}
              {post.data && (
                <EntryContextFields
                  value={value}
                  onChange={setDraft}
                  onWeatherPendingChange={setWeatherPending}
                  defaultExpanded
                />
              )}
              {(error || post.isError) && (
                <Alert status="danger">
                  <Alert.Content>
                    <Alert.Title>{editor("saveFailed")}</Alert.Title>
                    {error && <Alert.Description>{error}</Alert.Description>}
                  </Alert.Content>
                </Alert>
              )}
            </Modal.Body>
            <Modal.Footer>
              <Button
                isDisabled={!draft || isSaving || post.isFetching || weatherPending}
                isPending={isSaving}
                onPress={() => void submit()}
              >
                {t("saveOnly")}
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
