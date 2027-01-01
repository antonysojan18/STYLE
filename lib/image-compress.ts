export interface CompressedImageResult {
  blob: Blob;
  base64: string;
  dataUrl: string;
  width: number;
  height: number;
}

const MAX_WIDTH = 1024;
const WEBP_QUALITY = 0.82;

export async function compressImageToWebP(file: File): Promise<CompressedImageResult> {
  const imageUrl = URL.createObjectURL(file);

  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Could not decode the selected image."));
      img.src = imageUrl;
    });

    const scale = image.width > MAX_WIDTH ? MAX_WIDTH / image.width : 1;
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas 2D context is unavailable.");
    }

    ctx.drawImage(image, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) {
            resolve(result);
          } else {
            reject(new Error("Failed to encode WebP image."));
          }
        },
        "image/webp",
        WEBP_QUALITY,
      );
    });

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === "string") {
          resolve(reader.result);
        } else {
          reject(new Error("Failed to read WebP data URL."));
        }
      };
      reader.onerror = () => reject(new Error("Failed to convert image to base64."));
      reader.readAsDataURL(blob);
    });

    const base64 = dataUrl.includes(",") ? (dataUrl.split(",")[1] ?? "") : dataUrl;

    return {
      blob,
      base64,
      dataUrl,
      width,
      height,
    };
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}
