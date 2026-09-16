import type { CustomMarker, CustomRoute } from '../components/Sidebar';

// Strict hex color regex: #RGB, #RGBA, #RRGGBB, #RRGGBBAA
const HEX_COLOR_REGEX = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

// Whitelist of valid named CSS colors used in presets
const ALLOWED_COLORS = new Set([
  '#6366f1',
  '#ef4444',
  '#22c55e',
  '#3b82f6',
  '#f59e0b',
  '#ec4899',
  '#a855f7',
  '#06b6d4',
]);

const DEFAULT_COLOR = '#6366f1';

/**
 * Validates whether a given string is a safe hex color code.
 */
export const isValidColor = (color: unknown): color is string => {
  if (typeof color !== 'string') return false;
  const trimmed = color.trim();
  return ALLOWED_COLORS.has(trimmed) || HEX_COLOR_REGEX.test(trimmed);
};

/**
 * Sanitizes a color input. If invalid, returns the fallback or default color.
 */
export const sanitizeColor = (color: unknown, fallback: string = DEFAULT_COLOR): string => {
  if (isValidColor(color)) {
    return color.trim();
  }
  return fallback;
};

/**
 * Sanitizes string content, trimming whitespace, enforcing maximum length,
 * and stripping null bytes / dangerous control characters.
 */
export const sanitizeText = (text: unknown, maxLength = 200): string => {
  if (typeof text !== 'string') return '';
  return Array.from(text)
    .filter((char) => {
      const code = char.charCodeAt(0);
      return code >= 32 || code === 9 || code === 10 || code === 13;
    })
    .join('')
    .trim()
    .slice(0, maxLength);
};

/**
 * Validates a latitude/longitude point:
 * - Latitude must be between -90 and 90
 * - Longitude must be between -180 and 180
 */
export const isValidCoordinate = (point: unknown): point is [number, number] => {
  if (!Array.isArray(point) || point.length !== 2) return false;
  const [lat, lng] = point;
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
};

const hasPollutedProperties = (obj: object): boolean => {
  return (
    Object.prototype.hasOwnProperty.call(obj, '__proto__') ||
    Object.prototype.hasOwnProperty.call(obj, 'constructor') ||
    Object.prototype.hasOwnProperty.call(obj, 'prototype')
  );
};

/**
 * Validates and sanitizes a single marker object.
 */
export const validateAndSanitizeMarker = (raw: unknown): CustomMarker | null => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;

  // Prevent prototype pollution
  if (hasPollutedProperties(raw)) {
    return null;
  }
  const record = raw as Record<string, unknown>;

  const lat = typeof record.lat === 'number' && Number.isFinite(record.lat) ? record.lat : NaN;
  const lng = typeof record.lng === 'number' && Number.isFinite(record.lng) ? record.lng : NaN;

  if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return null;
  }

  const name = sanitizeText(record.name, 100);
  if (!name) return null;

  const notes = record.notes ? sanitizeText(record.notes, 500) : undefined;
  const color = sanitizeColor(record.color);
  const id = sanitizeText(record.id, 64) || (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2, 9));

  return {
    id,
    lat,
    lng,
    name,
    notes: notes || undefined,
    color,
  };
};

/**
 * Validates and sanitizes a single route object.
 */
export const validateAndSanitizeRoute = (raw: unknown): CustomRoute | null => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;

  if (hasPollutedProperties(raw)) {
    return null;
  }
  const record = raw as Record<string, unknown>;

  const name = sanitizeText(record.name, 100);
  if (!name) return null;

  const notes = record.notes ? sanitizeText(record.notes, 500) : undefined;
  const color = sanitizeColor(record.color);

  // Validate path coordinates (cap path length at 10,000 points to prevent DoS)
  const path: [number, number][] = [];
  if (Array.isArray(record.path)) {
    const maxPoints = Math.min(record.path.length, 10000);
    for (let i = 0; i < maxPoints; i++) {
      const pt = record.path[i];
      if (isValidCoordinate(pt)) {
        path.push([pt[0], pt[1]]);
      }
    }
  }

  // Validate markers (cap markers at 500 per route)
  const markers: CustomMarker[] = [];
  if (Array.isArray(record.markers)) {
    const maxMarkers = Math.min(record.markers.length, 500);
    for (let i = 0; i < maxMarkers; i++) {
      const m = validateAndSanitizeMarker(record.markers[i]);
      if (m) {
        markers.push(m);
      }
    }
  }

  const width =
    typeof record.width === 'number' && Number.isFinite(record.width)
      ? Math.max(1, Math.min(20, Math.round(record.width)))
      : 5;

  const distance =
    typeof record.distance === 'number' && Number.isFinite(record.distance) && record.distance >= 0
      ? record.distance
      : 0;

  const id = sanitizeText(record.id, 64) || (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2, 9));
  const createdAt = typeof record.createdAt === 'string' && record.createdAt.length < 50
    ? sanitizeText(record.createdAt, 50)
    : new Date().toISOString();

  return {
    id,
    name,
    notes: notes || undefined,
    path,
    markers,
    color,
    width,
    distance,
    createdAt,
  };
};

/**
 * Validates and sanitizes an array of routes.
 */
export const validateAndSanitizeRoutes = (raw: unknown): CustomRoute[] => {
  if (!Array.isArray(raw)) return [];
  const sanitized: CustomRoute[] = [];
  // Cap imported routes at 200 items to avoid client memory exhaustion
  const maxRoutes = Math.min(raw.length, 200);
  for (let i = 0; i < maxRoutes; i++) {
    const validRoute = validateAndSanitizeRoute(raw[i]);
    if (validRoute) {
      sanitized.push(validRoute);
    }
  }
  return sanitized;
};
