"use client";

import type { WordEntry } from "@/lib/types";
import { buildStarterEdges } from "@/lib/graph";

export default function NetworkView({ words }: { words: WordEntry[] }) {
  const edges = buildStarterEdges(words);
  const width = 720;
  const height = 300;
  const points = words.map((word, index) => {
    const angle = 2 * Math.PI * index / Math.max(words.length, 1) - Math.PI / 2;
    const radius = Math.min(115, 28 + words.length * 8);
    return {
      ...word,
      x: width / 2 + radius * Math.cos(angle),
      y: height / 2 + radius * Math.sin(angle)
    };
  });

  if (!words.length) {
    return <div className="empty-network">Add a word to begin building the network.</div>;
  }

  return (
    <div className="network-wrap">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Word network">
        {edges.map(edge => {
          const a = points.find(p => p.id === edge.source);
          const b = points.find(p => p.id === edge.target);
          if (!a || !b) return null;
          return <line key={`${edge.source}-${edge.target}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="edge" />;
        })}
        {points.map(point => (
          <g key={point.id}>
            <circle cx={point.x} cy={point.y} r="7" className="node" />
            <text x={point.x} y={point.y - 15} textAnchor="middle" className="node-label">{point.word}</text>
          </g>
        ))}
      </svg>
      <p className="hint">Prototype: connections currently show addition order, not verified semantic relationships.</p>
    </div>
  );
}
