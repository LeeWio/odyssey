---
name: tiptap-extension-development
description: Develop, debug, refactor, and review Odyssey's Tiptap v3 rich-text extensions. Use for nodes, marks, plugins, commands, NodeViews, React menus and hooks, suggestions, shortcuts, serialization, or other editor behavior in components/rich-text.
---

# Odyssey 富文本扩展开发

## 适用范围

用于新增、维护和审查 Odyssey 的富文本扩展。先读 [富文本 AGENTS.md](../../../components/rich-text/AGENTS.md) 确认约束。方案和审查任务按同一流程查证，实现与验证按用户授权推进。

## 开发原则

- **以锁定版本为准。** 保留 Tiptap v3 与 HeroUI Pro RichTextEditor 宿主。优先复用当前架构、依赖和公开 API。
- **新扩展按职责组织。** 专属菜单在 `menu/`，专属 Hook 在 `hooks/`，`views/` 与扩展共享组件目录 `components/` 同级。新文件使用 kebab-case，React 组件使用 PascalCase。目录按需创建，存量路径随明确的重构范围变更。
- **复用现有界面体系。** 控件使用 HeroUI v3，样式沿用 Tailwind v4 和项目语义令牌，动效沿用 Motion。
- **标明资料性质。** 「项目现状」来自仓库代码，「新建约定」适用于后续新增模块，「Tiptap API」来自锁定版本的实现和官方文档。采用建议前核对项目接入条件。

## 工作流程

1. **确认用户操作。** 写清触发方式、目标、正文变更、只读表现与失败结果。找最接近的扩展，从调用入口读到实际执行路径。
2. **核对实现依据。** 查依赖清单和锁文件，沿 [Tiptap Skill](../tiptap/SKILL.md) 查阅官方源码和文档。通过 HeroUI MCP 核对 `rich-text-editor` 及相关组件的 API。需要了解 Pro 组件行为时，查阅锁定版本的公开类型和可读构建产物。
3. **决定接入方案。** 选择配置复用、扩展已有行为或新增 Node、Mark、纯行为 Extension。确定注册点、模块职责和需要变更的持久属性。涉及正文时列出编辑、转换、只读、公开阅读和保存中受影响的路径。
4. **实现必要模块。** 先完成 schema、命令或事务行为，再接入需要的视图、菜单、Hook 和样式。明确状态所属、键盘事件、异步清理与失败结果。按支持的格式处理序列化和静态输出。
5. **核对完成情况。** 确认实际宿主的注册结果和编辑行为。按影响进行类型、Lint、单元或浏览器检查。交付时说明修改点、兼容影响、依赖变化及验证结果。

## 按任务查阅

| 开发任务                     | 资料                                                                                                                                                        |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 了解项目结构、选择目录与命名 | [架构](references/architecture.md) · [目录](references/directory-structure.md) · [命名](references/naming-conventions.md)                                   |
| 定义扩展、命令和文档变换     | [扩展定义](references/extension-definition.md) · [命令](references/commands.md) · [转换](references/transforms.md) · [TypeScript](references/typescript.md) |
| 实现节点视图、菜单或组件     | [NodeView](references/node-view.md) · [React 组件](references/react-components.md) · [菜单](references/menu.md) · [样式](references/styling.md)             |
| 实现建议菜单、事件与快捷键   | [Suggestion](references/suggestion.md) · [事件与快捷键](references/events-and-shortcuts.md)                                                                 |
| 处理 Hook、状态或高频更新    | [Hooks](references/hooks.md) · [状态管理](references/state-management.md) · [性能](references/performance.md)                                               |
| 处理保存、导入导出和正文兼容 | [序列化](references/serialization.md)                                                                                                                       |
| 设计验证或审查改动           | [测试](references/testing.md) · [审查要点](references/best-practices.md)                                                                                    |

项目实例按需加载。[扩展实例](examples/extension-examples.md) · [NodeView 实例](examples/node-view-examples.md) · [菜单实例](examples/menu-examples.md) · [命令实例](examples/command-examples.md) · [Hook 实例](examples/hook-examples.md)。

## 完成检查

- [ ] API 已按锁定版本查证，扩展通过现有入口注册，实际组合无新增冲突。
- [ ] 新文件、职责和导出符合约定，复用了适用的能力，类型与实际接口一致。
- [ ] 适用的事务、选区、焦点、只读和异步清理路径已验证。
- [ ] 涉及持久内容时，旧数据、格式往返和静态阅读已验证。
- [ ] 涉及界面时，HeroUI、键盘、输入法、窄屏和高频交互按影响核对。
- [ ] 已记录实际运行的检查与结果，以及仍待验证的路径。
