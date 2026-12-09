import type { Schema } from "../../../shared/api/schema";
import { api, readResponse, allPages } from "../../../shared/api/client";

export type GroupPrice = Schema<"Amount-Output">;
export type Group = Schema<"GroupView">;
export type GroupInput = Required<Schema<"GroupCreate">>;
export type GroupMember = Schema<"MemberView">;

/** RUB: сохраняем десятичную строку, не переводим цену в float. */
export function rubPrice(value: string): GroupPrice | null {
  const amount = value.trim().replace(",", ".");
  if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(amount)) return null;
  const [whole = "0", fraction = ""] = amount.split(".");
  return {
    amount: `${whole.replace(/^0+(?=\d)/, "")}.${fraction.padEnd(2, "0")}`,
    currency: "RUB",
  };
}

export const groupsApi = {
  list: () =>
    allPages((page) =>
      readResponse(
        api.GET("/api/v1/groups", {
          params: { query: { ...page, ...{ include_archived: true } } },
        }),
      ),
    ),
  get: (id: string) =>
    readResponse(api.GET("/api/v1/groups/{group_id}", { params: { path: { group_id: id } } })),
  create: (input: GroupInput) => readResponse(api.POST("/api/v1/groups", { body: input })),
  update: (id: string, input: Partial<GroupInput>) =>
    readResponse(
      api.PATCH("/api/v1/groups/{group_id}", { params: { path: { group_id: id } }, body: input }),
    ),
  archive: (id: string) =>
    readResponse(
      api.POST("/api/v1/groups/{group_id}/archive", { params: { path: { group_id: id } } }),
    ),
  restore: (id: string) =>
    readResponse(
      api.POST("/api/v1/groups/{group_id}/restore", { params: { path: { group_id: id } } }),
    ),
  remove: (id: string) =>
    readResponse(api.DELETE("/api/v1/groups/{group_id}", { params: { path: { group_id: id } } })),
  members: (id: string) =>
    allPages((page) =>
      readResponse(
        api.GET("/api/v1/groups/{group_id}/members", {
          params: { path: { group_id: id }, query: page },
        }),
      ),
    ),
  addMember: (id: string, cardId: string, price: GroupPrice) =>
    readResponse(
      api.POST("/api/v1/groups/{group_id}/members", {
        params: { path: { group_id: id } },
        body: { card_id: cardId, price },
      }),
    ),
  updateMember: (id: string, cardId: string, price: GroupPrice) =>
    readResponse(
      api.PATCH("/api/v1/groups/{group_id}/members/{card_id}", {
        params: { path: { group_id: id, card_id: cardId } },
        body: { price },
      }),
    ),
  removeMember: (id: string, cardId: string) =>
    readResponse(
      api.DELETE("/api/v1/groups/{group_id}/members/{card_id}", {
        params: { path: { group_id: id, card_id: cardId } },
      }),
    ),
};
