import { attachmentRoot } from './attachment-storage';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { basename, join } from 'node:path';

export const htmlHeader = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; media-src data:; style-src 'unsafe-inline'"><title>LidyTalk</title><style>body{font:1rem system-ui;max-width:54rem;margin:auto;padding:1rem}article{border-top:1px solid #aaa;padding:1rem 0;overflow-wrap:anywhere}time{font-size:.8rem}p{white-space:pre-wrap}img,video,audio{max-width:100%;max-height:70vh}</style></head><body><h1>LidyTalk</h1>`;

function escape(value: string) {
  return value.replace(/[&<>"']/g, ch => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[ch]!));
}

export async function* htmlMessage(m: {
  sender: string; createdAt: Date; messageType: string; content?: string;
  filePath?: string; fileName?: string; mimeType?: string;
}, room: string, uploads: string) {
  yield `<article><strong>${escape(m.messageType === 'system' ? 'System' : m.sender)}</strong> <time>${new Date(m.createdAt).toISOString()}</time><p>${escape(m.content ?? '')}</p>`;
  if (m.filePath) {
    const name = basename(m.filePath);
    const label = escape(m.fileName || name);
    const path = join(attachmentRoot(uploads), room, name);
    const valid = name !== '.' && name !== '..' && m.filePath === `/uploads/chat-files/${room}/${name}`;
    const exists = valid && await stat(path).then(s => s.isFile(), e => {
      if (e.code === 'ENOENT') return false;
      throw e;
    });
    if (!exists) {
      yield `<p>${label} (file unavailable)</p>`;
    } else {
      const mime = (m.mimeType || '').toLowerCase();
      const tag = /^(image\/(jpeg|png|gif|webp|avif)|video\/(mp4|webm|quicktime)|audio\/(mpeg|mp4|aac|wav|ogg|webm|x-m4a))$/.test(mime)
        ? mime.split('/')[0] : '';
      yield tag === 'image' ? `<p>${label}</p><img alt="${label}" src="data:${mime};base64,` :
        tag ? `<p>${label}</p><${tag} controls preload="none" src="data:${mime};base64,` :
        `<a download="${label}" href="data:application/octet-stream;base64,`;
      const stream = createReadStream(path, { encoding: 'base64' });
      for await (const chunk of stream) yield chunk as string;
      yield tag === 'image' ? '">' : tag ? `"></${tag}>` : `">${label}</a>`;
    }
  }
  yield '</article>\n';
}
