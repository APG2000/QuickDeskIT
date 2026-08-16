import { getValidAccessToken } from "@/lib/keycloak";

type HttpMethod = "GET" | "POST" | "PUT" | "DELETE" | "PATCH";

function joinUrl(baseUrl: string, endpoint: string): string {
  const b = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const e = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  return `${b}${e}`;
}

class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  private async request<T>(
    method: HttpMethod,
    endpoint: string,
    options?: { data?: unknown; headers?: Record<string, string> },
    retry = true,
  ): Promise<T> {
    const url = joinUrl(this.baseUrl, endpoint);
    const token = await getValidAccessToken(30);

    const headers: Record<string, string> = {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
      ...(options?.headers ?? {}),
    };

    const init: RequestInit = { method, headers };

    if (options?.data !== undefined) {
      if (options.data instanceof FormData) {
        init.body = options.data;
      } else {
        headers["Content-Type"] = headers["Content-Type"] ?? "application/json";
        init.body =
          headers["Content-Type"] === "application/json"
            ? JSON.stringify(options.data)
            : (options.data as BodyInit);
      }
    }

    const response = await fetch(url, init);

    if (response.status === 401 && retry) {
      try {
        const freshToken = await getValidAccessToken(-1);

        const retryHeaders: Record<string, string> = {
          ...headers,
          Authorization: `Bearer ${freshToken}`,
        };

        const retryInit: RequestInit = {
          ...init,
          headers: retryHeaders,
        };

        const retryResponse = await fetch(url, retryInit);

        if (!retryResponse.ok) {
          const contentType = retryResponse.headers.get("content-type") ?? "";
          const bodyText = contentType.includes("application/json")
            ? JSON.stringify(await retryResponse.json().catch(() => ({})))
            : await retryResponse.text().catch(() => "");

          const error = new Error(
            `HTTP ${retryResponse.status} ${retryResponse.statusText} on ${endpoint}${bodyText ? `: ${bodyText}` : ""}`,
          ) as Error & { status?: number };

          error.status = retryResponse.status;
          throw error;
        }

        if (retryResponse.status === 204) return undefined as unknown as T;

        const retryContentType = retryResponse.headers.get("content-type") ?? "";
        if (retryContentType.includes("application/json")) {
          return (await retryResponse.json()) as T;
        }
        return (await retryResponse.text()) as unknown as T;
      } catch (error) {
        throw error;
      }
    }

    if (!response.ok) {
      const contentType = response.headers.get("content-type") ?? "";
      const bodyText = contentType.includes("application/json")
        ? JSON.stringify(await response.json().catch(() => ({})))
        : await response.text().catch(() => "");

      const error = new Error(
        `HTTP ${response.status} ${response.statusText} on ${endpoint}${bodyText ? `: ${bodyText}` : ""}`,
      ) as Error & { status?: number };

      error.status = response.status;
      throw error;
    }

    if (response.status === 204) return undefined as unknown as T;

    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      return (await response.json()) as T;
    }
    if (contentType.includes("image/") || contentType.includes("application/octet-stream")) {
      return (await response.blob()) as unknown as T;
  }

    return (await response.text()) as unknown as T;
  }

  get<T>(endpoint: string, headers?: Record<string, string>): Promise<T> {
    return this.request<T>("GET", endpoint, { headers });
  }

  post<T>(endpoint: string, data: unknown, headers?: Record<string, string>): Promise<T> {
    return this.request<T>("POST", endpoint, { data, headers });
  }

  put<T>(endpoint: string, data: unknown, headers?: Record<string, string>): Promise<T> {
    return this.request<T>("PUT", endpoint, { data, headers });
  }

  patch<T>(endpoint: string, data: unknown, headers?: Record<string, string>): Promise<T> {
    return this.request<T>("PATCH", endpoint, { data, headers })
  }

  delete<T>(endpoint: string, headers?: Record<string, string>): Promise<T> {
    return this.request<T>("DELETE", endpoint, { headers });
  }
}

export const apiClient = new ApiClient(import.meta.env.VITE_API_URL);