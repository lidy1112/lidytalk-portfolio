export class SyncResponseDto<T> {
  updated: T[];
  deletedIds: string[];
  serverTime: string;

  constructor(updated: T[], deletedIds: string[]) {
    this.updated = updated;
    this.deletedIds = deletedIds;
    this.serverTime = new Date().toISOString();
  }
}
