import { Global, Module } from '@nestjs/common';
import { FirebaseService } from './firebase.service.js';

// @Global: any module can inject FirebaseService without importing this module.
@Global()
@Module({
  providers: [FirebaseService],
  exports: [FirebaseService],
})
export class FirebaseModule {}
