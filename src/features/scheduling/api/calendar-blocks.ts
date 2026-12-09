import type { Schema } from "../../../shared/api/schema";
import { api, readResponse } from "../../../shared/api/client";
export type CalendarBlock = Schema<"BlockView">;
export const calendarBlocksApi = {
  list: async () => {
    const result: CalendarBlock[] = [];
    let after: CalendarBlock | undefined;
    for (;;) {
      const page = await readResponse(
        api.GET("/api/v1/me/calendar-blocks", {
          params: {
            query: {
              limit: 100,
              ...(after ? { after_start: after.starts_at, after_id: after.id } : {}),
            },
          },
        }),
      );
      result.push(...page);
      if (page.length < 100) return result;
      after = page.at(-1);
    }
  },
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
