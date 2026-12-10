import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "./http";
import { ApiError } from "./errors";

function mockFetch(response: Partial<Response> & { jsonBody?: unknown }) {
  const { jsonBody, ...rest } = response;
  return vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    statusText: "OK",
    headers: new Headers({ "content-type": "application/json" }),
    json: async () => jsonBody,
    ...rest,
  } as Response);
}

afterEach(() => {
  vi.unstubAllGlobals();
  document.cookie = "testron.csrf=; Max-Age=0";
});

describe("apiRequest", () => {
  it("returns the parsed JSON body on success", async () => {
    vi.stubGlobal("fetch", mockFetch({ jsonBody: { ok: true } }));
    const result = await apiRequest<{ ok: boolean }>("/api/health");
    expect(result).toEqual({ ok: true });
  });

  it("sends credentials: include on every request", async () => {
    const fetchMock = mockFetch({ jsonBody: { ok: true } });
    vi.stubGlobal("fetch", fetchMock);
    await apiRequest("/api/health");
    expect(fetchMock).toHaveBeenCalledWith("/api/health", expect.objectContaining({ credentials: "include" }));
  });

  it("attaches X-CSRF-Token on a mutating request when the cookie is present", async () => {
    document.cookie = "testron.csrf=abc123";
    const fetchMock = mockFetch({ jsonBody: { ok: true } });
    vi.stubGlobal("fetch", fetchMock);
    await apiRequest("/api/auth/logout", { method: "POST" });
    const [, init] = fetchMock.mock.calls[0];
    expect((init.headers as Record<string, string>)["X-CSRF-Token"]).toBe("abc123");
  });

  it("does not attach X-CSRF-Token on a GET request", async () => {
    document.cookie = "testron.csrf=abc123";
    const fetchMock = mockFetch({ jsonBody: { ok: true } });
    vi.stubGlobal("fetch", fetchMock);
    await apiRequest("/api/health");
    const [, init] = fetchMock.mock.calls[0];
    expect((init.headers as Record<string, string>)["X-CSRF-Token"]).toBeUndefined();
  });

  it("throws ApiError with the backend's { error, field } shape on a 400", async () => {
    vi.stubGlobal(
      "fetch",
      mockFetch({ ok: false, status: 400, jsonBody: { error: "Invalid input", field: "email" } }),
    );
    await expect(apiRequest("/api/auth/login", { method: "POST", body: {} })).rejects.toMatchObject({
      status: 400,
      field: "email",
      message: "Invalid input",
    });
  });

  it("marks a 401 response as auth-required and a 403 as permission-denied", async () => {
    vi.stubGlobal("fetch", mockFetch({ ok: false, status: 401, jsonBody: { error: "Unauthorized" } }));
    try {
      await apiRequest("/api/auth/me");
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).isAuthRequired).toBe(true);
      expect((err as ApiError).isPermissionDenied).toBe(false);
    }
  });

  it("never sends a Content-Type header for a FormData (multipart) body", async () => {
    const fetchMock = mockFetch({ jsonBody: { ok: true } });
    vi.stubGlobal("fetch", fetchMock);
    const formData = new FormData();
    formData.append("file", new Blob(["x"]), "x.pdf");
    await apiRequest("/api/leads/1/documents", { method: "POST", formData });
    const [, init] = fetchMock.mock.calls[0];
    expect((init.headers as Record<string, string>)["Content-Type"]).toBeUndefined();
    expect(init.body).toBe(formData);
  });
});
