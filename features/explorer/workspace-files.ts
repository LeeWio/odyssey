type WorkspaceFile = {
  path: string;
  purpose: string;
  stack: string[];
  exports: string[];
  fact: string;
};

export const WORKSPACE_FILES: readonly WorkspaceFile[] = [
  {
    path: "app/layout.tsx",
    purpose:
      "The root Next.js 16 layout providing providers, global meta headers, and body direction tags.",
    stack: ["Next.js 16", "Providers", "React Aria"],
    exports: ["RootLayout", "metadata"],
    fact: "Serves as the high-performance entryway, injecting theme-init scripts before hydration to prevent layout flashes.",
  },
  {
    path: "features/blog/index/blog-index.tsx",
    purpose: "文章索引，负责推荐阅读、主题浏览、筛选和分页。",
    stack: ["HeroUI", "文章卡片"],
    exports: ["BlogIndex"],
    fact: "/single 的路由加载首屏数据，由这个组件渲染文章索引。",
  },
  {
    path: "features/uses/uses-page.tsx",
    purpose: "桌上这些。还在用的硬件和软件，按分类铺开。",
    stack: ["HeroUI Card"],
    exports: ["UsesPage"],
    fact: "清单来自 uses-data，这一页没有新编设备。",
  },
  {
    path: "features/gallery/gallery-page.tsx",
    purpose: "路上的光。当前这张照片占左边，地点和胶片在右边。",
    stack: ["HeroUI Card", "next/image"],
    exports: ["GalleryPage"],
    fact: "照片是仓库里现有的几张。",
  },
  {
    path: "features/footprints/footprints-page.tsx",
    purpose: "落过脚的地方。地图铺满，选中的地方叠在右上角。",
    stack: ["地图", "HeroUI"],
    exports: ["FootprintsPage"],
    fact: "地点从湖北老家出去：陕西、广州、深圳、重庆、安徽、河南。",
  },
  {
    path: "features/constellation/universe.tsx",
    purpose:
      "The main R3F assembly housing rotating galaxies, connections, dust columns, and camera directors.",
    stack: ["React Three Fiber", "drei"],
    exports: ["UniverseView"],
    fact: "Calculates global relative planetary positions and parents satellites in world space, preventing double-offsetting.",
  },
  {
    path: "components/navbar/navbar.tsx",
    purpose:
      "Advanced mega-menu header navigation with keyboard traps, blur reveals, and responsive mobile drawers.",
    stack: ["TailwindCSS", "Framer Motion", "React Aria Components"],
    exports: ["Navbar"],
    fact: "Controls complex state triggers to unroll multi-column directories on hover while maintaining strict keyboard focus loops.",
  },
  {
    path: "docs/00-project-rules.md",
    purpose:
      "Mandatory workspace specifications governing HeroUI Baselines, motion standards, and git guidelines.",
    stack: ["Markdown", "Workspace Guidelines"],
    exports: ["Project Guidelines"],
    fact: "Defines when to use HeroUI primitives and how to document an exception.",
  },
  {
    path: "package.json",
    purpose:
      "Root configuration detailing compile dependencies, engines, scripts, and Turbopack options.",
    stack: ["Bun Package Manager", "Next.js", "HeroUI Pro"],
    exports: ["Dependencies config"],
    fact: "Includes scoped theme-sync prebuild hooks to parse scoped theme classes before bundler execution.",
  },
];

export type WorkspaceEntry = {
  path: string;
  label: string;
  children: WorkspaceEntry[];
};

export function createWorkspaceTree(files: readonly WorkspaceFile[]): WorkspaceEntry[] {
  const roots: WorkspaceEntry[] = [];
  const entries = new Map<string, WorkspaceEntry>();

  for (const file of files) {
    let siblings = roots;
    let path = "";
    for (const label of file.path.split("/")) {
      path = path ? `${path}/${label}` : label;
      let entry = entries.get(path);
      if (!entry) {
        entry = { path, label, children: [] };
        entries.set(path, entry);
        siblings.push(entry);
      }
      siblings = entry.children;
    }
  }

  return roots;
}
