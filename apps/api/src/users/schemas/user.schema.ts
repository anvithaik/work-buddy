import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import {
  ACCOUNT_STATUSES,
  ROLES,
  type AccountStatus,
  type Role,
} from '@workbuddy/shared';
import { HydratedDocument } from 'mongoose';

// One document in the "users" collection = one person using Work Buddy.
// Passwords are NOT here — Firebase stores and checks them.
// timestamps: true → Mongoose adds createdAt and updatedAt automatically.
@Schema({ timestamps: true })
export class User {
  // Links this record to the Firebase account (the "uid" inside the login token).
  @Prop({ type: String, required: true, unique: true })
  firebaseUid: string;

  @Prop({ type: String, required: true, lowercase: true, trim: true, index: true })
  email: string;

  @Prop({ type: String, required: true, trim: true })
  name: string;

  @Prop({ type: String, trim: true })
  phone?: string;

  // What this person can do. One account can have more than one role:
  //   ["customer"]           → everyone after registering
  //   ["customer", "worker"] → after an admin APPROVES their worker application
  //   ["admin"]              → only via the create-admin script
  // enum: the database rejects any value not in the ROLES list.
  @Prop({
    type: [String],
    enum: ROLES,
    default: ['customer'],
    validate: { validator: (v: Role[]) => v.length > 0, message: 'A user needs at least one role' },
  })
  roles: Role[];

  @Prop({ type: String, enum: ACCOUNT_STATUSES, default: 'active' })
  status: AccountStatus;

  // Filled when an admin suspends the account (Phase 7); removed again on "Activate".
  @Prop({ type: String })
  suspendedReason?: string;

  @Prop({ type: Date })
  suspendedAt?: Date;

  // UI language preference for the EN/ML toggle.
  @Prop({ type: String, enum: ['en', 'ml'], default: 'en' })
  locale: 'en' | 'ml';

  @Prop({ type: String })
  photoUrl?: string;
}

export type UserDocument = HydratedDocument<User>;
export const UserSchema = SchemaFactory.createForClass(User);
