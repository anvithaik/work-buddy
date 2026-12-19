import { updateProfileSchema } from '@workbuddy/shared';
import { describe, expect, it, vi } from 'vitest';
import type { UserDocument } from '../users/schemas/user.schema.js';
import type { UsersService } from '../users/users.service.js';
import { AuthService } from './auth.service.js';

// A pretend user document: save() only records that it was called.
function fakeUser() {
  return {
    name: 'Old Name',
    phone: '9876543210',
    email: 'a@b.com',
    roles: ['customer'],
    save: vi.fn(() => Promise.resolve()),
  } as unknown as UserDocument & { save: ReturnType<typeof vi.fn> };
}

describe('AuthService.updateProfile (PATCH /auth/me)', () => {
  const service = new AuthService({} as UsersService);

  it('changes name and phone and saves', async () => {
    const user = fakeUser();
    await service.updateProfile(user, { name: 'New Name', phone: '9123456780' });
    expect(user.name).toBe('New Name');
    expect(user.phone).toBe('9123456780');
    expect(user.save).toHaveBeenCalledOnce();
  });

  it('an empty phone removes the number', async () => {
    const user = fakeUser();
    await service.updateProfile(user, { name: 'Old Name', phone: '' });
    expect(user.phone).toBeUndefined();
  });

  it('never touches email or roles', async () => {
    const user = fakeUser();
    await service.updateProfile(user, { name: 'X Y', phone: '' });
    expect(user.email).toBe('a@b.com');
    expect(user.roles).toEqual(['customer']);
  });
});

describe('updateProfileSchema', () => {
  it('accepts a valid name + mobile, or an empty mobile', () => {
    expect(updateProfileSchema.safeParse({ name: ' Anvi ', phone: '9876543210' }).data).toEqual({
      name: 'Anvi',
      phone: '9876543210',
    });
    expect(updateProfileSchema.safeParse({ name: 'Anvi', phone: '' }).success).toBe(true);
  });

  it('rejects a short name, a bad mobile, and drops extra fields like roles', () => {
    expect(updateProfileSchema.safeParse({ name: 'A', phone: '' }).success).toBe(false);
    expect(updateProfileSchema.safeParse({ name: 'Anvi', phone: '12345' }).success).toBe(false);
    const parsed = updateProfileSchema.parse({ name: 'Anvi', phone: '', roles: ['admin'] });
    expect(parsed).not.toHaveProperty('roles');
  });
});
