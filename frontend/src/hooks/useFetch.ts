import { useState, useEffect, useRef } from 'react';

export interface FetchState<T> {
  data: T | null;
  loading: boolean;
  error: Error | null;
}

// Bộ nhớ đệm lưu trữ kết quả API trong bộ nhớ RAM client (theo Knowledge Base/1-Frontend/React-Core.md)
const apiCache: Record<string, unknown> = {};

export function clearApiCache(urlPrefix?: string): void {
  if (!urlPrefix) {
    for (const key of Object.keys(apiCache)) {
      delete apiCache[key];
    }
    return;
  }
  for (const key of Object.keys(apiCache)) {
    if (key.startsWith(urlPrefix)) {
      delete apiCache[key];
    }
  }
}

/**
 * Custom Hook `useFetch<T>` áp dụng đúng kiến trúc từ Knowledge Base/1-Frontend/React-Core.md:
 * - Tích hợp RAM Caching (`apiCache`)
 * - Sử dụng `useRef` giữ `options` tránh lặp vô hạn `useEffect`
 * - Sử dụng `AbortController` trong cleanup function để hủy request cũ khi URL đổi hoặc unmount
 */
export function useFetch<T>(url: string, options?: RequestInit): FetchState<T> {
  const [state, setState] = useState<FetchState<T>>({
    data: null,
    loading: true,
    error: null,
  });

  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    if (!url) return;

    if (apiCache[url] !== undefined) {
      setState({ data: apiCache[url] as T, loading: false, error: null });
      return;
    }

    setState((prev) => ({ ...prev, loading: true }));

    const abortController = new AbortController();
    const { signal } = abortController;

    const fetchData = async () => {
      try {
        const response = await fetch(url, { ...optionsRef.current, signal });
        if (!response.ok) {
          throw new Error(`HTTP error! Status: ${response.status}`);
        }
        const json = (await response.json()) as T;
        apiCache[url] = json;

        if (!signal.aborted) {
          setState({ data: json, loading: false, error: null });
        }
      } catch (err: unknown) {
        if (!signal.aborted) {
          setState({
            data: null,
            loading: false,
            error: err instanceof Error ? err : new Error(String(err)),
          });
        }
      }
    };

    void fetchData();

    return () => {
      abortController.abort();
    };
  }, [url]);

  return state;
}

