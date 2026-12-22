// 주민 화면이 서버(server 폴더)와 주고받는 함수 모음.
// 화면들은 아래 4개 함수(getItems, getItem, createReport, getReport)만 쓴다.
// 이 4개 함수는 모두 request() 하나를 거쳐 /api 로 요청한다.

import type { CreateReportBody, Item, Report } from '../../../../shared/types';

/** 실패 응답(400, 404 등)을 화면에 전달하는 에러 */
export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

// ---- 서버 요청 (vite.config.ts의 /api 프록시로 server에 전달) ----

type Method = 'GET' | 'POST';

async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error ?? '요청에 실패했습니다.');
  return data as T;
}

// ---- 화면에서 쓰는 함수 ----

/** GET /api/items?q=검색어 */
export function getItems(q = ''): Promise<Item[]> {
  const query = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
  return request<Item[]>('GET', `/api/items${query}`);
}

/** GET /api/items/:id */
export function getItem(id: string): Promise<Item> {
  return request<Item>('GET', `/api/items/${encodeURIComponent(id)}`);
}

/** POST /api/reports */
export function createReport(body: CreateReportBody): Promise<Report> {
  return request<Report>('POST', '/api/reports', body);
}

/** GET /api/reports/:id */
export function getReport(id: string): Promise<Report> {
  return request<Report>('GET', `/api/reports/${encodeURIComponent(id)}`);
}

/** 에러를 화면에 보여 줄 문장으로 */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return '잠시 후 다시 시도해 주세요.';
}
