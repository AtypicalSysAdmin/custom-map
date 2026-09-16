import assert from 'node:assert';
import {
  isValidColor,
  sanitizeColor,
  sanitizeText,
  isValidCoordinate,
  validateAndSanitizeMarker,
  validateAndSanitizeRoute,
  validateAndSanitizeRoutes,
} from './security.ts';

console.log('Running GeoDrawer Security Unit Tests...');

// 1. Color validation & sanitization
assert.strictEqual(isValidColor('#6366f1'), true);
assert.strictEqual(isValidColor('#fff'), true);
assert.strictEqual(isValidColor('#12345678'), true);
assert.strictEqual(isValidColor('red"><script>alert(1)</script>'), false);
assert.strictEqual(isValidColor('javascript:alert(1)'), false);
assert.strictEqual(isValidColor('expression(alert(1))'), false);
assert.strictEqual(isValidColor('rgb(0,0,0)'), false); // strictly hex or whitelisted
assert.strictEqual(sanitizeColor('"><script>alert(1)</script>'), '#6366f1');
assert.strictEqual(sanitizeColor('#ef4444'), '#ef4444');

// 2. Text sanitization
assert.strictEqual(sanitizeText('  Safe Route Name  '), 'Safe Route Name');
assert.strictEqual(sanitizeText('Hello\x00World\x1F'), 'HelloWorld');
assert.strictEqual(sanitizeText('A'.repeat(300), 100).length, 100);

// 3. Coordinate validation
assert.strictEqual(isValidCoordinate([40.7128, -74.006]), true);
assert.strictEqual(isValidCoordinate([91, 0]), false); // lat out of range
assert.strictEqual(isValidCoordinate([0, 181]), false); // lng out of range
assert.strictEqual(isValidCoordinate([NaN, 0]), false);
assert.strictEqual(isValidCoordinate(['40', '50']), false);
assert.strictEqual(isValidCoordinate(null), false);

// 4. Marker validation
const validMarker = validateAndSanitizeMarker({
  id: 'm-1',
  name: 'Central Park',
  lat: 40.785091,
  lng: -73.968285,
  color: '#22c55e',
  notes: 'Beautiful stop',
});
assert.notStrictEqual(validMarker, null);
assert.strictEqual(validMarker?.name, 'Central Park');
assert.strictEqual(validMarker?.color, '#22c55e');

// Malicious marker with XSS in color and NaN lat
const badMarker = validateAndSanitizeMarker({
  id: 'm-2',
  name: '<script>alert("xss")</script>',
  lat: 'malicious',
  lng: -73.968,
  color: '"><script>alert(1)</script>',
});
assert.strictEqual(badMarker, null); // lat is invalid, rejected

// 5. Prototype pollution prevention
const pollutedMarker = validateAndSanitizeMarker(JSON.parse('{"__proto__": {"admin": true}, "name": "Test", "lat": 10, "lng": 20}'));
assert.strictEqual(pollutedMarker, null);

// 6. Route validation
const validRoute = validateAndSanitizeRoute({
  id: 'r-1',
  name: 'Park Loop',
  color: '#3b82f6',
  width: 6,
  distance: 4.5,
  path: [
    [40.78, -73.96],
    [40.79, -73.95],
  ],
  markers: [
    {
      id: 'm-1',
      name: 'Start Point',
      lat: 40.78,
      lng: -73.96,
      color: '#3b82f6',
    },
  ],
});
assert.notStrictEqual(validRoute, null);
assert.strictEqual(validRoute?.name, 'Park Loop');
assert.strictEqual(validRoute?.path.length, 2);
assert.strictEqual(validRoute?.markers.length, 1);

// Route with malicious payload
const maliciousRoute = validateAndSanitizeRoute({
  id: 'r-bad',
  name: 'Malicious Route',
  color: 'javascript:alert(1)',
  width: 99999, // out of bounds
  distance: -50,
  path: [[999, 999], [40.7, -73.9]], // first point out of bounds
});
assert.notStrictEqual(maliciousRoute, null);
assert.strictEqual(maliciousRoute?.color, '#6366f1'); // fallback
assert.strictEqual(maliciousRoute?.width, 20); // clamped to 20
assert.strictEqual(maliciousRoute?.distance, 0); // negative distance reset
assert.strictEqual(maliciousRoute?.path.length, 1); // invalid coord stripped

// 7. Route list validation
const routeList = validateAndSanitizeRoutes([validRoute, null, 123, maliciousRoute]);
assert.strictEqual(routeList.length, 2);

console.log('All 7 security test suites passed successfully!');
