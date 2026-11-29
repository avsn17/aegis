"use client";

import { useState } from "react";
import NetworkView from "./NetworkView";
import type { WordEntry } from "@/lib/types";

type Tab = "dictionary" | "network" | "conversation";

export default function AegisDashboard() {
  const [words, setWords] = useState<WordEntry[]>([]);
  const [input, setInput] = useState("");
  const [tab, setTab] = useState<Tab>("dictionary");
  const [notice, setNotice] = useState("");

  function addWord(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const word = input.trim();
    if (!word) return;

    if (words.some(entry => entry.word.toLowerCase() === word.toLowerCase())) {
      setNotice(`"${word}" is already in the dictionary.`);
      return;
    }

    setWords(current => [...current, {
      id: crypto.randomUUID(),
      word,
      addedAt: new Date().toISOString()
    }]);

    setInput("");
    setNotice(`Added "${word}".`);
  }

  return (
    <main className="shell">
      <header className="topbar">
        <a className="wordmark" href="/">AEGIS<span> / LAB</span></a>
        <span className="status">● EXPERIMENTAL SYSTEM</span>
      </header>

      <section className="hero">
        <p className="eyebrow">ADAPTIVE EMERGENT GRAPH & INTELLIGENCE SYSTEM</p>
        <h1>Meaning emerges<br /><em>between words.</em></h1>
        <p className="intro">
          An evolving semantic space for exploring connections,
          patterns and linguistic identity.
        </p>
      </section>

      <section className="workspace">
        <div className="section-heading">
          <div>
            <p className="eyebrow">WORKSPACE / 001</p>
            <h2>Word environment</h2>
          </div>
          <span className="count">{words.length} WORDS</span>
        </div>

        <form className="add-form" onSubmit={addWord}>
          <input
            value={input}
            onChange={event => setInput(event.target.value)}
            placeholder="Introduce a word..."
            aria-label="Add a word"
            maxLength={80}
          />
          <button type="submit">ADD WORD ↗</button>
        </form>

        <p className="notice" aria-live="polite">
          {notice || "Start with a word, then observe how the space grows."}
        </p>

        <nav className="tabs">
          <button className={tab === "dictionary" ? "active" : ""} onClick={() => setTab("dictionary")}>DICTIONARY</button>
          <button className={tab === "network" ? "active" : ""} onClick={() => setTab("network")}>NETWORK</button>
          <button className={tab === "conversation" ? "active" : ""} onClick={() => setTab("conversation")}>CONVERSATION</button>
        </nav>

        <div className="panel">
          {tab === "dictionary" && (
            <div className="dictionary">
              {words.length === 0 ? (
                <div className="empty-state">
                  <span>∅</span>
                  <h3>No words yet</h3>
                  <p>Your dictionary begins with the first word you add.</p>
                </div>
              ) : words.map((entry, index) => (
                <div className="word-row" key={entry.id}>
                  <span className="index">{String(index + 1).padStart(3, "0")}</span>
                  <strong>{entry.word}</strong>
                  <span className="word-meta">USER-ADDED</span>
                </div>
              ))}
            </div>
          )}

          {tab === "network" && <NetworkView words={words} />}

          {tab === "conversation" && (
            <div className="empty-state">
              <span>✳</span>
              <h3>Conversation engine</h3>
              <p>Language generation will be developed using the evolving semantic network.</p>
            </div>
          )}
        </div>
      </section>

      <footer>
        <span>AEGIS — AN OPEN EXPERIMENT</span>
        <span>FROM WORDS TO RELATIONSHIPS TO PATTERNS</span>
      </footer>
    </main>
  );
}
