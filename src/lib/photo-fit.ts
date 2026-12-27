// Gets a person's own photo ready to post: a JPEG in a shape Instagram accepts.

const TALLEST = 4 / 5; // width ÷ height
const WIDEST = 1.91;
const MAX_WIDTH = 1440; // Instagram's widest; anything larger is thrown away

/** The largest centred part of the photo Instagram accepts, and the size to draw it at. */
export function fitPhoto(width: number, height: number) {
  const ratio = width / height;
  const w = ratio > WIDEST ? Math.floor(height * WIDEST) : width;
  const h = ratio < TALLEST ? Math.floor(width / TALLEST) : height;
  const scale = Math.min(1, MAX_WIDTH / w);
  return {
    x: Math.floor((width - w) / 2),
    y: Math.floor((height - h) / 2),
    width: w,
    height: h,
    outWidth: Math.round(w * scale),
    outHeight: Math.round(h * scale),
    cropped: w !== width || h !== height,
  };
}

export async function photoToJpeg(file: File): Promise<{ blob: Blob; cropped: boolean }> {
  const picture = await createImageBitmap(file); // throws when the browser can't read it
  const f = fitPhoto(picture.width, picture.height);
  const canvas = document.createElement("canvas");
  canvas.width = f.outWidth;
  canvas.height = f.outHeight;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff"; // JPEG has no transparency
  ctx.fillRect(0, 0, f.outWidth, f.outHeight);
  ctx.drawImage(picture, f.x, f.y, f.width, f.height, 0, 0, f.outWidth, f.outHeight);
  picture.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.9));
  if (!blob) throw new Error("The photo couldn't be converted");
  return { blob, cropped: f.cropped };
}
