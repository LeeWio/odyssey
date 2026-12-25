import { TextField, Input, Label } from "@heroui/react";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useAppSelector } from "@/lib/hooks";
import { selectCurrentUser } from "@/lib/features/auth";
import { selectRichTextState } from "@/lib/features";

export function WritingGoal({ count }: { count: number }) {
  const t = useTranslations("EditorDraft.writing");
  const user = useAppSelector(selectCurrentUser);
  const article = useAppSelector(selectRichTextState).activeId;
  const key = JSON.stringify(["odyssey:writing-goal", user, article]);
  const [goal, setGoal] = useState(() => {
    try {
      return localStorage.getItem(key) ?? "";
    } catch {
      return "";
    }
  });
  return (
    <div className="flex flex-wrap items-end gap-3">
      <TextField
        value={goal}
        onChange={(value) => {
          if (!/^\d{0,7}$/.test(value)) return;
          setGoal(value);
          try {
            localStorage.setItem(key, value);
          } catch {
            /* The target remains usable in this session. */
          }
        }}
      >
        <Label>{t("goal")}</Label>
        <Input inputMode="numeric" />
      </TextField>
      {Number(goal) > 0 && (
        <p role="status" className="text-muted text-sm tabular-nums">
          {t("goalProgress", { count, total: Number(goal) })} ·{" "}
          {Math.floor((count * 100) / Number(goal))}%
        </p>
      )}
    </div>
  );
}
