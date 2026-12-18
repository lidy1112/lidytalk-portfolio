import {
  Module,
  Controller,
  Get,
  Patch,
  Param,
  Query,
  Body,
  Req,
  Res,
  Injectable,
  UseGuards,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { DataSource } from 'typeorm';
import { join } from 'node:path';
import { attachmentRoot } from './attachment-storage';
import { NotFoundException } from '@nestjs/common';
import { Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { htmlHeader, htmlMessage } from './html-export';
import {
  languageNames,
  normalizeTranslationLangCode,
} from '../translator/translator.service';

export function normalizeBotLanguageSetting(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== 'string') {
    throw new BadRequestException('Invalid botLanguage');
  }
  const normalized = normalizeTranslationLangCode(raw);
  if (!normalized || normalized === 'auto') {
    return null;
  }
  if (!languageNames[normalized]) {
    throw new BadRequestException(`Unsupported botLanguage: ${raw}`);
  }
  return normalized;
}

@Injectable()
export class ChatSettingsService {
  constructor(private readonly db: DataSource, private readonly config?: ConfigService) {}
  async member(user: string, room: string) {
    if (!/^[a-f0-9-]{36}$/i.test(room))
      throw new BadRequestException('Invalid room');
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
  async get(user: string, room: string) {
    await this.member(user, room);
    const [p] = await this.db.query(
      'SELECT isMuted,isPinned,pinnedAt,botLanguage FROM chat_room_preferences WHERE userId=? AND roomId=?',
      [user, room],
    );
    return {
      isMuted: !!p?.isMuted,
      isPinned: !!p?.isPinned,
      pinnedAt: p?.pinnedAt ?? null,
      botLanguage: p?.botLanguage ?? null,
    };
  }
  async update(user: string, room: string, body: any) {
    const keys = Object.keys(body ?? {});
    if (
      !keys.length ||
      keys.some((k) => {
        if (k === 'isMuted' || k === 'isPinned') {
          return typeof body[k] !== 'boolean';
        }
        if (k === 'botLanguage') {
          return body[k] !== null && typeof body[k] !== 'string';
        }
        return true;
      })
    )
      throw new BadRequestException('Invalid settings');
    const normalizedPayload: Record<string, boolean | string | null> = {};
    for (const k of keys) {
      normalizedPayload[k] =
        k === 'botLanguage'
          ? normalizeBotLanguageSetting(body[k])
          : body[k];
    }
    await this.member(user, room);
    // Partial upserts are atomic: toggling mute never overwrites a concurrent pin or botLanguage.
    const columns = keys.join(',');
    const values = keys.map((k) => normalizedPayload[k]);
    const pinSql = keys.includes('isPinned')
      ? ',pinnedAt=IF(VALUES(isPinned)=1,COALESCE(pinnedAt,CURRENT_TIMESTAMP(6)),NULL)'
      : '';
    await this.db.query(
      `INSERT INTO chat_room_preferences (userId,roomId,${columns}${keys.includes('isPinned') ? ',pinnedAt' : ''}) VALUES (?, ?, ${keys.map(() => '?').join(',')}${keys.includes('isPinned') ? ',IF(?=1,CURRENT_TIMESTAMP(6),NULL)' : ''}) ON DUPLICATE KEY UPDATE ${keys.map((k) => `${k}=VALUES(${k})`).join(',')}${pinSql},updatedAt=CURRENT_TIMESTAMP(6)`,
      [
        user,
        room,
        ...values,
        ...(keys.includes('isPinned') ? [normalizedPayload.isPinned] : []),
      ],
    );
    return this.get(user, room);
  }
  async attachment(user: string, room: string, name: string, res: Response) {
    await this.member(user, room);
    if (!name || /[/\\\x00-\x1f]/.test(name) || name.startsWith('.')) throw new NotFoundException();
    const rows = await this.db.query(
      'SELECT id FROM chat_messages WHERE roomId=? AND filePath=? AND deletedAt IS NULL LIMIT 1',
      [room, `/uploads/chat-files/${room}/${name}`],
    );
    if (!rows.length) throw new NotFoundException();
    res.set({
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': 'attachment',
      'Content-Security-Policy': "sandbox; default-src 'none'",
    });
    return res.sendFile(name, { root: join(attachmentRoot(this.config!.getOrThrow('app.paths.uploads')), room), cacheControl: false });
  }

  async export(user: string, room: string, res: Response, format = 'txt') {
    await this.member(user, room);
    if (!['html', 'txt'].includes(format)) throw new BadRequestException('Unknown export format');
    const html = format === 'html';
    const uploads = html ? this.config!.getOrThrow<string>('app.paths.uploads') : '';
    const cutoff = new Date();
    res.setHeader('Content-Type', html ? 'text/html; charset=utf-8' : 'text/plain; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
       `attachment; filename="LidyTalk-conversation.${format}"`,
    );
    res.setHeader('Cache-Control', 'no-store');
    res.write(
      html ? htmlHeader : '\uFEFFLidyTalk conversation export\nTimes: UTC\nExported: ' +
        cutoff.toISOString() +
        '\nOriginal messages and attachment references. Media files are not embedded.\n\n',
    );
    const write = async (text: string) => {
        if (!res.write(text))
          await new Promise<void>((resolve) => {
            const done = () => {
              res.off('drain', done);
              res.off('close', done);
              resolve();
            };
            res.once('drain', done);
            res.once('close', done);
          });
    };
    let cursorDate: string | null = null,
      cursorId = '';
    try {
      while (!res.destroyed) {
        const rows = await this.db.query(
          `SELECT m.id,m.createdAt,DATE_FORMAT(m.createdAt,'%Y-%m-%d %H:%i:%s.%f') AS cursorAt,m.content,m.messageType,m.fileName,m.filePath,m.mimeType,COALESCE(u.nickname,u.name,'Deleted user') AS sender FROM chat_messages m LEFT JOIN users u ON u.id=m.senderId WHERE m.roomId=? AND m.deletedAt IS NULL AND m.createdAt<=? ${cursorDate ? 'AND (m.createdAt>? OR (m.createdAt=? AND m.id>?))' : ''} ORDER BY m.createdAt ASC,m.id ASC LIMIT 500`,
          [
            room,
            cutoff,
            ...(cursorDate ? [cursorDate, cursorDate, cursorId] : []),
          ],
        );
        if (!rows.length) break;
        const text = html ? '' : rows
          .map(
            (m) =>
              `[${new Date(m.createdAt).toISOString()}] ${m.messageType === 'system' ? 'System' : m.sender}\n${m.content ?? ''}${m.filePath ? '\nAttachment: ' + (m.fileName ?? m.messageType) : ''}\n`,
          )
          .join('\n');
        if (html) {
          for (const row of rows) {
            for await (const chunk of htmlMessage(row, room, uploads)) {
              if (res.destroyed) return;
              await write(chunk);
            }
          }
        } else await write(text);
        const last = rows[rows.length - 1];
        cursorDate = last.cursorAt;
        cursorId = last.id;
        if (rows.length < 500) break;
      }
      res.end(html ? '</body></html>' : undefined);
    } catch (error) {
      res.destroy(error as Error);
    }
  }
}
@Controller('chatroom-settings')
@UseGuards(AuthGuard('jwt'))
class ChatSettingsController {
  constructor(private readonly service: ChatSettingsService) {}
  @Get(':roomId') get(@Req() req, @Param('roomId') room: string) {
    return this.service.get(req.user.id, room);
  }
  @Patch(':roomId') update(
    @Req() req,
    @Param('roomId') room: string,
    @Body() body,
  ) {
    return this.service.update(req.user.id, room, body);
  }
  @Get(':roomId/export') export(
    @Req() req,
    @Param('roomId') room: string,
    @Res() res: Response,
    @Query('format') format?: string,
  ) {
    return this.service.export(req.user.id, room, res, format);
  }
}
@Controller('uploads/chat-files')
@UseGuards(AuthGuard('jwt'))
export class AttachmentController {
  constructor(private readonly service: ChatSettingsService) {}
  @Get(':room/:name')
  get(@Req() req, @Param('room') room: string, @Param('name') name: string, @Res() res: Response) {
    return this.service.attachment(req.user.id, room, name, res);
  }
}
@Module({
  controllers: [ChatSettingsController, AttachmentController],
  providers: [ChatSettingsService],
})
export class ChatSettingsModule {}
