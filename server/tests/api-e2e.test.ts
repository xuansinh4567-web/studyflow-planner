import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { createDatabase } from '../src/config/db.js';

function setupTestApp() {
  const db = createDatabase(':memory:');
  const app = createApp(db, {
    jwtSecret: 'test-jwt-secret-key-min-16-chars',
    llmCaller: null, // deterministic fallback
  });
  return { db, app };
}

describe('Study Planner API E2E (@spec REQ-01..REQ-10)', () => {
  it('@spec REQ-01 enforces JWT auth and strict tenant isolation between users', async () => {
    const { app } = setupTestApp();

    const unauth = await request(app).get('/api/courses');
    expect(unauth.status).toBe(401);

    const userA = await request(app).post('/api/auth/register').send({
      email: 'a@student.edu',
      password: 'password123',
      fullName: 'Sinh viên A',
    });
    expect(userA.status).toBe(201);
    const tokenA = userA.body.token;

    const userB = await request(app).post('/api/auth/register').send({
      email: 'b@student.edu',
      password: 'password123',
      fullName: 'Sinh viên B',
    });
    const tokenB = userB.body.token;

    const createdCourse = await request(app)
      .post('/api/courses')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Giải tích 1', code: 'MATH101', color: '#3b82f6' });
    expect(createdCourse.status).toBe(201);
    const courseId = createdCourse.body.course.id;

    // User B must not see or delete User A's course
    const listB = await request(app).get('/api/courses').set('Authorization', `Bearer ${tokenB}`);
    expect(listB.body.courses).toHaveLength(0);

    const delB = await request(app)
      .delete(`/api/courses/${courseId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(delB.status).toBe(404);
  });

  it('@spec REQ-02 REQ-03 REQ-06 REQ-08 REQ-09 full workflow with HITL gate & fail-closed checks', async () => {
    const { db, app } = setupTestApp();

    const reg = await request(app).post('/api/auth/register').send({
      email: 'hung@student.edu',
      password: 'password123',
      fullName: 'Hùng',
    });
    const token = reg.body.token;

    // Create course & assignment
    const cRes = await request(app)
      .post('/api/courses')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Cấu trúc dữ liệu', code: 'CS201', color: '#10b981' });
    const courseId = cRes.body.course.id;

    const aRes = await request(app)
      .post('/api/assignments')
      .set('Authorization', `Bearer ${token}`)
      .send({
        courseId,
        title: 'Báo cáo Cây nhị phân',
        dueDate: '2026-12-10',
        priority: 'high',
        estimatedMinutes: 120,
      });
    expect(aRes.status).toBe(201);
    const assignmentId = aRes.body.assignment.id;

    // Invalid time range rejected (REQ-06)
    const badAvail = await request(app)
      .post('/api/schedules/availability')
      .set('Authorization', `Bearer ${token}`)
      .send({ dayOfWeek: 1, startTime: '20:00', endTime: '18:00' });
    expect(badAvail.status).toBe(400);

    // Valid availability
    const goodAvail = await request(app)
      .post('/api/schedules/availability')
      .set('Authorization', `Bearer ${token}`)
      .send({ dayOfWeek: 1, startTime: '19:00', endTime: '21:00' });
    expect(goodAvail.status).toBe(201);

    // AI Breakdown creates pending_review proposal (REQ-08) without mutating subtasks
    const brRes = await request(app)
      .post('/api/ai/breakdown')
      .set('Authorization', `Bearer ${token}`)
      .send({ assignmentId });
    expect(brRes.status).toBe(201);
    const proposal = brRes.body.proposal;
    expect(proposal.status).toBe('pending_review');
    expect(proposal.payload.steps.length).toBe(4);

    // Subtasks still 0 before approval
    const beforeList = await request(app)
      .get('/api/assignments')
      .set('Authorization', `Bearer ${token}`);
    expect(beforeList.body.assignments[0].subtasks).toHaveLength(0);

    // Hash mismatch rejected (REQ-09)
    const badHash = await request(app)
      .post(`/api/ai/proposals/${proposal.id}/approve`)
      .set('Authorization', `Bearer ${token}`)
      .send({ payloadSha256: '0'.repeat(64) });
    expect(badHash.status).toBe(409);

    // Valid approval with subset selection (only steps 0 and 2)
    const approveRes = await request(app)
      .post(`/api/ai/proposals/${proposal.id}/approve`)
      .set('Authorization', `Bearer ${token}`)
      .send({ payloadSha256: proposal.payload_sha256, selectedIndices: [0, 2] });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.appliedCount).toBe(2);

    // Double approval rejected (idempotency - REQ-09)
    const doubleApprove = await request(app)
      .post(`/api/ai/proposals/${proposal.id}/approve`)
      .set('Authorization', `Bearer ${token}`)
      .send({ payloadSha256: proposal.payload_sha256 });
    expect(doubleApprove.status).toBe(409);

    // Expired proposal rejected with 410 (REQ-09)
    const wpRes = await request(app)
      .post('/api/ai/weekly-plan')
      .set('Authorization', `Bearer ${token}`)
      .send({ weekStart: '2026-12-07' });
    expect(wpRes.status).toBe(201);
    const wp = wpRes.body.proposal;
    await db.run('UPDATE ai_proposals SET expires_at = ? WHERE id = ?', [
      '2020-01-01T00:00:00.000Z',
      wp.id,
    ]);
    const expiredApprove = await request(app)
      .post(`/api/ai/proposals/${wp.id}/approve`)
      .set('Authorization', `Bearer ${token}`)
      .send({ payloadSha256: wp.payload_sha256 });
    expect(expiredApprove.status).toBe(410);
  });

  it('@spec REQ-06 rejects overlapping fixed schedules and availability slots with 409', async () => {
    const { app } = setupTestApp();
    const reg = await request(app).post('/api/auth/register').send({
      email: 'overlap@student.edu',
      password: 'password123',
      fullName: 'Overlap Tester',
    });
    const token = reg.body.token;

    const fx1 = await request(app)
      .post('/api/schedules/fixed')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Giải tích', dayOfWeek: 1, startTime: '07:30', endTime: '09:30' });
    expect(fx1.status).toBe(201);

    // Overlapping fixed schedule on same day must be rejected (409)
    const fxOverlap = await request(app)
      .post('/api/schedules/fixed')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Vật lý', dayOfWeek: 1, startTime: '08:30', endTime: '10:30' });
    expect(fxOverlap.status).toBe(409);

    // Availability overlapping fixed schedule must be rejected (409)
    const avOverlapFixed = await request(app)
      .post('/api/schedules/availability')
      .set('Authorization', `Bearer ${token}`)
      .send({ dayOfWeek: 1, startTime: '07:00', endTime: '08:00' });
    expect(avOverlapFixed.status).toBe(409);

    // Valid availability slot
    const av1 = await request(app)
      .post('/api/schedules/availability')
      .set('Authorization', `Bearer ${token}`)
      .send({ dayOfWeek: 1, startTime: '19:00', endTime: '21:00' });
    expect(av1.status).toBe(201);

    // Overlapping availability slot must be rejected (409)
    const av2 = await request(app)
      .post('/api/schedules/availability')
      .set('Authorization', `Bearer ${token}`)
      .send({ dayOfWeek: 1, startTime: '20:00', endTime: '22:00' });
    expect(av2.status).toBe(409);
  });

  it('@spec REQ-11 seeds demo data cleanly and prevents accidental duplicate seed unless replaceExisting is true', async () => {
    const { app } = setupTestApp();
    const reg = await request(app).post('/api/auth/register').send({
      email: 'demo@student.edu',
      password: 'password123',
      fullName: 'Demo User',
    });
    const token = reg.body.token;

    const seed1 = await request(app)
      .post('/api/demo/seed')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(seed1.status).toBe(201);
    expect(seed1.body.seeded.coursesCount).toBe(4);
    expect(seed1.body.seeded.assignmentsCount).toBe(6);

    // Second call without replaceExisting rejected (409)
    const seedDup = await request(app)
      .post('/api/demo/seed')
      .set('Authorization', `Bearer ${token}`)
      .send({ replaceExisting: false });
    expect(seedDup.status).toBe(409);

    // With replaceExisting=true succeeds cleanly without doubling records
    const seedReplace = await request(app)
      .post('/api/demo/seed')
      .set('Authorization', `Bearer ${token}`)
      .send({ replaceExisting: true });
    expect(seedReplace.status).toBe(201);

    const coursesRes = await request(app)
      .get('/api/courses')
      .set('Authorization', `Bearer ${token}`);
    expect(coursesRes.body.courses).toHaveLength(4);
  });

  it('@spec REQ-12 records secret-redacted AI traces per call and exposes GET /api/ai/traces', async () => {
    const { app } = setupTestApp();
    const reg = await request(app).post('/api/auth/register').send({
      email: 'trace@student.edu',
      password: 'password123',
      fullName: 'Trace User',
    });
    const token = reg.body.token;

    await request(app).post('/api/demo/seed').set('Authorization', `Bearer ${token}`).send({});
    const tasksRes = await request(app).get('/api/assignments').set('Authorization', `Bearer ${token}`);
    const firstTaskId = tasksRes.body.assignments[0].id;

    const brRes = await request(app)
      .post('/api/ai/breakdown')
      .set('Authorization', `Bearer ${token}`)
      .send({ assignmentId: firstTaskId });
    expect(brRes.status).toBe(201);
    expect(brRes.body.trace).toBeDefined();
    expect(brRes.body.trace.run_id).toBeTruthy();
    expect(brRes.body.trace.decision).toBe('FALLBACK');

    const tracesRes = await request(app).get('/api/ai/traces').set('Authorization', `Bearer ${token}`);
    expect(tracesRes.status).toBe(200);
    expect(tracesRes.body.traces).toHaveLength(1);
    expect(tracesRes.body.traces[0].operation).toBe('breakdown');
    expect(tracesRes.body.traces[0].prompt_version).toBeTruthy();
  });

  it('@spec REQ-01 supports Google OAuth login, links account, and blocks password login for OAuth-only user', async () => {
    const db = createDatabase(':memory:');
    const app = createApp(db, {
      jwtSecret: 'test-secret-key-123456',
      googleClientId: 'test-client-id.apps.googleusercontent.com',
      verifyGoogle: async (token) => {
        if (token === 'valid-google-id-token-123456') {
          return {
            sub: 'google-sub-1001',
            email: 'google.student@example.com',
            emailVerified: true,
            fullName: 'Google Student',
          };
        }
        throw new Error('Invalid token');
      },
    });

    const cfg = await request(app).get('/api/auth/google/config');
    expect(cfg.status).toBe(200);
    expect(cfg.body.enabled).toBe(true);
    expect(cfg.body.clientId).toBe('test-client-id.apps.googleusercontent.com');

    const badRes = await request(app).post('/api/auth/google').send({ idToken: 'invalid-google-id-token-123456' });
    expect(badRes.status).toBe(401);

    const okRes = await request(app).post('/api/auth/google').send({ idToken: 'valid-google-id-token-123456' });
    expect(okRes.status).toBe(200);
    expect(okRes.body.user.email).toBe('google.student@example.com');
    expect(okRes.body.token).toBeTruthy();

    const pwLogin = await request(app).post('/api/auth/login').send({
      email: 'google.student@example.com',
      password: 'any-password',
    });
    expect(pwLogin.status).toBe(401);
  });
});
