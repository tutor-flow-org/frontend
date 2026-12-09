import type { Schema } from "../../../shared/api/schema";
import { allPages, api, readResponse } from "../../../shared/api/client";
export type CalendarBlock = Schema<"BlockView">;
export const calendarBlocksApi = {
  list: (signal?: AbortSignal) =>
    allPages(async (query) => {
      const items = await readResponse(
        api.GET("/api/v1/me/calendar-blocks", {
          params: { query },
          signal,
        }),
      );
      const last = items.at(-1);
      return {
        items,
        next_after:
          items.length === query.limit && last ? { starts_at: last.starts_at, id: last.id } : null,
      };
    }, signal),
  create: (local_start: string, duration_minutes: number, request_id: string) =>
    readResponse(
      api.POST("/api/v1/me/calendar-blocks", {
        body: { local_start, duration_minutes, request_id },
      }),
    ),
  update: (id: string, local_start: string, duration_minutes: number) =>
    readResponse(
      api.PUT("/api/v1/me/calendar-blocks/{block_id}", {
        params: { path: { block_id: id } },
        body: {
          local_start,
          duration_minutes,
        },
      }),
    ),
  remove: (id: string) =>
    readResponse(
      api.DELETE("/api/v1/me/calendar-blocks/{block_id}", { params: { path: { block_id: id } } }),
    ),
};
