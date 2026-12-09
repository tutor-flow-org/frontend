/** Adapter for request assertions in unit tests; production uses native fetch. */
export function testFetch(handler: (url: string, init: RequestInit) => Promise<Response>) {
  return async (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    const body = request.body
      ? request.headers.get("Content-Type") === "application/octet-stream"
        ? await request.blob()
        : await request.text()
      : undefined;
    return handler(url.pathname + url.search, {
      method: request.method,
      credentials: request.credentials,
      headers: request.headers,
      signal: request.signal,
      body,
    });
  };
}
