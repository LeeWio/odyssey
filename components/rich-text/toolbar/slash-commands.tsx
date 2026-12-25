import { templateBlock, chooseGallery } from "./structured-templates";
import { toast } from "@heroui/react";
import { selectCurrentUser } from "@/lib/features/auth";
import { useAppSelector } from "@/lib/hooks";
import {
  insertWritingContent,
  makeTemplate,
  readSnippets,
  templateNames,
  type Snippet,
} from "../extensions/writing/utils/library";
import {
  BookOpen,
  Bookmark,
  FaceSmile,
  Comment,
  Bulb,
  CircleInfo,
  TriangleExclamation,
  Heading1,
  Heading2,
  Heading3,
  Text,
  ListUl,
  ListOl,
  ListCheck,
  QuoteOpen,
  CurlyBrackets,
  CircleChevronDown,
  Function as FunctionIcon,
  Picture,
  MusicNote,
  Paperclip,
  Play,
  LayoutCellsLarge,
  LayoutColumns,
  Minus,
} from "@/components/icons/gravity";
import {
  filterRichTextEditorSuggestionItems,
  type RichTextEditorSuggestionItem,
  type RichTextEditorSuggestionItemsProps,
} from "@heroui-pro/react/rich-text-editor";
import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { selectedCallout, setCallout } from "../extensions/callout/commands/callout-actions";
import { CALLOUT_KINDS } from "../extensions/callout/utils/callout-attributes";
import { OPEN_YOUTUBE_DIALOG_EVENT } from "../extensions/media/components/media-insert-dialog";

export const slashGroups = ["text", "blocks", "media", "layout", "library"] as const;

export interface SlashCommandItem extends RichTextEditorSuggestionItem {
  group: (typeof slashGroups)[number];
  id: string;
  searchOnly?: boolean;
  available?: (editor: RichTextEditorSuggestionItemsProps["editor"]) => boolean;
}

const headingIcons = { 1: <Heading1 />, 2: <Heading2 />, 3: <Heading3 /> };
const calloutAliases = {
  note: ["备注", "笔记", "action", "takeaway"],
  tip: ["建议", "技巧"],
  warning: ["警告", "注意"],
};
const calloutIcons = { note: <CircleInfo />, tip: <Bulb />, warning: <TriangleExclamation /> };

const canInsertCallout = (editor: RichTextEditorSuggestionItemsProps["editor"]) =>
  !selectedCallout(editor.state.selection) && editor.can().wrapIn("callout");

const structured = (error: string, invalid: string) =>
  (["mermaid", "chart", "timeline", "file-tree", "code-tabs", "gallery"] as const).map(
    (id): Omit<SlashCommandItem, "title"> => ({
      id,
      group: id === "gallery" ? "layout" : "blocks",
      icon: id === "gallery" ? <Picture /> : <CurlyBrackets />,
      keywords: [id, id.replace("-", " ")],
      available: (editor) =>
        editor.state.selection.$from.depth === 1 &&
        editor.state.selection.$from.parent.type.name === "paragraph",
      command: ({ editor, range }) => {
        if (!editor.isEditable || editor.view.composing) return;
        if (id === "gallery") return chooseGallery(editor, range, error, invalid);
        editor.chain().focus().insertContentAt(range, templateBlock(id)).run();
      },
    })
  );
