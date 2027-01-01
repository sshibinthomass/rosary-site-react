/**
 * Compress image before uploading to Firebase Storage
 * Ensures we stay within free tier limits
 */

/**
 * Resolves an image value to a usable src string.
 * - Full URLs (http/https) are returned as-is.
 * - Paths starting with "public/" have "public" stripped so Vite serves them
 *   from the root (e.g. "public/sale_plants/1.jpg" → "/sale_plants/1.jpg").
 * - Everything else is returned as-is.
 */
// Bump this whenever files under public/sale_plants/ are replaced in place.
// Those URLs are served with a 1-year immutable Cache-Control header, so
// returning visitors will not refetch a replaced photo at the same URL;
// the ?v= query makes the browser treat it as a new image.
export const SALE_PLANT_IMAGE_VERSION = '20270101b';

export function versionSalePlantImageUrl(path) {
  if (typeof path !== 'string' || !path) return path;
  const isLocalSalePlant = path.startsWith('/sale_plants/');
  const isSiteSalePlant = /^https?:\/\/(www\.)?rosaryplanthouse\.com\/sale_plants\//.test(path);
  if (!isLocalSalePlant && !isSiteSalePlant) return path;
  if (/[?&]v=/.test(path)) return path;
  return `${path}${path.includes('?') ? '&' : '?'}v=${SALE_PLANT_IMAGE_VERSION}`;
}

export function resolveImageUrl(value) {
  if (!value) return '';
  if (value.startsWith('http://') || value.startsWith('https://')) {
    return versionSalePlantImageUrl(value);
  }
  if (value.startsWith('public/')) {
    return versionSalePlantImageUrl('/' + value.slice('public/'.length));
  }
  return versionSalePlantImageUrl(value);
}

const MAX_WIDTH = 480;
const MAX_HEIGHT = 480;
const QUALITY = 0.5;
const MAX_SIZE_KB = 20;

/**
 * Compress an image file
 * @param {File} file - Image file to compress
 * @returns {Promise<Blob>} Compressed image blob
 */
export async function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (event) => {
      const img = new Image();

      img.onload = () => {
        const canvas = document.createElement("canvas");
        let { width, height } = img;

        // Calculate new dimensions
        if (width > height) {
          if (width > MAX_WIDTH) {
            height = Math.round((height * MAX_WIDTH) / width);
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width = Math.round((width * MAX_HEIGHT) / height);
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);

        // Try to get the right quality
        let quality = QUALITY;

        const tryCompress = () => {
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                reject(new Error("Failed to compress image"));
                return;
              }

              const sizeKB = blob.size / 1024;

              // If still too large and quality can be reduced
              if (sizeKB > MAX_SIZE_KB && quality > 0.3) {
                quality -= 0.1;
                tryCompress();
              } else {
                resolve(blob);
              }
            },
            "image/jpeg",
            quality,
          );
        };

        tryCompress();
      };

      img.onerror = () => reject(new Error("Failed to load image"));
      img.src = event.target.result;
    };

    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

/**
 * Convert blob to File object
 */
export function blobToFile(blob, fileName) {
  return new File([blob], fileName, { type: blob.type });
}
