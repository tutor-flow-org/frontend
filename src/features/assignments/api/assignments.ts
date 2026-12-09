import type { Schema } from "../../../shared/api/schema";
import { api, readResponse, allPages } from "../../../shared/api/client";

export type MaterialFile = Schema<"FileView">;
export type Assignment =
  Schema<"app__modules__assignments__presentation__http__schemas__AssignmentView">;
export type Collection = Schema<"CollectionView">;
export type AssignmentInput = Required<Schema<"AssignmentCreate">>;

export const assignmentsApi = {
  list: (query = "", collectionId = "", signal?: AbortSignal) =>
    allPages(
      (page) =>
        readResponse(
          api.GET("/api/v1/assignments", {
            signal,
            params: {
              query: {
                ...{
                  ...(query.trim() ? { q: query.trim() } : {}),
                  ...(collectionId ? { collection_id: collectionId } : {}),
                },
                ...page,
              },
            },
          }),
        ),
      signal,
    ),
  get: (id: string, signal?: AbortSignal) =>
    readResponse(
      api.GET("/api/v1/assignments/{assignment_id}", {
        signal,
        params: { path: { assignment_id: id } },
      }),
    ),
  create: (input: AssignmentInput) =>
    readResponse(api.POST("/api/v1/assignments", { body: input })),
  update: (id: string, input: AssignmentInput) =>
    readResponse(
      api.PATCH("/api/v1/assignments/{assignment_id}", {
        params: { path: { assignment_id: id } },
        body: input,
      }),
    ),
  remove: (id: string) =>
    readResponse(
      api.DELETE("/api/v1/assignments/{assignment_id}", {
        params: { path: { assignment_id: id } },
      }),
    ),
  collections: (signal?: AbortSignal) =>
    allPages(
      (page) =>
        readResponse(
          api.GET("/api/v1/assignment-collections", { signal, params: { query: page } }),
        ),
      signal,
    ),
  createCollection: (title: string) =>
    readResponse(api.POST("/api/v1/assignment-collections", { body: { title } })),
  renameCollection: (id: string, title: string) =>
    readResponse(
      api.PATCH("/api/v1/assignment-collections/{collection_id}", {
        params: { path: { collection_id: id } },
        body: { title },
      }),
    ),
  removeCollection: (id: string) =>
    readResponse(
      api.DELETE("/api/v1/assignment-collections/{collection_id}", {
        params: { path: { collection_id: id } },
      }),
    ),
  uploadFile: (file: File) =>
    readResponse(
      api.POST("/api/v1/assignment-files", {
        params: { query: { filename: file.name } },
        body: file,
        bodySerializer: (body) => body,
        headers: { "Content-Type": "application/octet-stream" },
      }),
    ),
  downloadFile: (assignmentId: string, fileId: string) =>
    readResponse(
      api.GET("/api/v1/assignments/{assignment_id}/files/{file_id}", {
        params: { path: { assignment_id: assignmentId, file_id: fileId } },
        parseAs: "blob",
        headers: { Accept: "application/octet-stream, application/problem+json" },
      }),
    ),
  removeFile: (fileId: string) =>
    readResponse(
      api.DELETE("/api/v1/assignment-files/{file_id}", { params: { path: { file_id: fileId } } }),
    ),
};
