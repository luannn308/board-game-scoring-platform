import assert from 'assert';
import { describe, it } from 'node:test';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../../src/models/User';
import authService from '../../src/services/auth.service';
import * as emailService from '../../src/services/email.service';

describe('Auth Service - register', () => {
  it('registers a valid user, hashes password, forces role USER, sends welcome email without password, and returns token', async () => {
    const generatedId = new mongoose.Types.ObjectId();
    const origFindOne = User.findOne;
    const origSave = User.prototype.save;
    const origSendWelcomeDescriptor = Object.getOwnPropertyDescriptor(emailService, 'sendWelcomeEmail');
    let emailCalledWith: { user: any; passwordArg: unknown } | null = null;

    try {
      User.findOne = (() => Promise.resolve(null)) as any;
      User.prototype.save = async function (this: any) {
        this._id = generatedId;
        return this;
      };
      Object.defineProperty(emailService, 'sendWelcomeEmail', {
        configurable: true,
        writable: true,
        value: async (user: any, passwordArg?: string) => {
          emailCalledWith = { user, passwordArg };
          return undefined;
        },
      });

      const result = await authService.register({
        name: '  Nguyen Van A  ',
        email: '  PlayerOne@Example.COM ',
        password: 'password123',
        role: 'ADMIN', // Attempt privilege escalation
      });

      assert.strictEqual(result.user.name, 'Nguyen Van A');
      assert.strictEqual(result.user.email, 'playerone@example.com');
      assert.strictEqual(result.user.role, 'USER');
      assert.ok(result.token);
      assert.notStrictEqual(result.user.password, 'password123');
      const passwordMatches = await bcrypt.compare('password123', result.user.password!);
      assert.strictEqual(passwordMatches, true);
      assert.ok(emailCalledWith);
      assert.strictEqual((emailCalledWith as any).user.email, 'playerone@example.com');
      assert.strictEqual((emailCalledWith as any).passwordArg, undefined);
    } finally {
      User.findOne = origFindOne;
      User.prototype.save = origSave;
      if (origSendWelcomeDescriptor) {
        Object.defineProperty(emailService, 'sendWelcomeEmail', origSendWelcomeDescriptor);
      }
    }
  });

  it('rejects registration when name is too short', async () => {
    await assert.rejects(
      () =>
        authService.register({
          name: 'A',
          email: 'valid@example.com',
          password: 'password123',
        }),
      /Tên hiển thị phải từ 2 đến 60 ký tự/
    );
  });

  it('rejects registration when email format is invalid', async () => {
    await assert.rejects(
      () =>
        authService.register({
          name: 'Valid Name',
          email: 'invalid-email',
          password: 'password123',
        }),
      /Email không hợp lệ/
    );
  });

  it('rejects registration when password is shorter than 6 characters', async () => {
    await assert.rejects(
      () =>
        authService.register({
          name: 'Valid Name',
          email: 'valid@example.com',
          password: '12345',
        }),
      /Mật khẩu phải có ít nhất 6 ký tự/
    );
  });

  it('rejects registration when email already exists', async () => {
    const origFindOne = User.findOne;
    try {
      User.findOne = (() => Promise.resolve({ _id: new mongoose.Types.ObjectId(), email: 'dup@example.com' })) as any;

      await assert.rejects(
        () =>
          authService.register({
            name: 'Valid Name',
            email: 'dup@example.com',
            password: 'password123',
          }),
        /Email này đã được sử dụng/
      );
    } finally {
      User.findOne = origFindOne;
    }
  });
});
