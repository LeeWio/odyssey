"use client";

import { useEffect, useState } from "react";

import { useAppDispatch } from "@/lib/hooks";

import { postApi } from "./post-api";
import type { PostDigestResponse } from "./post-contracts";

const PAGE_SIZE = 100;

export function usePublishedCatalog() {
  const dispatch = useAppDispatch();
  const [attempt, setAttempt] = useState(0);
  const [posts, setPosts] = useState<PostDigestResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setIsLoading(true);
      setIsError(false);
      const pages: PostDigestResponse[][] = [];
      try {
        let page = 0;
        let totalPages = 1;
        do {
          const result = await dispatch(
            postApi.endpoints.getPublicPostDigests.initiate(
              { page, size: PAGE_SIZE },
              { subscribe: false }
            )
          ).unwrap();
          if (cancelled) return;
          pages.push(result.list);
          if (page === 0) totalPages = result.totalPages;
          page += 1;
        } while (page < totalPages);
        setPosts(pages.flat());
      } catch {
        if (!cancelled) setIsError(true);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [attempt, dispatch]);

  return {
    isError,
    isLoading,
    posts,
    retry: () => setAttempt((value) => value + 1),
  };
}
