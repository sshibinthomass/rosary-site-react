/**
 * Zero-dependency ISO/IEC 18004 QR Code SVG generator (Byte mode, ECC Level M, Versions 1-10).
 * Generates compact, crisp, scannable QR codes locally without any third-party network calls.
 */

// GF(256) lookup tables with primitive polynomial 0x11d (x^8 + x^4 + x^3 + x^2 + 1)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
{
  let value = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = value;
    GF_LOG[value] = i;
    value <<= 1;
    if (value & 0x100) value ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
}

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEcc(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const remainder = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ remainder[0];
    for (let j = 0; j < ecCount - 1; j++) {
      remainder[j] = remainder[j + 1] ^ gfMul(gen[j + 1], factor);
    }
    remainder[ecCount - 1] = gfMul(gen[ecCount], factor);
  }
  return remainder;
}

// Version specifications for Error Correction Level M (ISO/IEC 18004 Table 9)
// Each entry: { version, totalData, ecPerBlock, groups: [[count, dataPerBlock], ...], align: [...] }
const VERSION_SPECS_M = [
  { version: 1, totalData: 16, ecPerBlock: 10, groups: [[1, 16]], align: [] },
  { version: 2, totalData: 28, ecPerBlock: 16, groups: [[1, 28]], align: [6, 18] },
  { version: 3, totalData: 44, ecPerBlock: 26, groups: [[1, 44]], align: [6, 22] },
  { version: 4, totalData: 64, ecPerBlock: 18, groups: [[2, 32]], align: [6, 26] },
  { version: 5, totalData: 86, ecPerBlock: 24, groups: [[2, 43]], align: [6, 30] },
  { version: 6, totalData: 108, ecPerBlock: 16, groups: [[4, 27]], align: [6, 34] },
  { version: 7, totalData: 124, ecPerBlock: 18, groups: [[4, 31]], align: [6, 22, 38] },
  { version: 8, totalData: 154, ecPerBlock: 22, groups: [[2, 38], [2, 39]], align: [6, 24, 42] },
  { version: 9, totalData: 182, ecPerBlock: 22, groups: [[3, 36], [2, 37]], align: [6, 26, 46] },
  { version: 10, totalData: 216, ecPerBlock: 26, groups: [[4, 43], [1, 44]], align: [6, 28, 50] },
];

function encodeUtf8(text) {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text);
  }
  const encoded = unescape(encodeURIComponent(text));
  const bytes = new Uint8Array(encoded.length);
  for (let i = 0; i < encoded.length; i++) {
    bytes[i] = encoded.charCodeAt(i);
  }
  return bytes;
}

function selectVersionSpec(byteLength) {
  for (const spec of VERSION_SPECS_M) {
    const countBits = spec.version <= 9 ? 8 : 16;
    const neededBits = 4 + countBits + byteLength * 8;
    if (neededBits <= spec.totalData * 8) {
      return spec;
    }
  }
  throw new RangeError(`QR payload too large (${byteLength} bytes; max 213 bytes).`);
}

function buildDataCodewords(bytes, spec) {
  const bits = [];
  const pushBits = (value, length) => {
    for (let i = length - 1; i >= 0; i--) {
      bits.push((value >>> i) & 1);
    }
  };

  // Byte mode indicator (0100)
  pushBits(0b0100, 4);
  // Character count indicator (8 bits for V1-V9, 16 bits for V10+)
  pushBits(bytes.length, spec.version <= 9 ? 8 : 16);
  // Payload bytes
  for (let i = 0; i < bytes.length; i++) {
    pushBits(bytes[i], 8);
  }

  const capacityBits = spec.totalData * 8;
  // Terminator (up to 4 zero bits)
  const terminatorLen = Math.min(4, capacityBits - bits.length);
  pushBits(0, terminatorLen);

  // Pad to byte boundary
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  // Convert to bytes and add alternating pad codewords 0xEC, 0x11
  const codewords = new Uint8Array(spec.totalData);
  const byteCount = bits.length / 8;
  for (let i = 0; i < byteCount; i++) {
    let b = 0;
    for (let bit = 0; bit < 8; bit++) {
      b = (b << 1) | bits[i * 8 + bit];
    }
    codewords[i] = b;
  }

  const padBytes = [0xec, 0x11];
  for (let i = byteCount; i < spec.totalData; i++) {
    codewords[i] = padBytes[(i - byteCount) % 2];
  }

  return codewords;
}

