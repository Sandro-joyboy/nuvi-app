// Capa da campanha: corta ao centro e reduz no browser, para caber no armazenamento local.

const W = 1000;
const H = 400;
const MAX_MB = 10;
const TYPES = ["image/png", "image/jpeg", "image/webp"];

export const COVER_ACCEPT = TYPES.join(",");
export const COVER_HINT = `PNG, JPG ou WebP, até ${MAX_MB} MB`;

/** Devolve a imagem pronta (data URL) ou lança um erro com a mensagem a mostrar. */
export async function prepareCover(file: File): Promise<string> {
  if (!TYPES.includes(file.type)) throw new Error("Usa uma imagem PNG, JPG ou WebP.");
  if (file.size > MAX_MB * 1024 * 1024) throw new Error(`A imagem tem mais de ${MAX_MB} MB.`);

  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error("Não foi possível abrir esta imagem.");
  try {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Não foi possível preparar a imagem.");
    const scale = Math.max(W / bitmap.width, H / bitmap.height);
    const w = bitmap.width * scale;
    const h = bitmap.height * scale;
    ctx.fillStyle = "#ffffff"; // o JPEG não tem transparência
    ctx.fillRect(0, 0, W, H);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, (W - w) / 2, (H - h) / 2, w, h);
    return canvas.toDataURL("image/jpeg", 0.8);
  } finally {
    bitmap.close();
  }
}
