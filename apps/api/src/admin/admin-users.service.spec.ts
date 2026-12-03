import type { ClientSession, Model } from 'mongoose';
import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import type { NotificationsService } from '../notifications/notifications.service.js';
import type { RealtimeGateway } from '../realtime/realtime.gateway.js';
import type { RequestsService } from '../requests/requests.service.js';
import type { User, UserDocument } from '../users/schemas/user.schema.js';
import type { WorkerProfile } from '../workers/schemas/worker-profile.schema.js';
import { AdminUsersService } from './admin-users.service.js';

// Fakes: one user in a pretend database, and a RequestsService that records the call.
function setup(target: { roles: string[]; status: string; _id?: Types.ObjectId }) {
  const user = { _id: new Types.ObjectId(), ...target, save: vi.fn(() => Promise.resolve()) };
  const userModel = {
    findById: () => ({ session: () => ({ exec: () => Promise.resolve(user) }) }),
  } as unknown as Model<User>;
  const cancelAllFor = vi.fn(() => Promise.resolve(2));
  const service = new AdminUsersService(
    userModel,
    {} as Model<WorkerProfile>,
    { cancelAllFor } as unknown as RequestsService,
    {} as NotificationsService,
    {} as RealtimeGateway,
  );
  const admin = { _id: new Types.ObjectId(), roles: ['admin'] } as unknown as UserDocument;
  return { service, user, admin, cancelAllFor, session: {} as ClientSession };
}

describe('AdminUsersService.suspendInSession', () => {
  it('suspends with the reason and cancels the open requests', async () => {
    const { service, user, admin, cancelAllFor, session } = setup({ roles: ['customer', 'worker'], status: 'active' });
    const cancelled = await service.suspendInSession(admin, user._id, 'Cheated a customer', session);
    expect(user.status).toBe('suspended');
    expect((user as unknown as { suspendedReason: string }).suspendedReason).toBe('Cheated a customer');
    expect(user.save).toHaveBeenCalledWith({ session });
    expect(cancelAllFor).toHaveBeenCalledWith(user, session);
    expect(cancelled).toBe(2);
  });

  it('refuses admin accounts, yourself, and an account that is already suspended', async () => {
    const a = setup({ roles: ['admin'], status: 'active' });
    await expect(a.service.suspendInSession(a.admin, a.user._id, 'reason', a.session)).rejects.toThrow('Admin');

    const b = setup({ roles: ['customer'], status: 'active' });
    const self = { _id: b.user._id, roles: ['customer'] } as unknown as UserDocument;
    await expect(b.service.suspendInSession(self, b.user._id, 'reason', b.session)).rejects.toThrow('yourself');

    const c = setup({ roles: ['customer'], status: 'suspended' });
    await expect(c.service.suspendInSession(c.admin, c.user._id, 'reason', c.session)).rejects.toThrow('already');
    expect(c.cancelAllFor).not.toHaveBeenCalled();
  });
});
