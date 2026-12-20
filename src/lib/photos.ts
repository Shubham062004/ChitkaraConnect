import { photo } from "./schema";
export type Area = { x: number; y: number; width: number; height: number };
export async function compress(file: File, area?: Area) {
  photo.parse(file);
  const bitmap = await createImageBitmap(file);
  const { x, y, width, height } = area ?? {
    x: 0,
    y: 0,
    width: bitmap.width,
    height: bitmap.height,
  };
  const scale = Math.min(1, (area ? 900 : 1440) / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  canvas
    .getContext("2d")!
    .drawImage(bitmap, x, y, width, height, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject()), "image/jpeg", 0.85),
  );
  return photo.parse(new File([blob], "photo.jpg", { type: "image/jpeg" }));
}