function interleaveBlocks(dataCodewords, spec) {
  const dataBlocks = [];
  const eccBlocks = [];
  let offset = 0;

  for (const [blockCount, dataPerBlock] of spec.groups) {
    for (let b = 0; b < blockCount; b++) {
      const slice = dataCodewords.subarray(offset, offset + dataPerBlock);
      offset += dataPerBlock;
      dataBlocks.push(slice);
      eccBlocks.push(rsComputeEcc(slice, spec.ecPerBlock));
    }
  }

  const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
  const result = [];

  for (let i = 0; i < maxDataLen; i++) {
    for (const block of dataBlocks) {
      if (i < block.length) result.push(block[i]);
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const block of eccBlocks) {
      result.push(block[i]);
    }
  }

  return result;
}

function computeFormatBits(maskPattern) {
  // ECC Level M format indicator is 0b00
  const data = (0b00 << 3) | (maskPattern & 0b111);
  let rem = data << 10;
  for (let i = 4; i >= 0; i--) {
    if ((rem >>> (i + 10)) & 1) {
      rem ^= 0x537 << i;
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function computeVersionBits(version) {
  let rem = version << 12;
  for (let i = 5; i >= 0; i--) {
    if ((rem >>> (i + 12)) & 1) {
      rem ^= 0x1f25 << i;
    }
  }
  return (version << 12) | rem;
}

function createBaseMatrix(spec) {
  const size = spec.version * 4 + 17;
  const modules = Array.from({ length: size }, () => new Uint8Array(size));
  const isFunction = Array.from({ length: size }, () => new Uint8Array(size));

  const setFn = (r, c, dark) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return;
    modules[r][c] = dark ? 1 : 0;
    isFunction[r][c] = 1;
  };

  // Finder patterns + 1-module separators
  const placeFinder = (top, left) => {
    for (let dy = -1; dy <= 7; dy++) {
      for (let dx = -1; dx <= 7; dx++) {
        const r = top + dy;
        const c = left + dx;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const dist = Math.max(Math.abs(dy - 3), Math.abs(dx - 3));
        const dark = dist !== 2 && dist !== 4;
        setFn(r, c, dark);
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setFn(6, i, i % 2 === 0);
    setFn(i, 6, i % 2 === 0);
  }

  // Alignment patterns
  const centers = spec.align;
  for (let i = 0; i < centers.length; i++) {
    for (let j = 0; j < centers.length; j++) {
      const isCorner =
        (i === 0 && j === 0)
        || (i === 0 && j === centers.length - 1)
        || (i === centers.length - 1 && j === 0);
      if (isCorner) continue;
      const cr = centers[i];
      const cc = centers[j];
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const dist = Math.max(Math.abs(dy), Math.abs(dx));
          setFn(cr + dy, cc + dx, dist !== 1);
        }
      }
    }
  }

  // Reserve format info areas
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      setFn(8, i, false);
      setFn(i, 8, false);
    }
  }
  for (let i = size - 8; i < size; i++) {
    setFn(8, i, false);
    setFn(i, 8, false);
  }
  // Always-dark module
  setFn(4 * spec.version + 9, 8, true);

  // Version info (V7+)
  if (spec.version >= 7) {
    const bits = computeVersionBits(spec.version);
    for (let i = 0; i < 18; i++) {
      const bit = Boolean((bits >>> i) & 1);
      const r = Math.floor(i / 3);
      const c = size - 11 + (i % 3);
      setFn(r, c, bit);
      setFn(c, r, bit);
    }
  }

  return { size, modules, isFunction };
}

function placeDataBits(modules, isFunction, codewords) {
  const size = modules.length;
  let bitIndex = 0;
  const totalBits = codewords.length * 8;
  let upward = true;

  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = right - dx;
        if (isFunction[r][c]) continue;
        let dark = 0;
        if (bitIndex < totalBits) {
          dark = (codewords[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1;
          bitIndex++;
        }
        modules[r][c] = dark;
      }
    }
    upward = !upward;
  }
}

function maskCondition(mask, r, c) {
  switch (mask) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return false;
  }
}

