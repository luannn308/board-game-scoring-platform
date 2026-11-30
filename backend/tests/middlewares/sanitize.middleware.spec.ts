import assert from 'assert';
import { describe, it } from 'node:test';
import {
  hasDangerousMongoKey,
  preventNoSqlInjection,
} from '../../src/middlewares/sanitize.middleware';
import authService from '../../src/services/auth.service';
import { createUserLogic } from '../../src/services/user.service';
import User from '../../src/models/User';

const createMockRes = () => {
  const res: any = {
    statusCode: 200,
    body: null,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: any) {
      this.body = payload;
      return this;
    },
  };
  return res;
};

describe('Sanitize Middleware - preventNoSqlInjection', () => {
  it('allows clean payloads through', () => {
    const req: any = {
      body: { email: 'user@example.com', players: [{ name: 'Alice', score: 10 }] },
      query: { search: 'catan', page: '1' },
      params: { id: '507f1f77bcf86cd799439011' },
    };
    const res = createMockRes();
    let nextCalled = false;

    preventNoSqlInjection(req, res, () => {
      nextCalled = true;
    });

    assert.strictEqual(nextCalled, true);
    assert.strictEqual(res.statusCode, 200);
  });

  it('rejects nested MongoDB operator keys in req.body with 400', () => {
    const req: any = {
      body: { email: { $ne: null }, password: 'secret' },
      query: {},
      params: {},
    };
    const res = createMockRes();
    let nextCalled = false;

    preventNoSqlInjection(req, res, () => {
      nextCalled = true;
    });

    assert.strictEqual(nextCalled, false);
    assert.strictEqual(res.statusCode, 400);
    assert.strictEqual(res.body?.success, false);
  });

  it('rejects MongoDB operator keys inside arrays', () => {
    assert.strictEqual(hasDangerousMongoKey([{ filter: { $gt: '' } }]), true);
    assert.strictEqual(hasDangerousMongoKey({ constructor: { prototype: {} } }), true);
  });
});

describe('NoSQL Injection Defense - Auth & User Services', () => {
  it('rejects non-string email in authService.login without querying DB', async () => {
    const origFindOne = User.findOne;
    let queryCalled = false;
    try {
      User.findOne = (() => {
        queryCalled = true;
        return Promise.resolve(null);
      }) as any;

      await assert.rejects(
        () => authService.login({ $ne: null } as any, 'password123'),
        /Email hoặc mật khẩu không đúng/
      );
      assert.strictEqual(queryCalled, false);
    } finally {
      User.findOne = origFindOne;
    }
  });

  it('rejects non-string email in authService.forgotPassword without querying DB', async () => {
    const origFindOne = User.findOne;
    let queryCalled = false;
    try {
      User.findOne = (() => {
        queryCalled = true;
        return Promise.resolve(null);
      }) as any;

      await assert.rejects(
        () => authService.forgotPassword({ $regex: '.*' } as any),
        /Email không hợp lệ/
      );
      assert.strictEqual(queryCalled, false);
    } finally {
      User.findOne = origFindOne;
    }
  });

  it('rejects non-string email in createUserLogic without querying DB', async () => {
    const origFindOne = User.findOne;
    let queryCalled = false;
    try {
      User.findOne = (() => {
        queryCalled = true;
        return Promise.resolve(null);
      }) as any;

      await assert.rejects(
        () => createUserLogic({ email: { $ne: null } as any, name: 'Test' }),
        /Email không hợp lệ/
      );
      assert.strictEqual(queryCalled, false);
    } finally {
      User.findOne = origFindOne;
    }
  });
});
