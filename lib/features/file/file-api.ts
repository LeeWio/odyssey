import { z } from "zod";
import type { ApiResponse, Pageable, PageResult } from "@/lib/api";
import { apiResponseSchema, baseApi, pageResultSchema, transformApiError } from "@/lib/api";
import { notifyMutation } from "@/lib/toast";
import {
  AssetUsageSchema,
  FileResponseSchema,
  type AssetUsage,
  type FileResponse,
} from "./file-contracts";

export const fileApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    searchFiles: builder.query<PageResult<FileResponse>, Pageable & { keyword?: string }>({
      query: ({ keyword, page = 0, size = 20, sort }) => ({
        url: "/api/v1/admin/files",
        params: { keyword, page, size, sort },
      }),
      rawResponseSchema: apiResponseSchema(pageResultSchema(FileResponseSchema)),
      transformResponse: (response: ApiResponse<PageResult<FileResponse>>) => response.data,
      transformErrorResponse: transformApiError,
      providesTags: ["File"],
    }),

    getFileUsage: builder.query<AssetUsage, string>({
      query: (fileName) => ({
        url: `/api/v1/admin/files/${encodeURIComponent(fileName)}/usage`,
      }),
      rawResponseSchema: apiResponseSchema(AssetUsageSchema),
      transformResponse: (response: ApiResponse<AssetUsage>) => response.data,
      transformErrorResponse: transformApiError,
    }),

    /**
     * Upload a single file
     */
    uploadFile: builder.mutation<FileResponse, File | { musicFile: File }>({
      query: (input) => {
        const formData = new FormData();
        if ("musicFile" in input) {
          formData.append("file", input.musicFile);
          formData.append("musicImport", "true");
        } else formData.append("file", input);
        return {
          url: "/api/v1/admin/files/upload",
          method: "POST",
          body: formData,
          timeout: 180_000,
          // Important: RTK Query will automatically set Content-Type to multipart/form-data
          // and generate the boundary if the body is a FormData object.
        };
      },
      rawResponseSchema: apiResponseSchema(FileResponseSchema),
      transformResponse: (response: ApiResponse<FileResponse>) => response.data,
      transformErrorResponse: transformApiError,
      invalidatesTags: (_result, error) => (error ? [] : ["File"]),
    }),

    /**
     * Delete a file by name
     */
    deleteFile: builder.mutation<void, string | { name: string; silent: true }>({
      query: (input) => {
        const fileName = typeof input === "string" ? input : input.name;
        return {
          url: `/api/v1/admin/files/${encodeURIComponent(fileName)}`,
          method: "DELETE",
        };
      },
      rawResponseSchema: apiResponseSchema(z.unknown()),
      transformResponse: (response: ApiResponse<void>) => response.data,
      transformErrorResponse: transformApiError,
      async onQueryStarted(arg, { queryFulfilled }) {
        if (typeof arg !== "string" && arg.silent) return;
        await notifyMutation(queryFulfilled, {
          error: "Failed to delete file.",
          success: "Asset removal processed.",
        });
      },
      invalidatesTags: (_result, error) => (error ? [] : ["File"]),
    }),
  }),
  overrideExisting: false,
});

export const {
  useSearchFilesQuery,
  useGetFileUsageQuery,
  useLazyGetFileUsageQuery,
  useUploadFileMutation,
  useDeleteFileMutation,
} = fileApi;
