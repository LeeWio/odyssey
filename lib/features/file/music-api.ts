import { z } from "zod";
import {
  apiResponseSchema,
  baseApi,
  pageResultSchema,
  type ApiResponse,
  type PageResult,
} from "@/lib/api";
import { ArticleMusicTrackSchema, type ArticleMusicTrack } from "../post/post-contracts";

const entry = z.object({
  track: ArticleMusicTrackSchema,
  fileName: z.string(),
  lyrics: z.string().nullish(),
  coverId: z.number().nullish(),
});
export type MusicEntry = z.infer<typeof entry>;
type Details = Omit<ArticleMusicTrack, "src" | "cover"> & {
  coverId?: number | null;
  initializeOnly?: boolean;
  lyrics?: string | null;
};
const playlist = apiResponseSchema(z.array(ArticleMusicTrackSchema));
const tracks = (response: ApiResponse<ArticleMusicTrack[]>) => response.data;

export const musicApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    lyrics: builder.query<string, string>({
      query: (fileName) => `/api/v1/public/music/lyrics/${encodeURIComponent(fileName)}`,
      rawResponseSchema: apiResponseSchema(z.string()),
      transformResponse: (response: ApiResponse<string>) => response.data,
      providesTags: [{ type: "File", id: "MUSIC" }],
    }),
    homeMusic: builder.query<ArticleMusicTrack[], void>({
      query: () => "/api/v1/public/music/home",
      rawResponseSchema: playlist,
      transformResponse: tracks,
      providesTags: [{ type: "File", id: "HOME_MUSIC" }],
    }),
    musicLibrary: builder.query<PageResult<MusicEntry>, { keyword: string; page: number }>({
      query: (params) => ({ url: "/api/v1/admin/music", params }),
      rawResponseSchema: apiResponseSchema(pageResultSchema(entry)),
      transformResponse: (response: ApiResponse<PageResult<MusicEntry>>) => response.data,
      providesTags: [{ type: "File", id: "MUSIC" }],
    }),
    saveMusic: builder.mutation<MusicEntry, Details>({
      query: ({ fileId, initializeOnly, ...body }) => ({
        url: `/api/v1/admin/music/${fileId}`,
        method: "PUT",
        params: { initializeOnly },
        body,
      }),
      rawResponseSchema: apiResponseSchema(entry),
      transformResponse: (response: ApiResponse<MusicEntry>) => response.data,
      invalidatesTags: ["File"],
    }),
    saveHomeMusic: builder.mutation<ArticleMusicTrack[], number[]>({
      query: (body) => ({ url: "/api/v1/admin/music/home", method: "PUT", body }),
      rawResponseSchema: playlist,
      transformResponse: tracks,
      invalidatesTags: [{ type: "File", id: "HOME_MUSIC" }],
    }),
  }),
});
export const {
  useLyricsQuery,
  useHomeMusicQuery,
  useMusicLibraryQuery,
  useSaveMusicMutation,
  useSaveHomeMusicMutation,
} = musicApi;
