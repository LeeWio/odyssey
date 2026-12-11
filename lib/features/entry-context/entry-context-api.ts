import { z } from "zod";
import { apiResponseSchema, baseApi, type ApiResponse } from "@/lib/api";
import { placeResultSchema, weatherSchema } from "./entry-context-contract";

const placesLookup = z.object({
  available: z.boolean(),
  result: z.array(placeResultSchema),
});
const weatherLookup = z.object({
  available: z.boolean(),
  result: weatherSchema.nullish(),
});

export const { useLazySearchEntryPlacesQuery, useLazyGetEntryWeatherQuery } =
  baseApi.injectEndpoints({
    endpoints: (builder) => ({
      searchEntryPlaces: builder.query<
        z.infer<typeof placesLookup>,
        { query: string; region: string }
      >({
        query: (params) => ({ url: "/api/v1/admin/entry-context/places", params }),
        rawResponseSchema: apiResponseSchema(placesLookup),
        transformResponse: (response: ApiResponse<z.infer<typeof placesLookup>>) => response.data,
        keepUnusedDataFor: 0,
      }),
      getEntryWeather: builder.query<z.infer<typeof weatherLookup>, string>({
        query: (adcode) => ({
          url: "/api/v1/admin/entry-context/weather",
          params: { adcode },
        }),
        rawResponseSchema: apiResponseSchema(weatherLookup),
        transformResponse: (response: ApiResponse<z.infer<typeof weatherLookup>>) => response.data,
        keepUnusedDataFor: 0,
      }),
    }),
  });