function drawFormatBits(modules, maskPattern) {
  const size = modules.length;
  const bits = computeFormatBits(maskPattern);

  // First copy (around top-left finder): bit 14 at (8,0) down to bit 0 at (0,8)
  for (let i = 0; i <= 5; i++) modules[8][i] = (bits >>> (14 - i)) & 1;
  modules[8][7] = (bits >>> 8) & 1;
  modules[8][8] = (bits >>> 7) & 1;
  modules[7][8] = (bits >>> 6) & 1;
  for (let i = 0; i <= 5; i++) modules[5 - i][8] = (bits >>> (5 - i)) & 1;

  // Second copy: bottom-left (bits 14..8) + always-dark module + top-right (bits 7..0)
  for (let i = 0; i < 7; i++) modules[size - 1 - i][8] = (bits >>> (14 - i)) & 1;
  modules[size - 8][8] = 1;
  for (let i = 0; i < 8; i++) modules[8][size - 8 + i] = (bits >>> (7 - i)) & 1;
}

function computePenalty(modules) {
  const size = modules.length;
  let penalty = 0;

  // Rule 1: 5+ consecutive same-color modules in rows and columns
  for (let r = 0; r < size; r++) {
    let runColor = modules[r][0];
    let runLen = 1;
    for (let c = 1; c < size; c++) {
      if (modules[r][c] === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = modules[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  for (let c = 0; c < size; c++) {
    let runColor = modules[0][c];
    let runLen = 1;
    for (let r = 1; r < size; r++) {
      if (modules[r][c] === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = modules[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  // Rule 2: 2x2 blocks of same color
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const color = modules[r][c];
      if (
        color === modules[r][c + 1]
        && color === modules[r + 1][c]
        && color === modules[r + 1][c + 1]
      ) {
        penalty += 3;
      }
    }
  }

  // Rule 4: Balance of dark modules
  let darkCount = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) darkCount++;
    }
  }
  const percent = (darkCount * 100) / (size * size);
  const deviation = Math.floor(Math.abs(percent - 50) / 5);
  penalty += deviation * 10;

  return penalty;
}

/**
 * Generates a 2D QR code matrix (array of Uint8Array rows with 0/1 values).
 * @param {string} text
 * @returns {Uint8Array[]}
 */
export function generateQrMatrix(text) {
  const bytes = encodeUtf8(String(text ?? ''));
  const spec = selectVersionSpec(bytes.length);
  const dataCodewords = buildDataCodewords(bytes, spec);
  const interleaved = interleaveBlocks(dataCodewords, spec);

  const { size, modules: baseModules, isFunction } = createBaseMatrix(spec);
  placeDataBits(baseModules, isFunction, interleaved);

  let bestMask = 0;
  let bestPenalty = Infinity;
  let bestMatrix = null;

  for (let mask = 0; mask < 8; mask++) {
    const candidate = baseModules.map((row) => Uint8Array.from(row));
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!isFunction[r][c] && maskCondition(mask, r, c)) {
          candidate[r][c] ^= 1;
        }
      }
    }
    drawFormatBits(candidate, mask);
    const penalty = computePenalty(candidate);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestMask = mask;
      bestMatrix = candidate;
    }
  }

  drawFormatBits(bestMatrix, bestMask);
  return bestMatrix;
}

/**
 * Generates a self-contained SVG string for a QR code.
 * @param {string} text - Content to encode
 * @param {{ size?: number, margin?: number, fgColor?: string, bgColor?: string }} [options]
 * @returns {string}
 */
export function generateQrCodeSvg(
  text,
  { size = 150, margin = 4, fgColor = '#000000', bgColor = '#ffffff' } = {},
) {
  const matrix = generateQrMatrix(text);
  const moduleCount = matrix.length;
  const viewSize = moduleCount + margin * 2;

  const pathParts = [];
  for (let r = 0; r < moduleCount; r++) {
    const row = matrix[r];
    for (let c = 0; c < moduleCount; c++) {
      if (row[c]) {
        pathParts.push(`M${c + margin},${r + margin}h1v1h-1z`);
      }
    }
  }

  const safeSize = Number.isFinite(Number(size)) && Number(size) > 0 ? Number(size) : 150;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${safeSize}" height="${safeSize}" `
    + `viewBox="0 0 ${viewSize} ${viewSize}" shape-rendering="crispEdges">`
    + `<rect width="${viewSize}" height="${viewSize}" fill="${bgColor}"/>`
    + `<path d="${pathParts.join('')}" fill="${fgColor}"/>`
    + `</svg>`
  );
}

/**
 * Generates a data:image/svg+xml URI for a QR code so it can be placed directly in <img src="...">.
 * @param {string} text
 * @param {{ size?: number, margin?: number, fgColor?: string, bgColor?: string }} [options]
 * @returns {string}
 */
export function generateQrCodeDataUri(text, options = {}) {
  const svg = generateQrCodeSvg(text, options);
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
