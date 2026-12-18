import { isDisallowedIp, parseLinkPreviewHtml } from './link-preview';
import { SafetyService } from './safety.module';

describe('link preview and global search', () => {
  it('blocks private, loopback, and link-local IP addresses', () => {
    expect(isDisallowedIp('127.0.0.1')).toBe(true);
    expect(isDisallowedIp('10.0.0.5')).toBe(true);
    expect(isDisallowedIp('127.0.0.1')).toBe(true);
    expect(isDisallowedIp('172.16.0.1')).toBe(true);
    expect(isDisallowedIp('169.254.169.254')).toBe(true);
    expect(isDisallowedIp('::1')).toBe(true);
    expect(isDisallowedIp('fe80::1')).toBe(true);
    expect(isDisallowedIp('8.8.8.8')).toBe(false);
    expect(isDisallowedIp('1.1.1.1')).toBe(false);
  });

  it('parses Open Graph metadata and resolves relative image URLs', () => {
    const html = `
      <html><head>
        <title>Fallback Title</title>
        <meta property="og:title" content="LidyTalk &amp; Friends" />
        <meta property="og:description" content="Chat globally" />
        <meta property="og:image" content="/assets/banner.png" />
        <meta property="og:site_name" content="LidyTalk" />
      </head></html>
    `;
    const parsed = parseLinkPreviewHtml(html, 'https://example.com/post/1');
    expect(parsed).toEqual({
      url: 'https://example.com/post/1',
      title: 'LidyTalk & Friends',
      description: 'Chat globally',
      image: 'https://example.com/assets/banner.png',
      siteName: 'LidyTalk',
    });
  });

  it('searches across all rooms the user belongs to', async () => {
    const query = jest.fn()
      .mockResolvedValueOnce([{ roomId: 'room-1' }, { roomId: 'room-2' }])
      .mockResolvedValueOnce([{ roomId: 'room-1' }])
      .mockResolvedValueOnce([
        {
          id: 'msg-1',
          roomId: 'room-1',
          senderId: 'u2',
          content: 'Meet at Seoul station',
          messageType: 'text',
          fileName: null,
          createdAt: '2026-12-06T00:00:00Z',
          nickname: 'Alex',
          name: 'Alex',
          profileImageUrl: null,
        },
      ]);
    const service = new SafetyService({ query } as any);
    const res = await service.searchAll('u1', 'Seoul');
    expect(res.rooms).toEqual(['room-1']);
    expect(res.messages).toHaveLength(1);
    expect(res.messages[0].sender).toEqual({
      id: 'u2',
      nickname: 'Alex',
      name: 'Alex',
      profileImageUrl: null,
    });
  });
});
