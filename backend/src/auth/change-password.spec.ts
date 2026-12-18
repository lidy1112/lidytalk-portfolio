jest.mock('firebase-admin/auth', () => ({ getAuth: jest.fn() }));

import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { SessionEventsService } from '../common/services/session-events.service';
import { User } from '../users/entities/user.entity';
import { AuthService } from './auth.service';

describe('AuthService.changePassword', () => {
  let user: User;
  let userRepository: { findOneBy: jest.Mock; save: jest.Mock };
  let authService: AuthService;

  beforeEach(async () => {
    user = {
      id: 'user-1',
      email: 'tester@lidytalk.com',
      password: await bcrypt.hash('oldpass123', 4),
    } as unknown as User;

    userRepository = {
      findOneBy: jest.fn().mockResolvedValue(user),
      save: jest.fn().mockImplementation(async (entity) => entity),
    };

    authService = new AuthService(
      userRepository as any,
      {} as any,
      {} as any,
      { get: jest.fn((_k: string, fallback?: string) => fallback) } as any,
      {} as any,
      { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() } as any,
      new JwtService({}),
      { translate: jest.fn((k: string) => k) } as any,
      {} as any,
      new SessionEventsService(),
    );
  });

  it('rejects incorrect current password', async () => {
    await expect(
      authService.changePassword('user-1', {
        currentPassword: 'wrongpassword',
        newPassword: 'newpassword1',
      }),
    ).rejects.toThrow(UnauthorizedException);
    expect(userRepository.save).not.toHaveBeenCalled();
  });

  it('rejects reusing the same password', async () => {
    await expect(
      authService.changePassword('user-1', {
        currentPassword: 'oldpass123',
        newPassword: 'oldpass123',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(userRepository.save).not.toHaveBeenCalled();
  });

  it('updates and hashes new password when current password matches', async () => {
    await authService.changePassword('user-1', {
      currentPassword: 'oldpass123',
      newPassword: 'newpassword1',
    });

    expect(userRepository.save).toHaveBeenCalledTimes(1);
    const saved = userRepository.save.mock.calls[0][0] as User;
    expect(saved.password).not.toBe('newpassword1');
    await expect(bcrypt.compare('newpassword1', saved.password!)).resolves.toBe(true);
  });
});
