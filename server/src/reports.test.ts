import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import app from './app';
import { resetReports } from './store/reports';

const valid = { type: '무단투기', content: '골목에 쓰레기가 쌓여 있어요', address: '대전 서구 둔산동 1' };

beforeEach(() => {
  resetReports(); // 테스트끼리 데이터가 섞이지 않게 매번 비운다
});

// ---- 로드맵의 필수 테스트 3개 ----

describe('필수 1: 제보가 저장되는가', () => {
  it('POST → 201, 서버가 id·status·createdAt을 채움, urgency는 무시', async () => {
    const res = await request(app)
      .post('/api/reports')
      .send({ ...valid, urgency: 3 });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ id: 1, ...valid, status: '접수' });
    expect(typeof res.body.createdAt).toBe('string');
    expect(res.body).not.toHaveProperty('urgency');

    const saved = await request(app).get('/api/reports/1');
    expect(saved.status).toBe(200);
    expect(saved.body.content).toBe(valid.content);
  });
});

describe('필수 2: 빈 내용은 거부되는가', () => {
  it.each(['', '   '])('content가 "%s"이면 400', async (content) => {
    const res = await request(app).post('/api/reports').send({ ...valid, content });
    expect(res.status).toBe(400);
    expect(res.body.error).toBeTypeOf('string');
  });
});

describe('필수 3: 상태가 바뀌는가', () => {
  it('PATCH → 바뀐 Report, 역방향(완료 → 접수)도 허용', async () => {
    await request(app).post('/api/reports').send(valid);

    const done = await request(app).patch('/api/reports/1').send({ status: '완료' });
    expect(done.status).toBe(200);
    expect(done.body.status).toBe('완료');

    const back = await request(app).patch('/api/reports/1').send({ status: '접수' });
    expect(back.status).toBe(200);
    expect(back.body.status).toBe('접수');
  });
});

// ---- API.md의 나머지 규칙 ----

describe('POST /api/reports 검사', () => {
  it('address가 공백이면 400', async () => {
    const res = await request(app).post('/api/reports').send({ ...valid, address: ' ' });
    expect(res.status).toBe(400);
  });

  it('type이 4종이 아니면 400', async () => {
    const res = await request(app).post('/api/reports').send({ ...valid, type: '쓰레기' });
    expect(res.status).toBe(400);
  });

  it('JSON 형식이 깨지면 400 + { error }', async () => {
    const res = await request(app)
      .post('/api/reports')
      .set('Content-Type', 'application/json')
      .send('{"type": ');
    expect(res.status).toBe(400);
    expect(res.body.error).toBeTypeOf('string');
  });
});

describe('GET /api/reports 필터', () => {
  beforeEach(async () => {
    await request(app).post('/api/reports').send(valid);
    await request(app).post('/api/reports').send({ ...valid, type: '오배출' });
  });

  it('조건이 없거나 빈 값이면 전체, 최신순', async () => {
    const res = await request(app).get('/api/reports').query({ type: '', status: '' });
    expect(res.status).toBe(200);
    expect(res.body.map((r: { id: number }) => r.id)).toEqual([2, 1]);
  });

  it('type으로 거르기', async () => {
    const res = await request(app).get('/api/reports').query({ type: '오배출' });
    expect(res.body).toHaveLength(1);
    expect(res.body[0].type).toBe('오배출');
  });

  it('없는 type/status 값이면 400', async () => {
    expect((await request(app).get('/api/reports').query({ type: '무단투귀' })).status).toBe(400);
    expect((await request(app).get('/api/reports').query({ status: '끝' })).status).toBe(400);
  });
});

describe('GET·PATCH /api/reports/:id 오류', () => {
  it('없는 id면 404', async () => {
    expect((await request(app).get('/api/reports/99')).status).toBe(404);
    expect((await request(app).patch('/api/reports/99').send({ status: '완료' })).status).toBe(404);
  });

  it('id 형식이 틀리면 400', async () => {
    expect((await request(app).get('/api/reports/abc')).status).toBe(400);
    expect((await request(app).patch('/api/reports/0').send({ status: '완료' })).status).toBe(400);
  });

  it('PATCH body가 비었거나 status가 틀리면 400', async () => {
    await request(app).post('/api/reports').send(valid);
    expect((await request(app).patch('/api/reports/1').send({})).status).toBe(400);
    expect((await request(app).patch('/api/reports/1').send({ status: '끝남' })).status).toBe(400);
  });
});

describe('제보 사진 (photos)', () => {
  const photo = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==';

  it('사진을 보내면 저장되고 조회할 때도 함께 온다', async () => {
    const res = await request(app).post('/api/reports').send({ ...valid, photos: [photo, photo] });
    expect(res.status).toBe(201);
    expect(res.body.photos).toEqual([photo, photo]);

    const saved = await request(app).get(`/api/reports/${res.body.id}`);
    expect(saved.body.photos).toEqual([photo, photo]);
  });

  it('사진이 없거나 빈 배열이면 photos 칸이 없다', async () => {
    const none = await request(app).post('/api/reports').send(valid);
    const empty = await request(app).post('/api/reports').send({ ...valid, photos: [] });
    expect(none.body).not.toHaveProperty('photos');
    expect(empty.body).not.toHaveProperty('photos');
  });

  it.each([
    ['4장 이상', [photo, photo, photo, photo]],
    ['이미지가 아닌 문자열', ['data:text/plain;base64,aGVsbG8=']],
    ['주소(URL) 문자열', ['https://example.com/a.jpg']],
    ['배열이 아님', photo],
  ])('%s이면 400', async (_label, photos) => {
    const res = await request(app).post('/api/reports').send({ ...valid, photos });
    expect(res.status).toBe(400);
    expect(res.body.error).toBeTypeOf('string');
  });

  it('요청 전체가 5MB를 넘으면 413과 { error }', async () => {
    const huge = `data:image/jpeg;base64,${'A'.repeat(6_000_000)}`;
    const res = await request(app).post('/api/reports').send({ ...valid, photos: [huge] });
    expect(res.status).toBe(413);
    expect(res.body.error).toBeTypeOf('string');
  });
});
