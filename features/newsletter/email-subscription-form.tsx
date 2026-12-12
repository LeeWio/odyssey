"use client";

import {
  Alert,
  Button,
  FieldError,
  Form,
  Input,
  Label,
  Spinner,
  TextField,
  cn,
  toast,
} from "@heroui/react";
import { ArrowRight } from "@/components/icons/gravity";
import { useTranslations } from "next-intl";
import { useRef, useState, type FormEvent } from "react";

type EmailSubscriptionFormProps = {
  channel: "Newsletter" | "MomentSubscription";
  subscribe: (email: string) => Promise<unknown>;
  variant?: "inline" | "stacked" | "footer";
};

export function EmailSubscriptionForm({
  channel,
  subscribe,
  variant = "stacked",
}: EmailSubscriptionFormProps) {
  const t = useTranslations(channel);
  const isMoments = channel === "MomentSubscription";
  const isFooter = variant === "footer";
  const [email, setEmail] = useState("");
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    email: string;
  } | null>(null);
  const submissionPending = useRef(false);
  const draftRevision = useRef(0);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedEmail = email.trim();

    if (!normalizedEmail || submissionPending.current) {
      return;
    }

    submissionPending.current = true;
    setIsSubscribing(true);
    const submittedRevision = draftRevision.current;
    setFeedback(null);
    try {
      await subscribe(normalizedEmail);
      // Only clear the submitted draft; edits made while waiting belong to the reader.
      if (draftRevision.current === submittedRevision) setEmail("");
      setFeedback({ kind: "success", email: normalizedEmail });
      const confirmation = t("checkInbox", { email: normalizedEmail });
      if (isMoments) {
        toast.success(t("requestAccepted"), { description: confirmation });
      } else {
        toast.success(confirmation);
      }
    } catch {
      setFeedback({ kind: "error", email: normalizedEmail });
      if (isMoments) toast.danger(t("requestUnavailable"));
    } finally {
      submissionPending.current = false;
      setIsSubscribing(false);
    }
  };

  return (
    <div className={cn("flex w-full flex-col gap-3", isFooter && "relative")}>
      <Form
        aria-label={t("formLabel")}
        aria-busy={isSubscribing}
        className={cn(
          "flex w-full gap-3",
          isFooter &&
            "bg-background relative isolate min-h-[max(46px,6.35cqmin)] flex-row items-stretch rounded-full",
          variant === "inline" && "flex-col sm:flex-row sm:items-start",
          variant === "stacked" && "flex-col"
        )}
        validationBehavior="native"
        onSubmit={handleSubmit}
      >
        <TextField
          isRequired
          className="min-w-0 flex-1"
          name="email"
          type="email"
          value={email}
          onChange={(value) => {
            draftRevision.current += 1;
            setEmail(value);
            setFeedback(null);
          }}
          validate={(value) =>
            /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? null : t("invalidEmail")
          }
        >
          <Label className={isMoments ? undefined : "sr-only"}>{t("email")}</Label>
          <Input
            autoComplete="email"
            autoFocus={isMoments}
            maxLength={isMoments ? 254 : undefined}
            placeholder="you@example.com"
            variant={isFooter ? "primary" : "secondary"}
            className={
              isFooter
                ? "h-full min-h-[max(46px,6.35cqmin)] w-full rounded-full py-0 pr-[max(52px,6.5cqmin)] pl-[max(16px,2.25cqmin)] text-[max(16px,2cqmin)]"
                : undefined
            }
          />
          <FieldError
            className={
              isFooter
                ? "bg-background absolute top-full left-0 mt-1 rounded-md px-2 py-1"
                : undefined
            }
          />
        </TextField>
        <Button
          aria-label={isFooter ? t("subscribe") : undefined}
          className={cn(
            variant === "inline" && "shrink-0",
            isFooter &&
              "ring-accent-foreground/25 absolute top-1/2 right-[max(4px,.55cqmin)] size-[max(40px,5.25cqmin)] -translate-y-1/2 p-0 ring-4 ring-inset [&_svg]:size-[max(16px,2.2cqmin)]"
          )}
          fullWidth={variant === "stacked"}
          isIconOnly={isFooter}
          isPending={isSubscribing}
          type="submit"
        >
          {({ isPending }) => (
            <>
              {isPending ? <Spinner color="current" size="sm" /> : null}
              {isFooter ? !isPending && <ArrowRight aria-hidden="true" /> : t("subscribe")}
            </>
          )}
        </Button>
      </Form>
      {feedback ? (
        <Alert
          className={
            isFooter ? "bg-background absolute inset-x-0 top-full z-10 mt-1 px-3 py-1.5" : undefined
          }
          role={feedback.kind === "success" ? "status" : "alert"}
          status={feedback.kind === "success" ? "success" : "danger"}
        >
          <Alert.Indicator />
          <Alert.Content className="min-w-0">
            <Alert.Title className="wrap-anywhere">
              {feedback.kind === "success"
                ? t("checkInbox", { email: feedback.email })
                : t("requestFailed", { email: feedback.email })}
            </Alert.Title>
          </Alert.Content>
        </Alert>
      ) : null}
    </div>
  );
}
