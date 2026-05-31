import { openai } from "./openai";

export async function generateEmbedding(text: string) {
  const model = process.env.EMBEDDING_MODEL ?? "text-embedding-3-small";
  const payload = { model, input: text, encoding_format: "float" as const };

  console.log("[embedding] REQUEST →", JSON.stringify(payload, null, 2));

  const res = await openai.embeddings.create(payload);

  console.log("[embedding] RESPONSE ←", JSON.stringify({
    model: res.model,
    usage: res.usage,
    embedding_dims: res.data[0]?.embedding?.length,
    embedding_preview: res.data[0]?.embedding?.slice(0, 2),
  }, null, 2));

  return res.data[0].embedding;
}