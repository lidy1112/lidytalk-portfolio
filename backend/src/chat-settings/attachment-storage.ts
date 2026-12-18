import { chmodSync, existsSync, mkdirSync, renameSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

export function attachmentRoot(uploads: string) {
  const parent = dirname(resolve(uploads));
  return join(parent === resolve('public') ? dirname(parent) : parent, 'private-chat-files');
}

export function recordingsRoot(uploads: string) {
  return join(attachmentRoot(uploads), '_recordings');
}

// Move the whole tree on the same volume before accepting HTTP traffic.
export function prepareAttachments(uploads: string) {
  const previous = join(uploads, 'chat-files');
  const target = attachmentRoot(uploads);
  if (existsSync(previous)) {
    if (existsSync(target)) throw new Error('Both attachment directories exist; reconcile before starting');
    renameSync(previous, target);
  }
  mkdirSync(target, { recursive: true });
  const recDir = recordingsRoot(uploads);
  mkdirSync(recDir, { recursive: true });
  try {
    // Allow non-root livekit-egress container user to write temporary recordings before NestJS moves them.
    chmodSync(recDir, 0o777);
  } catch {
    // Ignore permission errors on platforms/filesystems without POSIX chmod.
  }
}
