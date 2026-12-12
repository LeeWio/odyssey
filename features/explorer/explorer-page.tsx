"use client";

import codeIcon from "@iconify-icons/gravity-ui/code";
import compassIcon from "@iconify-icons/gravity-ui/compass";
import cpuIcon from "@iconify-icons/gravity-ui/cpu";
import databaseIcon from "@iconify-icons/gravity-ui/database";
import fileCodeIcon from "@iconify-icons/gravity-ui/file-code";
import fileTextIcon from "@iconify-icons/gravity-ui/file-text";
import gravityuiFolderIcon from "@iconify-icons/gravity-ui/folder";
import folderOpenIcon from "@iconify-icons/gravity-ui/folder-open";
import { pageEaseOut } from "@/lib/motion";

import { useState } from "react";
import { motion } from "motion/react";
import { Card, Chip, Typography, type Selection } from "@heroui/react";
import { FileTree } from "@heroui-pro/react";
import { Icon } from "@iconify/react";
import { PageFrame } from "@/components/layout/page-frame";
import { createWorkspaceTree, WORKSPACE_FILES, type WorkspaceEntry } from "./workspace-files";

const folderIcon = ({ isExpanded }: { isExpanded: boolean }) =>
  isExpanded ? (
    <Icon icon={folderOpenIcon} className="text-accent size-4" />
  ) : (
    <Icon icon={gravityuiFolderIcon} className="text-accent/80 size-4" />
  );

const workspaceTree = createWorkspaceTree(WORKSPACE_FILES);

function renderItem({ path, label, children }: WorkspaceEntry) {
  const icon = children.length ? (
    folderIcon
  ) : (
    <Icon
      icon={path.endsWith(".md") ? fileTextIcon : codeIcon}
      className="text-default-500 size-4"
    />
  );

  return (
    <FileTree.Item key={path} id={path} icon={icon} textValue={label} title={label}>
      {children.map(renderItem)}
    </FileTree.Item>
  );
}

export function ExplorerPage() {
  const [selectedKeys, setSelectedKeys] = useState<Selection>(new Set(["app/layout.tsx"]));
  const activeFile = WORKSPACE_FILES.find(
    ({ path }) => selectedKeys !== "all" && selectedKeys.has(path)
  );

  return (
    <PageFrame className="bg-background">
      <div className="flex w-full flex-col gap-10">
        <motion.header
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: pageEaseOut }}
          className="max-w-xl"
        >
          <Chip color="accent" size="sm" variant="soft">
            样例，不是仓库镜像
          </Chip>
          <Typography
            type="h1"
            weight="bold"
            className="mt-4 text-[clamp(2.75rem,6vw,5.5rem)] leading-[0.92] tracking-[-0.045em] text-balance"
          >
            这几页在哪
          </Typography>
          <Typography color="muted" type="body" className="mt-4 leading-7">
            点一个文件，看它负责哪一块。树是挑出来的，不是整份代码。
          </Typography>
        </motion.header>

        {/* Split Explorer Pane */}
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(18rem,0.8fr)_minmax(0,1.2fr)]">
          {/* Left Panel: The File Tree */}
          <Card variant="secondary" className="h-[70vh] min-h-[28rem] overflow-y-auto">
            <FileTree
              aria-label="Repository File Tree"
              size="sm"
              showGuideLines="hover"
              selectedKeys={selectedKeys}
              selectionMode="single"
              onSelectionChange={setSelectedKeys}
              defaultExpandedKeys={[
                "app",
                "features",
                "features/blog",
                "features/blog/index",
                "components",
                "components/navbar",
                "docs",
              ]}
              className="text-foreground"
            >
              {workspaceTree.map(renderItem)}
            </FileTree>
          </Card>

          {/* Right Panel: File Metadata Preview Inspector */}
          <Card variant="secondary" className="min-h-[70vh]">
            <div className="flex h-full flex-col justify-between">
              {activeFile ? (
                <div className="flex flex-col gap-6">
                  {/* Title & Badge */}
                  <div>
                    <div className="text-muted/60 mb-2 flex items-center gap-2 font-mono text-[10px] font-bold tracking-wider uppercase">
                      <Icon icon={fileCodeIcon} className="text-accent size-3.5" />
                      这个文件
                    </div>
                    <Typography type="h3" weight="bold" className="text-foreground tracking-tight">
                      {activeFile.path}
                    </Typography>
                  </div>

                  {/* Description Box */}
                  <div>
                    <Typography
                      color="muted"
                      type="body-sm"
                      className="text-muted/60 mb-1.5 text-[10px] font-semibold tracking-wider uppercase"
                    >
                      负责什么
                    </Typography>
                    <Typography
                      color="muted"
                      type="body"
                      className="text-foreground/80 text-sm leading-relaxed"
                    >
                      {activeFile.purpose}
                    </Typography>
                  </div>

                  {/* Technical Stack Pills */}
                  <div>
                    <Typography
                      color="muted"
                      type="body-sm"
                      className="text-muted/60 mb-2 text-[10px] font-semibold tracking-wider uppercase"
                    >
                      用到什么
                    </Typography>
                    <div className="flex flex-wrap gap-1.5">
                      {activeFile.stack.map((s) => (
                        <span
                          key={s}
                          className="bg-default-100 text-foreground rounded-md px-2 py-0.5 text-[10px] font-medium"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Main Symbols Exports */}
                  <div>
                    <Typography
                      color="muted"
                      type="body-sm"
                      className="text-muted/60 mb-2 text-[10px] font-semibold tracking-wider uppercase"
                    >
                      导出
                    </Typography>
                    <div className="border-default-100/50 flex flex-wrap items-center gap-2 rounded-xl border bg-black/40 p-3 font-mono text-xs text-cyan-400">
                      <Icon icon={cpuIcon} className="size-3 shrink-0 text-cyan-500" />
                      {activeFile.exports.map((exp, idx) => (
                        <span key={exp}>
                          {exp}
                          {idx < activeFile.exports.length - 1 && (
                            <span className="text-muted/40 ml-2">|</span>
                          )}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Cool Workspace fact */}
                  <div className="border-default-100 bg-accent/5 -mx-6 mt-2 -mb-6 rounded-b-2xl border-t border-dashed px-6 pt-5 pb-6">
                    <Typography
                      color="muted"
                      type="body-sm"
                      className="text-accent mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold tracking-wider uppercase"
                    >
                      <Icon icon={compassIcon} className="size-3.5" />
                      Did you know?
                    </Typography>
                    <Typography color="muted" type="body-sm" className="leading-relaxed italic">
                      {activeFile.fact}
                    </Typography>
                  </div>
                </div>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                  <Icon
                    icon={databaseIcon}
                    className="text-default-300 mb-4 size-10 animate-pulse"
                  />
                  <Typography type="h4" weight="bold">
                    No Node Selected
                  </Typography>
                  <Typography color="muted" type="body-sm" className="mt-2 max-w-xs">
                    Choose any directory folder or file on the left file explorer tree to analyze
                    its structural details.
                  </Typography>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </PageFrame>
  );
}
