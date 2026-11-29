"use client";

import { useEffect, useMemo, useState } from "react";
import NetworkView from "./NetworkView";
import type { WordEntry } from "@/lib/types";

type Tab = "dictionary" | "network" | "conversation";

const STORAGE_KEY = "aegis-personal-dictionary-v1";

export default function AegisDashboard() {
  const [words, setWords] = useState<WordEntry[]>([]);
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<Tab>("dictionary");
  const [notice, setNotice] = useState("");
  const [loaded, setLoaded] = useState(false);

  // Load the personal dictionary from browser storage.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setWords(parsed);
      }
    } catch {
      setNotice("Could not load the saved dictionary.");
    } finally {
      setLoaded(true);
    }
  }, []);

  // Save every dictionary change.
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(words));
    } catch {
      setNotice("Could not save dictionary. Browser storage may be full.");
    }
  }, [words, loaded]);

  const filteredWords = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return words.filter(entry =>
      entry.word.toLocaleLowerCase().includes(query)
    );
  }, [words, search]);

  function addWord(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const word = input.trim().replace(/\s+/g, " ");
    if (!word) return;

    const duplicate = words.some(
      entry => entry.word.toLocaleLowerCase() === word.toLocaleLowerCase()
    );

    if (duplicate) {
      setNotice(`"${word}" already exists in your dictionary.`);
      return;
    }

    const entry: WordEntry = {
      id: crypto.randomUUID(),
      word,
      addedAt: new Date().toISOString()
    };

    setWords(current => [...current, entry]);
    setInput("");
    setNotice(`"${word}" has been added.`);
  }

  function deleteWord(id: string) {
    const entry = words.find(word => word.id === id);
    if (!entry) return;

    setWords(current => current.filter(word => word.id !== id));
    setNotice(`"${entry.word}" has been removed.`);
  }

  function exportDictionary() {
    const blob = new Blob(
      [JSON.stringify(words, null, 2)],
      { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "aegis-dictionary.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    setNotice("Dictionary export created.");
  }

  return (
    <main className="shell">
      <header className="topbar">
        <a className="wordmark" href="/">AEGIS<span> / LAB</span></a>
        <span className="status">● EXPERIMENTAL SYSTEM</span>
      </header>

      <section className="hero">
        <p className="eyebrow">
          ADAPTIVE EMERGENT GRAPH & INTELLIGENCE SYSTEM
        </p>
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
            <h2>Personal Dictionary</h2>
          </div>
          <span className="count">
            {words.length.toString().padStart(3, "0")} WORDS
          </span>
        </div>

        <form className="add-form" onSubmit={addWord}>
          <input
            value={input}
            onChange={event => setInput(event.target.value)}
            placeholder="Introduce a word..."
            aria-label="New dictionary word"
            maxLength={80}
            disabled={!loaded}
          />
          <button type="submit" disabled={!loaded}>
            ADD WORD ↗
          </button>
        </form>

        <p className="notice" aria-live="polite">
          {notice || "Every word becomes a new element in the AEGIS system."}
        </p>

        <nav className="tabs" aria-label="AEGIS workspace">
          <button
            className={tab === "dictionary" ? "active" : ""}
            onClick={() => setTab("dictionary")}
          >DICTIONARY</button>

          <button
            className={tab === "network" ? "active" : ""}
            onClick={() => setTab("network")}
          >NETWORK</button>

          <button
            className={tab === "conversation" ? "active" : ""}
            onClick={() => setTab("conversation")}
          >CONVERSATION</button>
        </nav>

        <div className="panel">
          {tab === "dictionary" && (
            <div className="dictionary">
              <div className="dictionary-toolbar">
                <input
                  value={search}
                  onChange={event => setSearch(event.target.value)}
                  placeholder="Search dictionary..."
                  aria-label="Search dictionary"
                />
                <button onClick={exportDictionary} disabled={!words.length}>
                  EXPORT JSON ↓
                </button>
              </div>

              {!loaded ? (
                <div className="empty-state">Loading dictionary...</div>
              ) : filteredWords.length === 0 ? (
                <div className="empty-state">
                  <span>∅</span>
                  <h3>{words.length ? "No matching words" : "No words yet"}</h3>
                  <p>
                    {words.length
                      ? "Try another search term."
                      : "Your personal dictionary begins with your first word."}
                  </p>
                </div>
              ) : (
                filteredWords.map((entry, index) => (
                  <div className="word-row" key={entry.id}>
                    <span className="index">
                      {String(index + 1).padStart(3, "0")}
                    </span>
                    <div className="word-details">
                      <strong>{entry.word}</strong>
                      <span>
                        ADDED {new Date(entry.addedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <button
                      className="delete-word"
                      onClick={() => deleteWord(entry.id)}
                      aria-label={`Delete ${entry.word}`}
                      title="Delete word"
                    >
                      ×
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "network" && (
            <NetworkView words={words} />
          )}

          {tab === "conversation" && (
            <div className="empty-state">
              <span>✳</span>
              <h3>Conversation engine</h3>
              <p>
                The accumulated dictionary will eventually provide
                the foundation for AEGIS linguistic personality.
              </p>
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
