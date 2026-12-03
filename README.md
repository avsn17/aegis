<div align="center">

# aegis
### Adaptive Emergent Graph & Intelligence System

**An experimental framework exploring emergent linguistic identity through semantic networks, pattern recognition, and evolving relationships between words.**

*From individual words to relationships. From relationships to patterns. From patterns to emergent linguistic structures.*

[Quick Start](#quick-start--deployment) • [Commands](#commands--usage) • [How It Works](#how-it-works) • [Architecture](#system-architecture) • [Roadmap](#development-roadmap)

</div>

---

## Overview

AEGIS is an experimental language and cognition research project investigating how **meaning, patterns, and a recognizable linguistic identity** can emerge from interconnected information.

Rather than treating words as isolated entries in a static dictionary, AEGIS builds an evolving semantic graph from user-provided vocabulary. As words link through definitions, synonyms, antonyms, and shared context, larger clusters and structural patterns appear—forming the foundation for an evolving **linguistic personality** that generates original sentences and conversations.

### The Core Research Question
> **How can relationships between individual pieces of information develop into complex structures that exhibit patterns, meaning, and a recognizable linguistic identity?**

AEGIS is designed as an open, adaptable sandbox rather than a rigid model. It explores:
- **Semantic & Associative Structures:** How multi-layered word connections create emergent context.
- **Subconscious Pattern Recognition:** How hidden relationships can be inferred without brute-force calculation.
- **Emergent Linguistic Identity:** How vocabulary density and relational contrast shape an artificial system's voice.

---

## Experimental Approach: The Sudoku Model

One research model within AEGIS draws inspiration from how humans solve **Sudoku**:

1. **Intuitive Constraint Resolution:** Humans rarely calculate every numerical permutation in Sudoku. Instead, they spot patterns, identify structural relationships, eliminate contradictions, and infer missing values through a blend of conscious logic and subconscious pattern recognition.
2. **Linguistic Application:** AEGIS applies similar constraint principles to language. Instead of numbers on a grid, it analyzes words and semantic edges—identifying structural gaps and proposing dashed **inferred links** between unconnected words that share multiple neighbors.

> **Note:** Sudoku is one experimental model within AEGIS, not the defining principle of the entire project. Other cognitive, statistical, and graph-based approaches can be explored independently or combined.

---

## Quick Start & Deployment

### Local Setup
```bash
npm start                      # Launch web interface at http://localhost:3000
node bin/aegis.js seed         # Load 13 starter words into data/aegis.json
node bin/aegis.js net          # Inspect the semantic network, clusters & inferred links
node bin/aegis.js              # Launch the interactive shell (./w)
npm test                       # Run offline smoke tests
```

### Deploy on Vercel
1. Push this repository to GitHub.
2. In Vercel, select **Add New → Project** and import the repository.
3. Keep the Framework Preset set to **Other** and leave build settings empty (`vercel.json` serves `public/` automatically).
4. Click **Deploy**. *(In the web app, words are stored in the visitor's browser via `localStorage`; use **Export / Import** to back them up or sync with the CLI).*

---

## Commands & Usage

AEGIS can be operated through the **Web Console**, the **Interactive Shell (`./w`)**, or directly in your **Terminal**.

### Command Reference

| Conceptual Command | CLI Short Form | Description |
| :--- | :--- | :--- |
| `./w$add <word> [-d "def"] [-s syn] [-a ant] [-r rel]` | `./w add <word> ...` | Add a word to the dictionary. Fetches definitions online unless `-d` is provided. |
| `./w$dictionary [filter]` | `./w dictionary [filter]` | Display all stored words in the personal dictionary. |
| `./w/net` | `./w net` | Explore the semantic network, clusters, and inferred patterns. |
| `./w/conversation [message]` | `./w conversation [message]` | Generate original sentences or reply to a prompt via network walks. |
| `./w -dictionary [filter]` | `./w mistakes dictionary [filter]` | View the **Mistake Dictionary** (words stored without a definition). |
| `./w -net` | `./w mistakes net` | View the separate network formed by undefined words. |

### Example Workflow
```bash
# 1. Add words with custom relations (or omit -d to fetch definitions automatically)
./w add emergence -s complexity,pattern -r system,cognition
./w add pattern -d "A recurring structure or relationship" -s structure,order
./w add chaos -a order,pattern

# 2. Explore the resulting graph and inferred connections
./w net

# 3. Converse with AEGIS using its accumulated vocabulary
./w conversation "How does pattern relate to emergence?"
```

> **Terminal / Bash Tip:** Both the Web Console and the Interactive Shell (`./w`) accept every conceptual command exactly as typed. In a standard Bash terminal, `./w -dictionary` and `./w -net` work directly, while commands containing `$` should either use the CLI short form (`./w add ...`) or be wrapped in single quotes (`'./w$add ...'`) so Bash does not expand `$add` as a variable.

---

## How It Works

### 1. Semantic Network & Bridging Nodes
Words connect through explicit user tags (synonyms, antonyms, associations) as well as implicit text analysis (shared vocabulary across definitions and words referenced inside other definitions). When multiple entries point to an external word that is not yet in your dictionary, AEGIS renders it as a **hollow bridging node** until you define it.

### 2. The Mistake Dictionary
If a word is added without a definition (none supplied via `-d` and none found online), AEGIS routes it to the **Mistake Dictionary** rather than polluting the main graph:
- Its dedicated network links words via supplied relations and spelling similarity, offering *"did you mean"* suggestions against the main dictionary.
- Defining the word later (`./w add <word> -d "..."`) automatically promotes it into the main semantic network.
- Toggle between **Main** and **Mistakes** views anytime in the web UI.

### 3. Pattern Exploration & Clustering
- **Weighted Label Propagation:** Automatically groups tightly connected words into semantic clusters.
- **Sudoku-Style Constraint Pass:** Scans for structural triangles and proposes dashed *inferred* links between unconnected words that share at least two neighbors.

### 4. Personality & Conversation Engine
- **Evolving Linguistic Profile:** Dynamically calculated from vocabulary size, average word length, recurring definition themes, synonym-to-antonym contrast, and overall network density. This profile governs which relations AEGIS favors and how frequently it asks questions.
- **Network-Walk Generation:** When conversing, AEGIS matches words from your input to entry nodes in the graph and performs a weighted walk—translating semantic edges into original sentences.

---

## System Architecture

```text
AEGIS
├── Dictionary
│   ├── Personal Dictionary       # Defined vocabulary entries
│   └── Mistake Dictionary        # Undefined entries & spelling-similarity graph
├── Semantic Engine
│   ├── Definitions               # Free Dictionary API + Cambridge Dictionary links
│   ├── Explicit Relations        # Synonyms, antonyms & custom associations
│   └── Implicit Links            # Shared definition tokens & hollow bridging nodes
├── Network Engine
│   ├── Graph Core                # Nodes & weighted relationship edges
│   ├── Clustering                # Weighted label propagation
│   └── Pattern Inference         # Sudoku-inspired neighbor constraint pass
├── Personality Engine            # Live linguistic metrics & behavioral weights
├── Conversation Engine           # Weighted graph walks & prompt response
└── Web Interface                 # Vercel-hosted interactive graph & CLI console
```

### Stack & References
- **Runtime & Hosting:** Node.js CLI/Shell + Static Web UI hosted on **Vercel** (source on **GitHub**).
- **Linguistic Data:** Definitions retrieved via the **Free Dictionary API**, with every entry linking directly to the **Cambridge Dictionary** for deeper reference.

---

## Development Roadmap

- [x] Establish initial AEGIS project structure and interactive shell (`./w`)
- [x] Implement Personal Dictionary and Mistake Dictionary routing
- [x] Integrate Free Dictionary API & Cambridge Dictionary reference links
- [x] Build Semantic Relationship Engine (explicit tags, shared tokens & bridging nodes)
- [x] Implement weighted label propagation and Sudoku-style link inference
- [x] Develop Linguistic Personality & Network-Walk Conversation Engines
- [x] Connect all primary and mistake-dictionary commands across CLI and Web
- [x] Create interactive network visualization and Vercel deployment configuration
- [ ] Explore alternative pattern-recognition models (e.g., vector embeddings, centrality metrics)
- [ ] Add timeline playback to observe network emergence step by step

---

<div align="center">
  <sub><strong>AEGIS</strong> — An exploration of language, cognition, and emergence.</sub>
</div>

<!-- AEGIS-USAGE:START -->
## Using AEGIS

Enter commands in the web app’s Console tab.

| Command | Purpose |
|---|---|
| `./w$add <word>` | Add a word and look up its definition. |
| `./w$add <word> -d "meaning"` | Supply your own definition. |
| `./w$dictionary [filter]` | List or filter stored words. |
| `./w/net` | Explore the semantic network. |
| `./w$definition <word1> <word2>` | Explain a connection and its evidence. |
| `./w -dictionary` | List words without definitions. |
| `./w -net` | Explore their separate network. |
| `./w/conversation [message]` | Generate a message or chat. |
| `profile` | View the vocabulary’s linguistic profile. |
| `remove <word>` | Delete a word. |
| `export` | Print dictionary JSON. |
| `help` or `?` | Show the command guide. |

### Adding words

- `-s word,word`: synonyms.
- `-a word,word`: antonyms.
- `-r word,word`: related words.
- `--offline`: skip the online definition lookup.

Use comma-separated lists without spaces. Quote multi-word entries and definitions.
Definition and relationship options apply to the first word when adding several.

```text
./w$add bright -d "Giving off much light" -a dark --offline
./w$add dark -d "Having little or no light" -a bright --offline
./w$definition bright dark
```

### Exploring connections

Switch between 2D and 3D using the view button above the network.
Click a word to inspect it or a connection line to explain the link.
In 3D, drag the background to orbit and scroll to zoom.

| Evidence | Interpretation |
|---|---|
| Stored relationship | Recorded in the dictionary; not independently verified. |
| Automatic match | A text or spelling pattern, not proof of shared meaning. |
| Inferred connection | Suggested by shared neighbors; unconfirmed. |

Typed connection commands use the main dictionary.
Clicking an edge explains the currently displayed network, including Mistakes mode.

### Data and backups

Words are stored locally in each browser, not synchronized between devices.
Use **Export** to download a backup and **Import** to load it elsewhere.
Export before using **Reset**.
<!-- AEGIS-USAGE:END -->
