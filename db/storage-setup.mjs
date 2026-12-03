// Cria (ou acerta) o bucket privado dos vídeos das entregas. Uso: npm run storage:setup
// Lê SUPABASE_URL e SUPABASE_SECRET_KEY do .env.local. Não mostra a chave.
const url = process.env.SUPABASE_URL?.replace(/\/+$/, "");
const key = process.env.SUPABASE_SECRET_KEY;
const bucket = process.env.VIDEO_BUCKET || "entregas";
const maxMb = Math.max(1, Math.min(5000, Number(process.env.VIDEO_MAX_MB) || 50));
if (!url || !key) {
  console.error("Falta SUPABASE_URL ou SUPABASE_SECRET_KEY no .env.local.");
  process.exit(1);
}

const settings = {
  public: false,
  file_size_limit: maxMb * 1024 * 1024,
  allowed_mime_types: ["video/mp4", "video/quicktime", "video/webm"],
};
const call = (method, path, body) =>
  fetch(`${url}/storage/v1${path}`, {
    method,
    headers: { Authorization: `Bearer ${key}`, apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

let res = await call("POST", "/bucket", { id: bucket, name: bucket, ...settings });
let verb = "criado";
if (!res.ok) {
  // Já existe: só acerta as regras (privado, tamanho e tipos).
  res = await call("PUT", `/bucket/${bucket}`, settings);
  verb = "atualizado";
}
if (!res.ok) {
  console.error(`O Storage recusou (${res.status}):`, (await res.text()).slice(0, 200));
  process.exit(1);
}
console.log(`Bucket "${bucket}" ${verb}: privado, até ${maxMb} MB, só MP4, MOV e WebM.`);