const commands: Omit<SlashCommandItem, "title">[] = [
  {
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setParagraph().run();
    },
    group: "text",
    icon: <Text />,
    id: "paragraph",
    keywords: ["body", "paragraph", "plain", "text", "段落", "正文"],
  },
  ...([1, 2, 3] as const).map((level): Omit<SlashCommandItem, "title"> => ({
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setNode("heading", { level }).run();
    },
    group: "text",
    icon: headingIcons[level],
    id: `heading-${level}`,
    keywords: [
      `h${level}`,
      `heading ${level}`,
      ["一级标题", "二级标题", "三级标题"][level - 1],
      "heading",
      "section",
      "title",
      "标题",
    ],
  })),
  {
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).toggleBulletList().run();
    },
    group: "text",
    icon: <ListUl />,
    id: "bullet-list",
    available: (editor) => !editor.isActive("bulletList") && editor.can().toggleBulletList(),
    keywords: ["bullet", "list", "unordered", "无序列表", "项目符号", "bulleted list"],
  },
  {
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).toggleOrderedList().run();
    },
    group: "text",
    icon: <ListOl />,
    id: "ordered-list",
    available: (editor) => !editor.isActive("orderedList") && editor.can().toggleOrderedList(),
    keywords: ["list", "number", "ordered", "有序列表", "编号", "numbered list"],
  },
  {
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).toggleTaskList().run();
    },
    group: "text",
    icon: <ListCheck />,
    id: "task-list",
    available: (editor) => !editor.isActive("taskList") && editor.can().toggleTaskList(),
    keywords: ["check", "checklist", "task", "todo", "待办", "清单", "task list", "任务列表"],
  },
  {
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).toggleBlockquote().run();
    },
    group: "text",
    icon: <QuoteOpen />,
    id: "blockquote",
    available: (editor) => !editor.isActive("blockquote") && editor.can().toggleBlockquote(),
    keywords: ["blockquote", "citation", "quote", "引文", "引用"],
  },
  {
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).toggleCodeBlock().run();
    },
    group: "blocks",
    icon: <CurlyBrackets />,
    id: "code-block",
    available: (editor) => !editor.isActive("codeBlock") && editor.can().toggleCodeBlock(),
    keywords: ["code", "developer", "pre", "代码", "code block", "代码块"],
  },
  {
    command: ({ editor, range }) => {
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .setDetails()
        .updateAttributes("details", { open: true })
        .run();
    },
    group: "blocks",
    icon: <CircleChevronDown />,
    id: "details",
    available: (editor) => !editor.isActive("details") && editor.can().setDetails(),
    keywords: ["accordion", "collapse", "details", "disclosure", "折叠", "展开", "折叠块"],
  },
  {
    command: ({ editor, range }) => {
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertBlockMath({ latex: "x", pos: range.from })
        .command(({ commands, tr }) => {
          // The insertion can replace an empty paragraph or split a populated one.
          let formulaPosition: number | undefined;
          tr.mapping.maps.at(-1)?.forEach((_oldStart, _oldEnd, start, end) => {
            tr.doc.nodesBetween(start, end, (node, pos) => {
              if (node.type.name === "blockMath") formulaPosition = pos;
              return formulaPosition === undefined;
            });
          });
          return formulaPosition !== undefined && commands.setNodeSelection(formulaPosition);
        })
        .run();
    },
    group: "blocks",
    icon: <FunctionIcon />,
    id: "equation",
    keywords: ["equation", "formula", "latex", "math", "数学", "公式"],
  },
  {
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setImageUpload().run();
    },
    group: "media",
    icon: <Picture />,
    id: "image",
    available: (editor) => editor.can().setImageUpload(),
    keywords: ["image", "media", "photo", "picture", "upload", "图像", "照片", "图片"],
  },
  {
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).insertContent({ type: "audio" }).run();
    },
    group: "media",
    icon: <MusicNote />,
    id: "audio",
    keywords: ["audio", "music", "podcast", "sound", "upload", "音乐", "声音", "音频"],
  },
  {
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).insertContent({ type: "attachment" }).run();
    },
    group: "media",
    icon: <Paperclip />,
    id: "attachment",
    keywords: ["attachment", "download", "file", "upload", "文件", "附件"],
  },
  {
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).run();
      editor.view.dom.dispatchEvent(new Event(OPEN_YOUTUBE_DIALOG_EVENT));
    },
    group: "media",
    icon: <Play />,
    id: "youtube",
    keywords: ["embed", "video", "youtube", "视频", "youtube 视频"],
  },
  {
    command: ({ editor, range }) => {
      editor.chain().focus().insertContentAt(range, ":").run();
    },
    group: "media",
    id: "emoji",
    icon: <FaceSmile />,
    keywords: ["emoji", "表情", "表情符号"],
  },
  {
    command: ({ editor, range }) => {
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertTable({ cols: 3, rows: 3, withHeaderRow: true })
        .run();
    },
    group: "layout",
    icon: <LayoutCellsLarge />,
    id: "table",
    keywords: ["cells", "grid", "table", "表格"],
  },
  {
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).insertColumns(2).run();
    },
    group: "layout",
    icon: <LayoutColumns />,
    id: "columns",
    available: (editor) => !editor.isActive("columns") && editor.can().insertColumns(2),
    keywords: ["columns", "layout", "split", "two", "分栏", "两栏", "双栏"],
  },
  {
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setHorizontalRule().run();
    },
    group: "layout",
    icon: <Minus />,
    id: "divider",
    available: (editor) => editor.can().setHorizontalRule(),
    keywords: ["divider", "horizontal", "line", "rule", "separator", "分割线", "分隔线"],
  },
];

