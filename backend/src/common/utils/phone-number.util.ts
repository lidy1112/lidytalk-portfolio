/**
 * Normalizes a phone number by removing all non-digit characters.
 * Handles potential null or undefined input.
 * @param phoneNumber The phone number string to normalize.
 * @returns The normalized phone number (digits only) or null if input is invalid.
 */
export function normalizePhoneNumber(phoneNumber: string | null | undefined): string | null {
  if (!phoneNumber) {
    return null;
  }
  // Remove all non-digit characters
  const digitsOnly = phoneNumber.replace(/\D/g, '');
  
  // Optional: Add more specific validation/formatting if needed (e.g., length check)
  if (digitsOnly.length === 0) {
      return null; // Return null if no digits were found
  }

  // If the number starts with '010' and is 11 digits long (standard Korean mobile),
  // normalize it to the format used in the DB ('82010...')
  if (digitsOnly.startsWith('010') && digitsOnly.length === 11) {
    return '820' + digitsOnly.substring(1); // Prepend 820, remove leading 0
  }

  // If the number already starts with '82010' (e.g., from input like +82 010...),
  // ensure it's the correct length.
  if (digitsOnly.startsWith('82010') && digitsOnly.length === 13) {
    return digitsOnly; // Already in the desired format
  }

  // Handle standard E.164 Korean mobile ('+82 10-xxxx-xxxx' -> '8210xxxxxxxx', 12 digits)
  // by normalizing to the DB format ('82010xxxxxxxx').
  if (digitsOnly.startsWith('8210') && digitsOnly.length === 12) {
    return '820' + digitsOnly.substring(2);
  }

  // Add other country code handling or return as is for other formats
  // For now, we return digitsOnly for non-standard cases or other countries
  return digitsOnly;
}

/**
 * Returns unique lookup candidates so DB queries match both '82010...' and
 * legacy '8210...' / '010...' stored formats.
 */
export function getPhoneLookupCandidates(
  phoneNumber: string | null | undefined,
): string[] {
  const normalized = normalizePhoneNumber(phoneNumber);
  if (!normalized) {
    return [];
  }
  const candidates = new Set<string>([normalized]);
  if (normalized.startsWith('82010') && normalized.length === 13) {
    candidates.add('82' + normalized.substring(3)); // 8210xxxxxxxx
    candidates.add(normalized.substring(2)); // 010xxxxxxxx
  }
  return Array.from(candidates);
}
