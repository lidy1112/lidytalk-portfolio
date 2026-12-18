# Server-Side Recommendations for API Endpoint Implementation

## Overview
This document outlines the recommended changes to the server-side implementation to address issues with API endpoints for chatroom details. The client was trying to use an endpoint that doesn't exist on the server.

## Client Implementation Details
The Flutter client is using Dio for HTTP requests with proper authentication:
- Authentication tokens are sent as `Authorization: Bearer <token>` headers
- The client has proper token refresh mechanisms
- The client's user agent is `Dart/3.7 (dart:io)`

## Current Workaround
The client has been updated to use the `/chatrooms/:roomId/messages` endpoint instead of the non-existent `/chatrooms/:roomId` endpoint. However, this is not an ideal solution because:
1. It requires making two API requests instead of one
2. It's less efficient and increases network traffic
3. It may not always return the most up-to-date chatroom details

## Recommended Server-Side Changes

### 1. Implement GET /chatrooms/:roomId Endpoint
We recommend implementing a dedicated endpoint for retrieving specific chatroom details:

```typescript
// NestJS Controller Example
@Controller('chatrooms')
export class ChatroomsController {
  constructor(private readonly chatroomsService: ChatroomsService) {}

  @Get(':roomId')
  @UseGuards(JwtAuthGuard)
  async getChatroomById(@Param('roomId') roomId: string, @Request() req) {
    // Get the user ID from the JWT token
    const userId = req.user.id;

    // Fetch the chatroom with participants
    const chatroom = await this.chatroomsService.findChatroomById(roomId, userId);

    // Return 404 if chatroom doesn't exist or user doesn't have access
    if (!chatroom) {
      throw new NotFoundException('Chatroom not found or access denied');
    }

    return chatroom;
  }
}
```

### 2. Implement NestJS Exception Filter for Authentication Errors
Create a dedicated exception filter to provide clearer error messages for authentication issues:

```typescript
// auth-exception.filter.ts
@Catch(UnauthorizedException)
export class AuthExceptionFilter implements ExceptionFilter {
  catch(exception: UnauthorizedException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();
    const request = ctx.getRequest();

    // Log detailed information about the request
    console.error('Authentication error:', {
      path: request.url,
      method: request.method,
      userAgent: request.headers['user-agent'],
      hasAuthHeader: !!request.headers.authorization,
      // Log partial token info (first few chars) for debugging
      tokenPreview: request.headers.authorization 
        ? `${request.headers.authorization.substring(0, 15)}...` 
        : 'none',
      timestamp: new Date().toISOString(),
    });

    // Return a clear error response
    response.status(401).json({
      statusCode: 401,
      message: 'Authentication failed: Invalid or expired token',
      error: 'Unauthorized',
      timestamp: new Date().toISOString(),
    });
  }
}
```

Register the filter in your NestJS application:

```typescript
// main.ts
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalFilters(new AuthExceptionFilter());
  await app.listen(3000);
}
bootstrap();
```

### 3. Verify JWT Token Validation
Ensure the JWT strategy correctly validates tokens and handles expired tokens:

```typescript
// jwt.strategy.ts
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_SECRET'),
    });
  }

  async validate(payload: any) {
    // Log validation attempts for debugging
    console.log('JWT validation attempt:', {
      userId: payload.sub,
      timestamp: new Date().toISOString(),
    });

    // Return the user data to be attached to the request
    return { id: payload.sub, email: payload.email };
  }
}
```

## Testing Recommendations
After implementing these changes, test the following scenarios:
1. Access chatroom details with a valid token
2. Access chatroom details with an expired token (should trigger refresh)
3. Access chatroom details with an invalid token
4. Access chatroom details without a token

## Expected Behavior
- Valid requests should return chatroom details with participants
- Invalid authentication should return clear 401 errors with helpful messages
- Detailed logs should be generated for authentication failures
