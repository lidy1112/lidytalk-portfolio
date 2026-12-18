import { attachmentRoot } from '../../chat-settings/attachment-storage';
import { Injectable, NestInterceptor, ExecutionContext, CallHandler, Type, BadRequestException } from '@nestjs/common';
// Removed duplicate import line
import { FileInterceptor } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';
import { diskStorage } from 'multer';
import { extname, join } from 'path'; // Import join
import * as fs from 'fs'; // Import fs module
import { Observable } from 'rxjs';
import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import { Request } from 'express'; // Import Request type

// Factory function to create a dynamic Multer options object
function createMulterOptions(
  configService: ConfigService,
  fileType: 'profile' | 'chat', // Specify file type instead of config path
  fileFilter?: MulterOptions['fileFilter'],
  limits?: MulterOptions['limits'],
): MulterOptions {
  return {
    storage: diskStorage({
      destination: (req: Request, file, cb) => {
        const baseUploadPath = configService.get<string>('app.paths.uploads'); // Get common upload path
         if (!baseUploadPath) {
           return cb(new Error(`Configuration for path 'app.paths.uploads' not found.`), '');
         }

         let subfolderPath = '';
         let dynamicId = '';

         if (fileType === 'profile') {
           subfolderPath = 'profile-images';
           dynamicId = (req as any).user?.id; // Get userId
           if (!dynamicId) {
             return cb(new BadRequestException('User ID not found for profile image upload.'), '');
           }
         } else if (fileType === 'chat') {
           subfolderPath = 'chat-files';
           const roomId = req.params?.roomId;
           if (typeof roomId !== 'string' || !/^[a-f0-9-]{36}$/i.test(roomId)) {
             return cb(new BadRequestException('Room ID not found for chat file upload.'), '');
           }
           dynamicId = roomId;
         } else {
             // Handle unknown file types if necessary
             return cb(new BadRequestException('Invalid file type specified for upload.'), '');
         }

         // Construct the final destination path: base/subfolder/dynamicId
         const finalDest = fileType === 'chat' ? join(attachmentRoot(baseUploadPath), dynamicId) : join(baseUploadPath, subfolderPath, dynamicId);

         // Ensure the destination directory exists
         try {
           if (!fs.existsSync(finalDest)) {
             fs.mkdirSync(finalDest, { recursive: true });
           }
           cb(null, finalDest); // Pass the final destination path
         } catch (error) {
           console.error(`[Multer Destination] Failed to create directory: ${finalDest}. Please check if the parent directory has write permissions. Error:`, error);
           cb(error, '');
         }
      },
      filename: (req: Request, file, cb) => { // Add type hint for req
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
        const extension = extname(file.originalname);
        cb(null, `${uniqueSuffix}${extension}`);
      },
    }),
    fileFilter: fileFilter,
    limits: limits,
  };
}

// Function to create a dynamic interceptor class
export function DynamicFileInterceptor(
    fieldName: string,
    fileType: 'profile' | 'chat', // Accept fileType instead of configPath
    localOptions?: {
        fileFilter?: MulterOptions['fileFilter'],
        limits?: MulterOptions['limits'],
    }
): Type<NestInterceptor> {
  @Injectable()
  class MixinInterceptor implements NestInterceptor {
    private fileInterceptor: NestInterceptor;

    constructor(private readonly configService: ConfigService) {
      // Create the underlying FileInterceptor with dynamically generated options
      const multerOptions = createMulterOptions(
          this.configService,
          fileType, // Pass fileType to the factory
          localOptions?.fileFilter,
          localOptions?.limits
      );
      this.fileInterceptor = new (FileInterceptor(fieldName, multerOptions))();
    }

    intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
      // Explicitly cast the return type to satisfy the interface
      return this.fileInterceptor.intercept(context, next) as Observable<any>;
    }
  }
  return MixinInterceptor;
}
