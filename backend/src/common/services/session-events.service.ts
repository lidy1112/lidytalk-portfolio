import { Injectable } from '@nestjs/common';
import { Observable, Subject } from 'rxjs';
import { DeviceType } from '../../auth/device-type';

export interface SessionReplacedEvent {
  userId: string;
  deviceType: DeviceType;
  activeSessionId: string;
}

export interface UserSessionsRevokedEvent {
  userId: string;
  reason: string;
  excludeSessionId?: string;
}

@Injectable()
export class SessionEventsService {
  private readonly replaced$ = new Subject<SessionReplacedEvent>();
  private readonly userRevoked$ = new Subject<UserSessionsRevokedEvent>();

  get onSessionReplaced(): Observable<SessionReplacedEvent> {
    return this.replaced$.asObservable();
  }

  get onUserSessionsRevoked(): Observable<UserSessionsRevokedEvent> {
    return this.userRevoked$.asObservable();
  }

  notifySessionReplaced(event: SessionReplacedEvent): void {
    this.replaced$.next(event);
  }

  notifyUserSessionsRevoked(
    userId: string,
    reason = 'SESSION_REVOKED',
    excludeSessionId?: string,
  ): void {
    this.userRevoked$.next({ userId, reason, excludeSessionId });
  }
}
