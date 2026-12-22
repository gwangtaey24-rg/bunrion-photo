import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import app from './app';
import { DEMO_CITIZEN, seedDemoCitizen } from './store/demoCitizen';
import { resetReports } from './store/reports';
import { resetUsers } from './store/users';

const kim = { name: '김주민', email: 'kim@example.com', password: 'password123' };
const lee = { name: '이주민', email: 'lee@example.com', password: 'password456' };
const report = { type: '무단투기', content: '골목에 쓰레기', address: '대전 서구 1' };

beforeEach(() => {
  resetReports();
  resetUsers();
});

async function signup(body = kim) {
  const res = await request(app).post('/api/auth/signup').send(body);
  return res.body.token as string;
}

describe('회원가입', () => {
  it('201 + token, user (비밀번호는 응답에 없음)', async () => {
    const res = await request(app).post('/api/auth/signup').send(kim);
    expect(res.status).toBe(201);
    expect(res.body.token).toMatch(/^[a-f0-9]{64}$/);
    expect(res.body.user).toEqual({ id: 1, name: kim.name, email: kim.email });
    expect(JSON.stringify(res.body)).not.toContain(kim.password);
  });

  it('같은 이메일(대소문자 무관)로 다시 가입하면 409', async () => {
    await signup();
    const res = await request(app).post('/api/auth/signup').send({ ...kim, email: 'KIM@example.com' });
    expect(res.status).toBe(409);
  });

  it.each([
    ['이름 없음', { ...kim, name: '  ' }],
    ['이메일 형식 오류', { ...kim, email: 'not-email' }],
    ['비밀번호 8자 미만', { ...kim, password: 'short' }],
  ])('%s이면 400', async (_label, body) => {
    const res = await request(app).post('/api/auth/signup').send(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toBeTypeOf('string');
  });
});

describe('로그인·로그아웃', () => {
  it('맞으면 200 + token, 틀리면 401', async () => {
    await signup();
    const ok = await request(app).post('/api/auth/login').send({ email: kim.email, password: kim.password });
    expect(ok.status).toBe(200);
    expect(ok.body.user.email).toBe(kim.email);

    const wrong = await request(app).post('/api/auth/login').send({ email: kim.email, password: 'wrongpass1' });
    expect(wrong.status).toBe(401);
  });

  it('토큰으로 /me 조회, 로그아웃하면 그 토큰은 401', async () => {
    const token = await signup();
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(me.status).toBe(200);
    expect(me.body.name).toBe(kim.name);

    await request(app).post('/api/auth/logout').set('Authorization', `Bearer ${token}`).expect(204);
    const after = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(after.status).toBe(401);
  });

  it('토큰 없이 /me, /me/reports는 401', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/auth/me/reports')).status).toBe(401);
  });
});

describe('내 제보 목록', () => {
  it('로그인하고 낸 제보만, 내 것만 최신순으로 보인다', async () => {
    const kimToken = await signup(kim);
    const leeToken = await signup(lee);

    await request(app).post('/api/reports').set('Authorization', `Bearer ${kimToken}`).send(report); // 1 김
    await request(app).post('/api/reports').send(report); // 2 로그인 없이
    await request(app).post('/api/reports').set('Authorization', `Bearer ${leeToken}`).send(report); // 3 이
    await request(app).post('/api/reports').set('Authorization', `Bearer ${kimToken}`).send(report); // 4 김

    const mine = await request(app).get('/api/auth/me/reports').set('Authorization', `Bearer ${kimToken}`);
    expect(mine.status).toBe(200);
    expect(mine.body.map((r: { id: number }) => r.id)).toEqual([4, 1]);
    expect(mine.body[0]).not.toHaveProperty('ownerId');
  });

  it('잘못된 토큰으로 제보해도 제보는 접수된다 (로그인은 선택)', async () => {
    const res = await request(app).post('/api/reports').set('Authorization', 'Bearer abc').send(report);
    expect(res.status).toBe(201);
  });
});

describe('시연용 주민 계정', () => {
  it('데모 계정으로 로그인하면 접수·처리중·완료 제보 3건이 보인다', async () => {
    seedDemoCitizen();
    const login = await request(app).post('/api/auth/login').send({ email: DEMO_CITIZEN.email, password: DEMO_CITIZEN.password });
    expect(login.status).toBe(200);
    const mine = await request(app).get('/api/auth/me/reports').set('Authorization', `Bearer ${login.body.token}`);
    expect(mine.body.map((r: { status: string }) => r.status).sort()).toEqual(['완료', '접수', '처리중'].sort());
  });
});
