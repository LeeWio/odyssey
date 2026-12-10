# 扩展目录结构

## 新建约定

以下以假想的 ImageBlock 展示目录职责。小扩展可以只有根部定义。仅在实际需要时创建子目录和对应的导出文件。维护已有扩展时沿用其路径，主动迁移须属于任务范围。

```text
ImageBlock/
├── image-block.ts
├── index.ts
├── types.ts
├── schema/
│   └── image-block-schema.ts
├── menu/
│   ├── image-menu.tsx
│   └── index.ts
├── views/
│   └── image-view.tsx
├── components/
│   ├── image-preview.tsx
│   └── image-placeholder.tsx
├── commands/
│   ├── insert.ts
│   ├── update.ts
│   └── index.ts
├── hooks/
│   ├── use-upload.ts
│   └── index.ts
├── transforms/
│   └── unwrap.ts
├── plugins/
│   └── image-replacement.ts
├── tests/
│   └── image-block-schema.test.ts
└── utils/
    └── normalize-width.ts
```

### 根部定义与导出

- 根部定义文件声明 Node、Mark 或 Extension，并连接配置、属性、命令、插件、快捷键和 NodeView。大段 React UI 与复杂编辑操作按职责移出定义文件。
- 根部 `index.ts` 导出扩展定义及调用方实际需要的类型或入口。子目录确实需要统一入口时再建 `index.ts`。内部模块直接引用具体文件，避免通过自身的导出入口产生循环依赖。
- 多个模块共享的类型可放在 `types.ts`。只服务单个函数或组件的类型就近定义。

### schema/

存放与交互扩展分离的文档定义，例如编辑、阅读和转换共享的节点属性、解析与序列化。只有单一扩展定义的小模块可以直接在根部声明 schema。

### menu/

存放扩展专属的 Bubble Menu、Floating Menu 或上下文菜单。菜单决定显示条件、定位、状态和焦点，并调用已有命令。通过现有编辑器 UI 组合入口挂载。跨扩展的共享菜单和工具栏沿用公共入口。交互细节见 [菜单](menu.md)。

### views/

存放 Tiptap 接入的 React NodeView。视图读取节点和编辑器状态，维护可编辑内容区并组合展示组件。启用默认渲染即可满足需求时无需创建此目录。

### components/

存放扩展内承担独立展示职责的 React 子组件，例如图片预览和占位。它与 `views/` 同级，可被该扩展的视图或菜单复用。组件通过 Props 接收数据和回调。纯展示优先保持与编辑器实例解耦。

### commands/

存放需要独立维护或复用的编辑器操作，例如插入、删除、更新节点或属性。简单操作可直接使用现有命令或留在扩展定义中。自定义命令沿现有机制注册，文件拆分本身不会注册命令。事务、选区和类型细节见 [命令开发](commands.md)。

### hooks/

存放扩展专属的自定义 React Hook，例如上传、目标选区订阅或焦点恢复。跨扩展复用的 Hook 放在具有相同职责的公共位置。组件内部的简单局部状态可就地处理。命名、状态归属和生命周期见 [Hooks 开发](hooks.md)。

### transforms/

存放独立的节点结构或文档转换，例如解包节点、重组子内容。转换描述如何构建或转换内容，命令决定何时执行及如何提交事务。简单属性更新通常直接由命令处理。

### utils/

存放可独立测试的纯辅助函数，例如宽度规范化或值比较。依赖 React 状态的逻辑归入 Hook，修改编辑器的逻辑归入命令。先检查是否已有通用工具可复用。

### plugins/、storage/ 与 tests/

- `plugins/` 存放独立的 ProseMirror 插件与事务状态逻辑，由所属扩展接入。
- `storage/` 存放由编辑器实例持有的运行时资源，例如待上传文件。
- `tests/` 存放扩展专属测试。跨模块与浏览器测试沿用项目对应的测试入口。

### 依赖方向

组合入口挂载菜单和编辑器。菜单与视图可以复用扩展内的组件、Hooks 与命令。命令可调用纯转换和工具函数，schema 与静态渲染保持独立。业务层之间优先通过明确的参数、类型和回调连接。

### 拆分前检查

- 只有一个简单定义时保留单文件。目录树中的每个子目录都需要有实际职责及调用方。
- 菜单和 NodeView 都会用到的展示组件放在同级 `components/`。只供一个组件使用、尚无独立职责的几行展示可就地保留。
- 同一编辑操作被菜单和快捷键调用时，两者共用命令。多步结构变换达到独立维护或复用的程度时，再建立 `transforms/`。
- 被多个扩展消费的公共工具从现有共享入口引用。避免让一个扩展通过另一个扩展的页面组件取得工具函数。

## 最小扩展示意

```text
FontSize/
├── font-size.ts
└── index.ts
```

简单 Mark 或配置型扩展可保留在单个定义文件。目录入口只有在实际有外部调用方时才需要。新增文件时使用 [命名规范](naming-conventions.md)。
