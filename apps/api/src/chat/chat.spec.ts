import { CHAT_LIMITS, sendMessageSchema } from '@workbuddy/shared';
import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { sideOf, toConversationView, type PopulatedConversation } from './chat-view.js';

const image = {
  url: 'https://res.cloudinary.com/demo/image/upload/v1/workbuddy/chat/x/a.jpg',
  publicId: 'workbuddy/chat/x/a',
};

describe('sendMessageSchema', () => {
  it('accepts text, a photo, or both', () => {
    expect(sendMessageSchema.safeParse({ text: 'Hello' }).success).toBe(true);
    expect(sendMessageSchema.safeParse({ image }).success).toBe(true);
    expect(sendMessageSchema.safeParse({ text: 'See this', image }).success).toBe(true);
  });

  it('refuses an empty message (spaces only count as empty)', () => {
    expect(sendMessageSchema.safeParse({}).success).toBe(false);
    expect(sendMessageSchema.safeParse({ text: '   ' }).success).toBe(false);
  });

  it('refuses text over the limit, and photos not on Cloudinary', () => {
    expect(sendMessageSchema.safeParse({ text: 'a'.repeat(CHAT_LIMITS.textMax + 1) }).success).toBe(false);
    expect(sendMessageSchema.safeParse({ image: { url: 'https://evil.example/a.jpg', publicId: 'a' } }).success).toBe(
      false,
    );
  });
});

describe('chat access', () => {
  const customer = new Types.ObjectId();
  const workerUser = new Types.ObjectId();
  const conversation: PopulatedConversation = {
    _id: new Types.ObjectId(),
    customerId: { _id: customer, name: 'Customer' },
    workerUserId: { _id: workerUser, name: 'Worker' },
    workerId: { _id: new Types.ObjectId(), availabilityStatus: 'offline' },
    lastActivityAt: new Date(),
    unreadCustomer: 2,
    unreadWorker: 5,
  };

  it('knows each side, and refuses anyone else', () => {
    expect(sideOf(conversation, customer)).toBe('customer');
    expect(sideOf(conversation, workerUser)).toBe('worker');
    expect(sideOf(conversation, new Types.ObjectId())).toBeNull();
  });

  it('works with plain ids too (before populate)', () => {
    expect(sideOf({ customerId: customer, workerUserId: workerUser }, workerUser)).toBe('worker');
  });

  it('shows each side the OTHER person and their OWN unread count', () => {
    const forCustomer = toConversationView(conversation, 'customer');
    expect(forCustomer.other.name).toBe('Worker');
    expect(forCustomer.other.availability).toBe('offline'); // "worker is offline" note
    expect(forCustomer.unread).toBe(2);

    const forWorker = toConversationView(conversation, 'worker');
    expect(forWorker.other.name).toBe('Customer');
    expect(forWorker.unread).toBe(5);
  });
});
