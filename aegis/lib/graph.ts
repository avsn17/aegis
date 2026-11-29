import type { GraphEdge, WordEntry } from "./types";

export function buildStarterEdges(words: WordEntry[]): GraphEdge[] {
  return words.slice(1).map((word, index) => ({
    source: words[index].id,
    target: word.id,
    relation: "co-added"
  }));
}
