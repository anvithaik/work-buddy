import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Role } from '@workbuddy/shared';
import type { ClientSession, Model, Types } from 'mongoose';
import { User, UserDocument } from './schemas/user.schema.js';

// All database work for users lives here, so controllers stay small.
@Injectable()
export class UsersService {
  // @InjectModel gives us the Mongoose model for the "users" collection.
  constructor(@InjectModel(User.name) private readonly userModel: Model<User>) {}

  findByFirebaseUid(firebaseUid: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ firebaseUid }).exec();
  }

  create(data: Pick<User, 'firebaseUid' | 'email' | 'name'> & Partial<User>): Promise<UserDocument> {
    return this.userModel.create(data);
  }

  // Give a user one more role ($addToSet = add only if not already there).
  async addRole(userId: Types.ObjectId, role: Role, session?: ClientSession): Promise<void> {
    await this.userModel.updateOne({ _id: userId }, { $addToSet: { roles: role } }, { session }).orFail().exec();
  }

  // Used by the create-admin script: make an existing user admin,
  // or create the admin record if this person never synced before.
  upsertAdmin(firebaseUid: string, email: string, name: string): Promise<UserDocument> {
    return this.userModel
      .findOneAndUpdate(
        { firebaseUid },
        { $set: { roles: ['admin'], status: 'active' }, $setOnInsert: { email, name } },
        { upsert: true, returnDocument: 'after', runValidators: true },
      )
      .orFail()
      .exec();
  }
}
