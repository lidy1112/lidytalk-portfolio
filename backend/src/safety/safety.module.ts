import {
  Module,
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { DataSource } from 'typeorm';
import { randomUUID } from 'crypto';
import { fetchLinkPreview } from './link-preview';
import { RateLimit, RateLimitGuard } from '../common/guards/rate-limit.guard';

export const REPORT_REASONS = [
  'spam',
  'harassment',
  'sexual',
  'fraud',
  'violence',
  'other',
];
const uuid = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
@Injectable()
export class SafetyService {
  constructor(private readonly db: DataSource) {}
  async member(user: string, room: string) {
    if (!uuid(room)) throw new BadRequestException('Invalid room');
    if (
      !(
        await this.db.query(
          'SELECT id FROM chat_participants WHERE userId=? AND roomId=? LIMIT 1',
          [user, room],
        )
      ).length
    )
      throw new ForbiddenException();
  }
  async report(user: string, body: any) {
    if (
      !uuid(body.targetUserId) ||
      body.targetUserId === user ||
      !REPORT_REASONS.includes(body.reason) ||
      typeof (body.details ?? '') !== 'string' ||
      (body.details ?? '').length > 1000
    )
      throw new BadRequestException('Invalid report');
    if (
      !(
        await this.db.query('SELECT id FROM users WHERE id=?', [
          body.targetUserId,
        ])
      ).length
    )
      throw new NotFoundException();
    let snapshot: string | null = null;
    if (body.messageId) {
      if (!uuid(body.messageId) || !uuid(body.roomId))
        throw new BadRequestException();
      await this.member(user, body.roomId);
      const rows = await this.db.query(
        'SELECT id,roomId,senderId,content,messageType,fileName,filePath,createdAt FROM chat_messages WHERE id=? AND roomId=? AND senderId=? AND deletedAt IS NULL',
        [body.messageId, body.roomId, body.targetUserId],
      );
      if (!rows.length) throw new NotFoundException();
      snapshot = JSON.stringify(rows[0]);
    } else if (body.roomId) {
      await this.member(user, body.roomId);
      await this.member(body.targetUserId, body.roomId);
    }
    const id = randomUUID();
    await this.db.query(
      'INSERT INTO safety_reports (id,reporterId,targetUserId,roomId,messageId,reason,details,snapshot) VALUES (?,?,?,?,?,?,?,?)',
      [
        id,
        user,
        body.targetUserId,
        body.roomId ?? null,
        body.messageId ?? null,
        body.reason,
        (body.details ?? '').trim(),
        snapshot,
      ],
    );
    return { id, status: 'open' };
  }
  async block(user: string, target: string, body: any) {
    if (!uuid(target) || target === user || typeof body.blocked !== 'boolean')
      throw new BadRequestException();
    await this.db.transaction(async (manager) => {
      await manager.query('SELECT id FROM users WHERE id=? FOR UPDATE', [user]);
      const targets = await manager.query(
        'SELECT nickname,name FROM users WHERE id=?',
        [target],
      );
      if (!targets.length) throw new NotFoundException();
      const existing = await manager.query(
        'SELECT id FROM friends WHERE userId=? AND linkedUserId=? AND deletedAt IS NULL',
        [user, target],
      );
      if (existing.length)
        await manager.query(
          'UPDATE friends SET isBlocked=?,updatedAt=NOW() WHERE userId=? AND linkedUserId=? AND deletedAt IS NULL',
          [body.blocked, user, target],
        );
      else if (body.blocked)
        await manager.query(
          'INSERT INTO friends (id,userId,linkedUserId,name,phones,isBlocked,isFavorite) VALUES (?,?,?,?,?,1,0)',
          [
            randomUUID(),
            user,
            target,
            (targets[0].nickname || targets[0].name || 'User').slice(0, 50),
            '[]',
          ],
        );
    });
    return { blocked: body.blocked };
  }
  blocks(user: string) {
    return this.db.query(
      'SELECT DISTINCT u.id,u.nickname,u.profileImageUrl FROM friends f JOIN users u ON u.id=f.linkedUserId WHERE f.userId=? AND f.isBlocked=1 AND f.deletedAt IS NULL ORDER BY u.nickname',
      [user],
    );
  }
  async browse(user: string, room: string, query: any, translatedIds: unknown = []) {
    await this.member(user, room);
    const q = typeof query.q === 'string' ? query.q.trim() : '';
    if (q.length > 100) throw new BadRequestException('Search is too long');
    const kind = query.kind ?? 'all';
    if (!['all', 'image', 'video', 'file', 'audio'].includes(kind))
      throw new BadRequestException('Invalid kind');
    const offset = Number(query.offset ?? 0);
    if (!Number.isSafeInteger(offset) || offset < 0 || offset > 100000)
      throw new BadRequestException('Invalid offset');
    const clauses = ['m.roomId=?', 'm.deletedAt IS NULL'];
    const params: any[] = [room];
    if (!Array.isArray(translatedIds) || translatedIds.length > 1000 || !translatedIds.every(uuid))
      throw new BadRequestException('Invalid translated message IDs');
    if (q) {
      const fields = ['LOCATE(?,m.content)>0', 'LOCATE(?,m.fileName)>0'];
      params.push(q, q);
      if (translatedIds.length) {
        fields.push('m.id IN (?)');
        params.push(translatedIds);
      }
      clauses.push('(' + fields.join(' OR ') + ')');
    }
    if (kind !== 'all') {
      clauses.push('m.filePath IS NOT NULL');
      const media: Record<string, string> = {
        image:
          "(COALESCE(m.mimeType,'') LIKE 'image/%' OR LOWER(COALESCE(m.fileName,m.filePath,'')) REGEXP '[.](jpg|jpeg|png|gif|webp|heic)$')",
        video:
          "(COALESCE(m.mimeType,'') LIKE 'video/%' OR LOWER(COALESCE(m.fileName,m.filePath,'')) REGEXP '[.](mp4|mov|m4v|webm|avi)$')",
        audio:
          "(COALESCE(m.mimeType,'') LIKE 'audio/%' OR m.messageType='audio' OR LOWER(COALESCE(m.fileName,m.filePath,'')) REGEXP '[.](mp3|m4a|wav|aac|ogg)$')",
      };
      if (kind === 'file')
        clauses.push(`NOT (${Object.values(media).join(' OR ')})`);
      else clauses.push(media[kind]);
    }
    const rows = await this.db.query(
      `SELECT m.*,u.nickname,u.name,u.profileImageUrl FROM chat_messages m LEFT JOIN users u ON u.id=m.senderId WHERE ${clauses.join(' AND ')} ORDER BY m.createdAt DESC,m.id DESC LIMIT 51 OFFSET ?`,
      [...params, offset],
    );
    return {
      items: rows
        .slice(0, 50)
        .map(({ nickname, name, profileImageUrl, ...m }) => ({
          ...m,
          sender: m.senderId
            ? { id: m.senderId, nickname, name, profileImageUrl }
            : null,
        })),
      hasMore: rows.length > 50,
      nextOffset: offset + Math.min(rows.length, 50),
    };
  }

  async searchAll(user: string, rawQuery: unknown) {
    const q = typeof rawQuery === 'string' ? rawQuery.trim() : '';
    if (!q || q.length > 100) throw new BadRequestException('Invalid search query');
    const participantRooms = await this.db.query(
      'SELECT roomId FROM chat_participants WHERE userId=?',
      [user],
    );
    const roomIds: string[] = participantRooms.map((r: { roomId: string }) => r.roomId);
    if (!roomIds.length) return { rooms: [], messages: [] };

    const matchingRooms = await this.db.query(
      `SELECT DISTINCT cp.roomId FROM chat_participants cp JOIN chat_rooms r ON r.id=cp.roomId LEFT JOIN users u ON u.id=cp.userId WHERE cp.roomId IN (?) AND r.deletedAt IS NULL AND (LOCATE(?,COALESCE(r.name,''))>0 OR (cp.userId<>? AND (LOCATE(?,COALESCE(u.nickname,''))>0 OR LOCATE(?,COALESCE(u.name,''))>0))) LIMIT 30`,
      [roomIds, q, user, q, q],
    );

    const messages = await this.db.query(
      `SELECT m.id,m.roomId,m.senderId,m.content,m.messageType,m.fileName,m.createdAt,u.nickname,u.name,u.profileImageUrl FROM chat_messages m LEFT JOIN users u ON u.id=m.senderId WHERE m.roomId IN (?) AND m.deletedAt IS NULL AND m.messageType<>'system' AND (LOCATE(?,COALESCE(m.content,''))>0 OR LOCATE(?,COALESCE(m.fileName,''))>0) ORDER BY m.createdAt DESC, m.id DESC LIMIT 50`,
      [roomIds, q, q],
    );

    return {
      rooms: matchingRooms.map((r: { roomId: string }) => r.roomId),
      messages: messages.map(({ nickname, name, profileImageUrl, ...m }: any) => ({
        ...m,
        sender: m.senderId ? { id: m.senderId, nickname, name, profileImageUrl } : null,
      })),
    };
  }

  linkPreview(url: string) {
    return fetchLinkPreview(url);
  }
}
@Controller('safety')
@UseGuards(AuthGuard('jwt'))
export class SafetyController {
  constructor(private readonly safety: SafetyService) {}
  @Post('reports') report(@Req() req, @Body() body) {
    return this.safety.report(req.user.id, body);
  }
  @Get('blocks') blocks(@Req() req) {
    return this.safety.blocks(req.user.id);
  }
  @Post('blocks/:target') block(
    @Req() req,
    @Param('target') target: string,
    @Body() body,
  ) {
    return this.safety.block(req.user.id, target, body);
  }
  @Post('rooms/:room/browse')
  browseTranslations(@Req() req, @Param('room') room: string, @Query() query, @Body('ids') ids: string[]) {
    return this.safety.browse(req.user.id, room, query, ids);
  }

  @Get('rooms/:room/browse') browse(
    @Req() req,
    @Param('room') room: string,
    @Query() query,
  ) {
    return this.safety.browse(req.user.id, room, query);
  }

  @Get('search')
  @UseGuards(RateLimitGuard)
  @RateLimit({ limit: 30, windowMs: 60_000, keyBy: 'userOrIp' })
  search(@Req() req, @Query('q') q?: string) {
    return this.safety.searchAll(req.user.id, q);
  }

  @Get('link-preview')
  @UseGuards(RateLimitGuard)
  @RateLimit({ limit: 30, windowMs: 60_000, keyBy: 'userOrIp' })
  linkPreview(@Query('url') url: string) {
    return this.safety.linkPreview(url);
  }
}
@Module({ controllers: [SafetyController], providers: [SafetyService] })
export class SafetyModule {}
