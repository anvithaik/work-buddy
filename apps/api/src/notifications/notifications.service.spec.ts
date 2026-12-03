import type { ClientSession, Connection, Model } from 'mongoose';
import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import type { RealtimeGateway } from '../realtime/realtime.gateway.js';
import { NotificationsService } from './notifications.service.js';
import type { Notification } from './schemas/notification.schema.js';

// Fakes: a "database" that just returns what was saved, and a gateway that records live pushes.
function setup(transactionImpl: (work: (s: ClientSession) => Promise<void>) => Promise<void>) {
  const model = {
    create: vi.fn((docs: object[]) =>
      Promise.resolve(docs.map((d) => ({ ...d, _id: new Types.ObjectId(), get: () => new Date() }))),
    ),
  } as unknown as Model<Notification>;
  const connection = { transaction: vi.fn(transactionImpl) } as unknown as Connection;
  const emitToUser = vi.fn();
  const realtime = { emitToUser } as unknown as RealtimeGateway;
  return { service: new NotificationsService(model, connection, realtime), emitToUser };
}

const note = { userId: new Types.ObjectId(), type: 'request_accepted' as const };

describe('NotificationsService — live push only after saving', () => {
  it('without a transaction: pushed live straight away', async () => {
    const { service, emitToUser } = setup(async () => {});
    await service.create(note);
    expect(emitToUser).toHaveBeenCalledTimes(1);
    expect(emitToUser.mock.calls[0][1]).toBe('notification');
  });

  it('inside a transaction: NOT pushed until the transaction has committed', async () => {
    let pushedBeforeCommit = -1;
    const { service, emitToUser } = setup(async (work) => {
      await work({} as ClientSession);
      pushedBeforeCommit = emitToUser.mock.calls.length; // still inside the transaction
    });
    await service.transaction(async (session) => {
      await service.create(note, session);
    });
    expect(pushedBeforeCommit).toBe(0);
    expect(emitToUser).toHaveBeenCalledTimes(1);
  });

  it('transaction fails → nothing is pushed', async () => {
    const { service, emitToUser } = setup(async (work) => {
      await work({} as ClientSession);
      throw new Error('commit failed');
    });
    await expect(
      service.transaction(async (session) => {
        await service.create(note, session);
      }),
    ).rejects.toThrow('commit failed');
    expect(emitToUser).not.toHaveBeenCalled();
  });

  it('a retried transaction pushes each notification only once', async () => {
    const { service, emitToUser } = setup(async (work) => {
      await work({} as ClientSession); // first try (pretend it failed and MongoDB retried)
      await work({} as ClientSession); // second try commits
    });
    await service.transaction(async (session) => {
      await service.create(note, session);
    });
    expect(emitToUser).toHaveBeenCalledTimes(1);
  });
});
