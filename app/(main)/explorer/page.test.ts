import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import {
  createWorkspaceTree,
  WORKSPACE_FILES,
  type WorkspaceEntry,
} from "@/features/explorer/workspace-files";

it("lists each curated file exactly once at its repository path", () => {
  const files = WORKSPACE_FILES.map(({ path }) => path).sort();
  expect(new Set(files).size).toBe(files.length);
  for (const path of files) expect(existsSync(path), path).toBe(true);

  function paths({ path, children }: WorkspaceEntry): string[] {
    return children.length ? children.flatMap(paths) : [path];
  }

  expect(createWorkspaceTree(WORKSPACE_FILES).flatMap(paths).sort()).toEqual(files);
});
