import { Injectable, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Observable } from 'rxjs';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  // Optional: Override handleRequest to customize error handling or logging
  handleRequest<TUser = any>(err: any, user: any, info: any, context: ExecutionContext, status?: any): TUser {
    if (err || !user) {
      // Log the specific reason if available (e.g., from info)
      const logger = console; // Or use NestJS Logger
      logger.warn(`[JwtAuthGuard] Unauthorized access attempt: ${info?.message || err?.message || 'No user found'}`);
      throw err || new UnauthorizedException(info?.message || 'Unauthorized');
    }
    // If authentication is successful, Passport attaches the user to request.user
    return user;
  }

  // Optional: Override canActivate for additional logic before super.canActivate
  // canActivate(context: ExecutionContext): boolean | Promise<boolean> | Observable<boolean> {
  //   // Add custom logic here if needed
  //   return super.canActivate(context);
  // }
}
