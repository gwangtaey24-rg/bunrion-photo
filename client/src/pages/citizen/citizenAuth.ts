// 주민 로그인 상태 보관 (브라우저 localStorage)
// - 로그인/회원가입에 성공하면 서버가 준 token과 user를 저장한다.
// - 서버에 요청할 때 mock.ts의 request()가 token을 'Authorization: Bearer ...'로 붙인다.
// - 담당자 로그인(mock/reports.ts의 데모 세션)과는 따로 관리한다.

import { useSyncExternalStore } from 'react';
import type { AuthResponse, AuthUser } from '../../../../shared/types';

const STORAGE_KEY = 'bunrion_citizen_auth';
const CHANGE_EVENT = 'bunrion-citizen-auth-change';

let cachedRaw: string | null = null;
let cachedSession: AuthResponse | null = null;

function readSession(): AuthResponse | null {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw === cachedRaw) return cachedSession; // 같은 값이면 같은 객체를 돌려줘야 화면이 쓸데없이 다시 그려지지 않는다
  cachedRaw = raw;
  try {
    cachedSession = raw ? (JSON.parse(raw) as AuthResponse) : null;
  } catch {
    cachedSession = null;
  }
  return cachedSession;
}

export function getCitizenToken(): string | null {
  return readSession()?.token ?? null;
}

export function saveCitizenSession(session: AuthResponse | null): void {
  if (session) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  else window.localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('storage', onChange); // 다른 탭에서 로그인/로그아웃한 경우
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

/** 지금 로그인한 주민 (없으면 null). 로그인/로그아웃하면 화면이 자동으로 바뀐다. */
export function useCitizenUser(): AuthUser | null {
  return useSyncExternalStore(subscribe, () => readSession()?.user ?? null);
}
