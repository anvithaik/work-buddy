import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument } from './schemas/user.schema.js';

// All database work for users lives here, so controllers stay small.
@Injectable()
export class UsersService {
  // @InjectModel gives us the Mongoose model for the "users" collection.
  constructor(@InjectModel(User.name) private readonly userModel: Model<User>) {}

  findByFirebaseUid(firebaseUid: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ firebaseUid }).exec();
  }

  create(data: Pick<User, 'firebaseUid' | 'email' | 'name' | 'role'> & Partial<User>): Promise<UserDocument> {
    return this.userModel.create(data);
  }

  // Used by the create-admin script: make an existing user admin,
  // or create the admin record if this person never synced before.
  upsertAdmin(firebaseUid: string, email: string, name: string): Promise<UserDocument> {
    return this.userModel
      .findOneAndUpdate(
        { firebaseUid },
        { $set: { role: 'admin', status: 'active' }, $setOnInsert: { email, name } },
        { upsert: true, returnDocument: 'after', runValidators: true },
      )
      .orFail()
      .exec();
  }
}
