import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { AuthUser } from '../../../shared/types';

// 주민 회원 저장소: 제보와 같이 DB 없이 서버 메모리에 저장한다 (서버를 끄면 사라짐, 시연용).
// 비밀번호는 그대로 두지 않고 Node.js 기본 기능(crypto.scrypt)으로 바꿔(해시) 저장한다.

type StoredUser = AuthUser & { passwordHash: string; salt: string };

let users: StoredUser[] = [];
let nextUserId = 1;
const sessions = new Map<string, number>(); // 로그인 토큰 → 회원 번호

function hashPassword(password: string, salt: string): string {
  return scryptSync(password, salt, 64).toString('hex');
}

function toPublic({ id, name, email }: StoredUser): AuthUser {
  return { id, name, email };
}

const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** 새 회원 저장. 이미 있는 이메일이면 null */
export function createUser(name: string, email: string, password: string): AuthUser | null {
  const key = normalizeEmail(email);
  if (users.some((u) => u.email === key)) return null;
  const salt = randomBytes(16).toString('hex');
  const user: StoredUser = { id: nextUserId++, name: name.trim(), email: key, salt, passwordHash: hashPassword(password, salt) };
  users.push(user);
  return toPublic(user);
}

/** 이메일·비밀번호가 맞으면 회원 정보, 아니면 null */
export function verifyUser(email: string, password: string): AuthUser | null {
  const user = users.find((u) => u.email === normalizeEmail(email));
  if (!user) return null;
  const given = Buffer.from(hashPassword(password, user.salt), 'hex');
  const saved = Buffer.from(user.passwordHash, 'hex');
  return given.length === saved.length && timingSafeEqual(given, saved) ? toPublic(user) : null;
}

/** 로그인 토큰 발급 */
export function createSession(userId: number): string {
  const token = randomBytes(32).toString('hex');
  sessions.set(token, userId);
  return token;
}

export function findUserByToken(token: string): AuthUser | null {
  const userId = sessions.get(token);
  const user = userId === undefined ? undefined : users.find((u) => u.id === userId);
  return user ? toPublic(user) : null;
}

export function deleteSession(token: string): void {
  sessions.delete(token);
}

// 테스트마다 깨끗한 상태에서 시작하기 위해 비운다
export function resetUsers(): void {
  users = [];
  nextUserId = 1;
  sessions.clear();
}
