export const DEVICE_TYPES = ['phone', 'tablet', 'macos', 'windows'] as const;
export type DeviceType = (typeof DEVICE_TYPES)[number];

export function normalizeDeviceType(raw?: string | null): DeviceType {
  const normalized = (raw ?? '').trim().toLowerCase();
  if (
    normalized === 'tablet' ||
    normalized === 'macos' ||
    normalized === 'windows' ||
    normalized === 'phone'
  ) {
    return normalized;
  }
  return 'phone';
}
