/**
 * Shrinks a photo in the browser and turns it into a JPEG, so uploads stay
 * small. Also accepts PNG and WebP files, and iPhone photos where supported.
 */
export async function toJpeg(file: File, { maxSize = 1200, square = false, quality = 0.82 } = {}): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Choose a picture file, such as a JPEG.");
  if (file.size > 25 * 1024 * 1024) throw new Error("That picture is larger than 25 MB. Choose a smaller one.");

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("This picture can't be opened here. Save it as a JPEG and try again.");
  }
  const side = Math.min(bitmap.width, bitmap.height);
  const sw = square ? side : bitmap.width;
  const sh = square ? side : bitmap.height;
  const scale = Math.min(1, maxSize / Math.max(sw, sh));

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(sw * scale);
  canvas.height = Math.round(sh * scale);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#ffffff"; // JPEG has no transparency.
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(
    bitmap, (bitmap.width - sw) / 2, (bitmap.height - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height,
  );
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("The picture couldn't be converted. Try another one."))),
      "image/jpeg", quality,
    ),
  );
}
