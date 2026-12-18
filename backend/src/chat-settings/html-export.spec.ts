import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { htmlMessage } from './html-export';

it('embeds complete media and attachments across stream boundaries and escapes chat text', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lidytalk-export-'));
  try {
    await mkdir(join(dir, 'private-chat-files/room'), { recursive: true });
    const bytes = randomBytes(160001);
    await writeFile(join(dir, 'private-chat-files/room/file'), bytes);
    for (const mimeType of ['image/jpeg', 'video/mp4', 'audio/mpeg', 'application/pdf']) {
      let html = '';
      for await (const chunk of htmlMessage({
        mimeType, createdAt: new Date(), sender: 'A&B', messageType: 'file',
        content: '<script>', filePath: '/uploads/chat-files/room/file',
      }, 'room', join(dir, 'uploads'))) html += chunk;
      expect(html).toContain('&lt;script&gt;');
      expect(html.match(/;base64,([^"]*)"/)?.[1]).toBe(bytes.toString('base64'));
    }
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});
