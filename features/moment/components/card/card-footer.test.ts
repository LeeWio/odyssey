import { act, createElement, Fragment, type ComponentProps, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { ReactionButtonProps } from "@/components/ui/reaction-button";
import { CardFooter } from "./card-footer";

const mocks = vi.hoisted(() => ({
  reduced: false,
  enabled: true,
  reactions: [] as ReactionButtonProps[],
}));
vi.mock("../feed-motion", () => ({
  momentLayoutTransition: { duration: 0.4 },
  useMomentMotion: () => ({ enabled: mocks.enabled, reduced: mocks.reduced }),
}));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/components/ui/reaction-button", () => ({
  ReactionButton: (props: ReactionButtonProps) => {
    mocks.reactions.push(props);
    return createElement("button", {
      "aria-label": props.label,
      onClick: () => props.onSelectedChange(!props.selected),
    });
  },
}));
vi.mock("@heroui/react", () => {
  const Wrapper = ({ children }: { children: ReactNode }) =>
    createElement(Fragment, null, children);
  return {
    Button: ({
      children,
      onPress,
      "aria-label": label,
    }: {
      children: ReactNode;
      onPress: () => void;
      "aria-label": string;
    }) => createElement("button", { onClick: onPress, "aria-label": label }, children),
    Dropdown: Object.assign(Wrapper, {
      Popover: Wrapper,
      Menu: Wrapper,
      Item: ({
        children,
        onPress,
        isDisabled,
      }: {
        children: ReactNode;
        onPress: () => void;
        isDisabled?: boolean;
      }) =>
        createElement(
          "button",
          { role: "menuitem", onClick: onPress, disabled: isDisabled },
          children
        ),
    }),
    Label: Wrapper,
    Tooltip: Object.assign(
      ({ children }: { children: ReactNode }) => createElement(Fragment, null, children),
      { Content: () => null }
    ),
  };
});

let root: Root;
let container: HTMLDivElement;
let props: ComponentProps<typeof CardFooter>;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  mocks.reduced = false;
  mocks.enabled = true;
  mocks.reactions = [];
  container = document.createElement("div");
  root = createRoot(container);
  props = {
    isLiked: false,
    isLiking: false,
    likesCount: 0,
    onLikeToggle: vi.fn(() => true),
    onBookmarkToggle: vi.fn(() => true),
  };
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});
async function render(next: Partial<typeof props> = {}) {
  props = { ...props, ...next };
  mocks.reactions = [];
  await act(async () => root.render(createElement(CardFooter, props)));
}

function menuItem(label: string) {
  return Array.from(container.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')).find(
    (item) => item.textContent === label
  );
}

it("keeps the counted heart and moves the bookmark state into the menu", async () => {
  await render({ isLiked: true, likesCount: 12, isBookmarked: true });
  expect(mocks.reactions).toHaveLength(1);
  expect(mocks.reactions[0]).toMatchObject({
    selected: true,
    count: 12,
    size: "sm",
    icon: "heart",
    showCount: "positive",
    idleVariant: "ghost",
    idleColor: "inherit",
    selectedVariant: "danger-soft",
    selectedColor: "danger",
    label: "unlike",
  });
  expect(menuItem("unsaveMoment")).toBeDefined();
  expect(menuItem("saveMoment")).toBeUndefined();
});

it("delegates like and bookmark actions without owning business state", async () => {
  await render();
  await act(async () => {
    container.querySelector<HTMLButtonElement>('[aria-label="like"]')!.click();
    menuItem("saveMoment")!.click();
  });
  expect(props.onLikeToggle).toHaveBeenCalledTimes(1);
  expect(props.onBookmarkToggle).toHaveBeenCalledWith(true);

  await render({ isBookmarked: true });
  await act(async () => menuItem("unsaveMoment")!.click());
  expect(props.onBookmarkToggle).toHaveBeenLastCalledWith(false);
});

it("passes pending and motion preferences through", async () => {
  mocks.reduced = true;
  await render({ isLiking: true, isBookmarkPending: true });
  expect(mocks.reactions[0].isPending).toBe(true);
  expect(mocks.reactions[0].animationEnabled).toBe(false);
  expect(menuItem("saveMoment")?.disabled).toBe(true);

  mocks.reduced = false;
  mocks.enabled = false;
  await render();
  expect(mocks.reactions[0].animationEnabled).toBe(false);
});

it("keeps comments and exposes management actions only when supplied", async () => {
  const onCommentToggle = vi.fn();
  const onEdit = vi.fn();
  const onDelete = vi.fn();
  await render({ onCommentToggle, commentsCount: 2 });
  expect(menuItem("editMoment")).toBeUndefined();
  expect(menuItem("deleteMoment")).toBeUndefined();

  await render({ onEdit, onDelete });
  await act(async () => {
    container.querySelector<HTMLButtonElement>('[aria-label="openComments"]')!.click();
    menuItem("editMoment")!.click();
    menuItem("deleteMoment")!.click();
  });
  expect(onCommentToggle).toHaveBeenCalledTimes(1);
  expect(onEdit).toHaveBeenCalledTimes(1);
  expect(onDelete).toHaveBeenCalledTimes(1);
});
