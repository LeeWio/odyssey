# 项目架构与扩展注册

以下路径以仓库根目录为起点。仓库依赖清单决定实际版本。运行环境为 Next.js、React 19、TypeScript、Tiptap v3、HeroUI v3、Tailwind v4，组件动效沿用 Motion。

## 扩展职责

- 先查现有功能和锁定版本的扩展选项。差异只有配置时使用 `.configure()`。需要补充单个行为时使用 `.extend()`，核对继承的选项、属性、命令和插件是否应通过父实现保留。
- 新语义块或行内实体用 Node，新文本标记用 Mark，快捷键、输入处理、装饰和选择保护等纯行为用 Extension。先确定实际文档语义，再选择可编辑内容、可选中性、拖拽及节点边界。
- 用 Options 表达实例配置，Attributes 表达需要保存的内容。用扩展或插件状态承载编辑器会话状态。锁定版本公开 API 覆盖不了需求时，先核对 `@tiptap/pm` 的既有实现和项目先例。

## 项目现状与接入路径

1. 从 [RichText](../../../../components/rich-text/rich-text.tsx) 看 HeroUI 宿主如何取得扩展、挂载菜单与工具栏。先确认安装包的默认扩展，尤其是 StarterKit、Link、Underline 和宿主插件。不要把独立转换用的 StarterKit 叠加到宿主。
2. 对持久内容，看 [reading-schema](../../../../components/rich-text/extensions/reading-schema.ts) 的共享定义。编辑态通过 [extension-kit](../../../../components/rich-text/extensions/extension-kit.ts) 按扩展名称替换交互实现。对新 schema 节点及其交互替身分别确认组装位置。仅出现在替换表里的新名称不会自行进入共享文档扩展。
3. 在同一工厂确定纯行为扩展的启用范围。核对编辑态、客户端只读套件、转换套件和公开文章的静态 schema。宿主的 SuggestionMenu 通过组件生命周期管理注册，避免把同一 suggestion 再添加到扩展工厂。
4. 展开套件内容核对最终节点名、插件键、编辑开关和处理顺序。只在新扩展确实需要额外能力时建立依赖，让先决条件和启用范围可以追踪。

## 代码查阅地图

| 草稿中的模块     | 当前仓库的对应实现                                                                                                                                                   | 可以参考的职责                                                        |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| ImageBlock       | [Image](../../../../components/rich-text/extensions/image/image.ts)                                                                                                  | 共享图像 schema、同名交互扩展、NodeView 与目标映射                    |
| ImageUpload      | [ImageUploadView](../../../../components/rich-text/extensions/image-upload/views/image-upload-view.tsx)                                                              | 上传占位、运行时文件和异步替换                                        |
| SlashCommand     | [SuggestionToolbar](../../../../components/rich-text/toolbar/suggestion-toolbar.tsx)                                                                                 | HeroUI 挂载与 slash、mention 的独立建议会话                           |
| Table            | [TableKit](../../../../components/rich-text/extensions/table/table.ts)                                                                                               | 表格套件、子扩展覆盖和选择交互                                        |
| CodeBlock        | [代码块](../../../../components/rich-text/extensions/code-block/index.ts)                                                                                            | 普通代码块和高亮代码块的编辑入口，静态阅读复用相同 schema             |
| Callout          | [Callout](../../../../components/rich-text/extensions/callout/callout.ts)                                                                                            | 复用文档 schema，单独接入编辑态选中行为                               |
| TextStyleKit     | [TextStyleKit](../../../../components/rich-text/extensions/text-style-kit/text-style-kit.ts)                                                                         | 组合 Tiptap 文本样式并添加段落行高                                    |
| BlockquoteFigure | [Details](../../../../components/rich-text/extensions/details/details.ts)、[多栏](../../../../components/rich-text/extensions/multi-column/schema/columns-schema.ts) | 现有的复合节点案例。草稿的 BlockquoteFigure 不是当前 Odyssey 独立扩展 |

编辑宿主、共享定义、交互替换和使用场景各有入口。组织新模块时使用 [目录规范](directory-structure.md)，扩展 API 的选择见 [扩展定义](extension-definition.md)。
