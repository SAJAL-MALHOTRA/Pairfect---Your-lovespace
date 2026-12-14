export type LetterBlock = { type: "text"; value: string } | { type: "cat"; giphy_id?: string; media_url?: string };
export function normalizeLetterBlocks(value: unknown): LetterBlock[] {
  if (!Array.isArray(value) || value.length > 100) throw new Error("This letter has an invalid format.");
  let textLength = 0;
  const blocks: LetterBlock[] = [];
  for (const block of value) {
    if (!block || typeof block !== "object") throw new Error("This letter has an invalid block.");
    if (block.type === "text" && typeof block.value === "string") {
      textLength += block.value.length;
      if (textLength > 30000) throw new Error("Letters can contain up to 30,000 characters.");
      if (block.value.trim()) blocks.push({ type: "text", value: block.value });
    } else if (block.type === "cat" && typeof block.giphy_id === "string" && /^[a-z0-9_-]{1,128}$/i.test(block.giphy_id)) {
      blocks.push({ type: "cat", giphy_id: block.giphy_id });
    } else if (block.type === "cat" && typeof block.media_url === "string" && /^https:\/\//.test(block.media_url)) {
      blocks.push({ type: "cat", media_url: block.media_url });
    } else throw new Error("This letter contains an unsupported attachment.");
  }
  return blocks;
}
