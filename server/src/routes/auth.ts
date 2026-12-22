import { Router, type Response } from 'express';
import { z } from 'zod';
import type { AuthResponse, ErrorResponse } from '../../../shared/types';
import { currentUser, tokenFrom } from '../auth/currentUser';
import { listReportsByOwner } from '../store/reports';
import { createSession, createUser, deleteSession, verifyUser } from '../store/users';

// /api/auth 아래: 주민 회원가입·로그인·로그아웃·내 정보·내 제보 목록
export const authRouter = Router();

const LOGIN_REQUIRED = '로그인이 필요합니다.';

const signupSchema = z.object({
  name: z.string({ error: '이름을 입력해 주세요.' }).trim().min(1, { error: '이름을 입력해 주세요.' }).max(20, { error: '이름은 20자 이하로 입력해 주세요.' }),
  email: z.string({ error: '이메일을 입력해 주세요.' }).trim().email({ error: '이메일 형식이 올바르지 않습니다.' }),
  password: z.string({ error: '비밀번호를 입력해 주세요.' }).min(8, { error: '비밀번호는 8자 이상이어야 합니다.' }).max(72, { error: '비밀번호는 72자 이하로 입력해 주세요.' }),
});

const loginSchema = z.object({
  email: z.string({ error: '이메일을 입력해 주세요.' }).trim().min(1, { error: '이메일을 입력해 주세요.' }),
  password: z.string({ error: '비밀번호를 입력해 주세요.' }).min(1, { error: '비밀번호를 입력해 주세요.' }),
});

function sendError(res: Response, code: number, message: string) {
  const body: ErrorResponse = { error: message };
  res.status(code).json(body);
}

// POST /api/auth/signup → 201 + { token, user } (가입하면 바로 로그인 상태)
authRouter.post('/signup', (req, res) => {
  const parsed = signupSchema.safeParse(req.body ?? {});
  if (!parsed.success) return sendError(res, 400, parsed.error.issues[0].message);

  const user = createUser(parsed.data.name, parsed.data.email, parsed.data.password);
  if (!user) return sendError(res, 409, '이미 가입된 이메일입니다.');

  const body: AuthResponse = { token: createSession(user.id), user };
  res.status(201).json(body);
});

// POST /api/auth/login → 200 + { token, user }, 틀리면 401
authRouter.post('/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body ?? {});
  if (!parsed.success) return sendError(res, 400, parsed.error.issues[0].message);

  const user = verifyUser(parsed.data.email, parsed.data.password);
  // 이메일이 틀렸는지 비밀번호가 틀렸는지 알려 주지 않는다 (가입 여부를 알아내지 못하게)
  if (!user) return sendError(res, 401, '이메일 또는 비밀번호가 올바르지 않습니다.');

  const body: AuthResponse = { token: createSession(user.id), user };
  res.json(body);
});

// POST /api/auth/logout → 204 (토큰을 지운다)
authRouter.post('/logout', (req, res) => {
  const token = tokenFrom(req);
  if (token) deleteSession(token);
  res.status(204).end();
});

// GET /api/auth/me → 로그인한 주민 정보, 아니면 401
authRouter.get('/me', (req, res) => {
  const user = currentUser(req);
  if (!user) return sendError(res, 401, LOGIN_REQUIRED);
  res.json(user);
});

// GET /api/auth/me/reports → 내가 로그인한 상태로 낸 제보 목록 (최신순), 아니면 401
authRouter.get('/me/reports', (req, res) => {
  const user = currentUser(req);
  if (!user) return sendError(res, 401, LOGIN_REQUIRED);
  res.json(listReportsByOwner(user.id));
});