export const emptyLineCommands = commands.filter(({ id }) =>
  ["paragraph", "heading-2", "bullet-list", "divider"].includes(id)
);

export function insertAtCursor(
  editor: RichTextEditorSuggestionItemsProps["editor"],
  item: SlashCommandItem,
  query = ""
) {
  const { from } = editor.state.selection;
  item.command({ editor, item, range: { from, to: from }, query, text: "" });
}

export function useInsertItems() {
  const locale = useLocale();
  const user = useAppSelector(selectCurrentUser);
  const t = useTranslations("EditorDraft");
  return useMemo(() => {
    const blocks = commands.map((item) => ({ ...item, title: t(`slash.commands.${item.id}`) }));
    const callouts = CALLOUT_KINDS.map((kind): SlashCommandItem => ({
      id: `callout-${kind}`,
      group: "blocks",
      searchOnly: true,
      available: canInsertCallout,
      title: t(kind),
      icon: calloutIcons[kind],
      keywords: ["callout", "提示块", kind, ...calloutAliases[kind]],
      command: ({ editor, range }) => {
        setCallout(editor, kind, locale, range);
      },
    }));
    // Tiptap moves by array index. Keep its order identical to the visible sections.
    const all: SlashCommandItem[] = [
      ...blocks,
      ...structured(t("writing.insertError"), t("slash.invalidGallery")).map((item) => ({
        ...item,
        title: t("slash.commands." + item.id),
      })),
      {
        ...callouts[0],
        id: "callout",
        title: t("callout"),
        icon: <Comment />,
        searchOnly: false,
        keywords: ["callout", "提示块"],
      },
      ...callouts,
    ];
    const ordered = slashGroups.flatMap((group) => all.filter((item) => item.group === group));
    return ({ editor, query }: RichTextEditorSuggestionItemsProps) => {
      const source = editor.state.selection.$from;
      const library: SlashCommandItem[] = [];
      if (source.depth === 1 && ["paragraph", "heading"].includes(source.parent.type.name)) {
        const templates: Snippet[] = templateNames.map((id) => ({
          name: t("writing." + id),
          content: makeTemplate(t("writing." + id + "Sections")),
        }));
        const saved = readSnippets(user).sort(
          (a, b) => Number(!!b.favorite) - Number(!!a.favorite)
        );
        [...templates, ...saved].forEach((item, index) => {
          const template = index < templates.length || item.template;
          library.push({
            group: "library",
            id: "writing-" + index,
            title: item.name,
            icon: template ? <BookOpen /> : <Bookmark />,
            keywords: template
              ? ["template", "模板", templateNames[index] ?? item.name]
              : ["snippet", "片段", item.category ?? ""],
            command: ({ editor, range }) => {
              if (!insertWritingContent(editor, range, item.content))
                toast.warning(t("writing.insertError"));
              else editor.commands.focus();
            },
          });
        });
      }
      const available = [...ordered, ...library].filter(
        (item) =>
          (!item.searchOnly || !!query.trim()) && (!item.available || item.available(editor))
      );
      return query.trim()
        ? filterRichTextEditorSuggestionItems(available, query.trim())
        : available;
    };
  }, [locale, t, user]);
}
