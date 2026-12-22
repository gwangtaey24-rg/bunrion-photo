import type { Request } from 'express';
import type { AuthUser } from '../../../shared/types';
import { findUserByToken } from '../store/users';

/** 요청 헤더 'Authorization: Bearer {token}' 에서 토큰만 꺼낸다. 없으면 null */
export function tokenFrom(req: Request): string | null {
  const header = req.headers.authorization ?? '';
  const match = /^Bearer ([a-f0-9]{64})$/.exec(header);
  return match ? match[1] : null;
}

/** 로그인한 주민이면 회원 정보, 아니면 null (로그인은 선택이라 없어도 에러가 아니다) */
export function currentUser(req: Request): AuthUser | null {
  const token = tokenFrom(req);
  return token ? findUserByToken(token) : null;
}
