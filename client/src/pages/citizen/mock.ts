// 주민 화면이 서버(server 폴더)와 주고받는 함수 모음.
// 화면들은 아래 4개 함수(getItems, getItem, createReport, getReport)만 쓴다.
// 이 4개 함수는 모두 request() 하나를 거쳐 /api 로 요청한다.

import type {
  AuthResponse,
  CreateReportBody,
  Item,
  LoginBody,
  Report,
  SignupBody,
} from '../../../../shared/types';
import { getCitizenToken, saveCitizenSession } from './citizenAuth';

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
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getCitizenToken();
  if (token) headers.Authorization = `Bearer ${token}`; // 로그인한 주민이면 누구인지 알려 준다
  const res = await fetch(path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 204) return undefined as T;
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

/** POST /api/auth/signup — 가입하면 바로 로그인 상태가 된다 */
export async function signup(body: SignupBody): Promise<AuthResponse> {
  const session = await request<AuthResponse>('POST', '/api/auth/signup', body);
  saveCitizenSession(session);
  return session;
}

/** POST /api/auth/login */
export async function login(body: LoginBody): Promise<AuthResponse> {
  const session = await request<AuthResponse>('POST', '/api/auth/login', body);
  saveCitizenSession(session);
  return session;
}

/** POST /api/auth/logout — 서버가 꺼져 있어도 이 브라우저에서는 로그아웃한다 */
export async function logout(): Promise<void> {
  try {
    await request<void>('POST', '/api/auth/logout');
  } finally {
    saveCitizenSession(null);
  }
}

/** GET /api/auth/me/reports — 내가 로그인하고 낸 제보 목록 (최신순) */
export function getMyReports(): Promise<Report[]> {
  return request<Report[]>('GET', '/api/auth/me/reports');
}

/** 에러를 화면에 보여 줄 문장으로 */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return '잠시 후 다시 시도해 주세요.';
}
