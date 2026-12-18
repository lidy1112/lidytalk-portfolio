import { registerAs } from '@nestjs/config';
import { join } from 'path';

export default registerAs('app', () => ({
  nodeEnv: process.env.NODE_ENV || 'development',
  paths: {
    // Common upload directory
    uploads: process.env.PATH_UPLOADS || join(process.cwd(), 'public', 'uploads'),
    // Keep old paths commented for reference if needed by interceptor logic initially
    // profileImages: process.env.PATH_PROFILE_IMAGES || join(process.cwd(), 'public', 'uploads', 'profile-images'),
     // chatFiles: process.env.PATH_CHAT_FILES || join(process.cwd(), 'public', 'uploads', 'chat-files'),
   },
   appUrl: process.env.APP_URL || 'http://localhost:3000', // Add APP_URL here
   // Add other configurations as needed
 }));
