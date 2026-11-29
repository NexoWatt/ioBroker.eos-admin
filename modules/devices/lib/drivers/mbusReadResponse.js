// @ts-check
'use strict';

/** @param {Iterable<number>} bytes */
function checksum(bytes) {
  let sum = 0;
  for (const byte of bytes) sum = (sum + byte) & 0xff;
  return sum;
}

/** Check a data response after the serial framer has checked length and delimiters.
 * @param {Buffer} frame
 * @param {number} requestedAddress
 */
function matchesReadResponse(frame, requestedAddress) {
  if (frame.length < 9 || frame[0] !== 0x68 || (frame[4] & 0xcf) !== 0x08) return false;
  const address = frame[5];
  // The point-to-point test address is answered with the meter's own primary address.
  // Secondary selection (253) is not performed by this primary-address driver.
  if (requestedAddress === 254 ? address > 250 : address !== requestedAddress) return false;
  return checksum(frame.subarray(4, -2)) === frame[frame.length - 2];
}

module.exports = { checksum, matchesReadResponse };
