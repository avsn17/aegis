# AEGIS
### Adaptive Emergent Graph & Intelligence System

An experimental language and cognition project exploring how relationships between words form patterns, semantic structures, and an evolving linguistic identity.

**[Launch AEGIS](https://aegis-inky-kappa.vercel.app/)**

[Quick Start](#quick-start) · [Commands](#commands) · [Explore](#explore-the-network) · [Sudoku Story](#the-sudoku-story) · [Architecture](#architecture) · [Data](#data--deployment) · [Roadmap](#roadmap)

## Overview

From words to relationships. From relationships to patterns.

AEGIS builds a semantic graph from definitions, synonyms, antonyms, and associations. It groups connected words, suggests possible links, and generates responses through weighted graph walks.

The research question: **How can interconnected information develop recognizable structures and a linguistic identity?**

AEGIS is an experimental sandbox. Its profile and generated language are not evidence of consciousness or human-like understanding.

## Quick Start

Requires Node.js 18 or later.

```bash
git clone https://github.com/avsn17/aegis.git
cd aegis
npm start
```

Open `http://localhost:3000`, or [try the hosted app](https://aegis-inky-kappa.vercel.app/).

| Local command | Purpose |
|---|---|
| `node bin/aegis.js` | Open the interactive CLI. |
| `node bin/aegis.js seed` | Load CLI starter words. |
| `node bin/aegis.js net` | Inspect the CLI network. |
| `npm test` | Run offline smoke tests. |

## Commands

Enter these in the web app’s Console or interactive CLI:

| Command | Purpose |
|---|---|
| `./w$add <word>` | Add a word and look up its definition. |
| `./w$add <word> -d "meaning"` | Supply your own definition. |
| `./w$dictionary [filter]` | List or filter stored words. |
| `./w/net` | Explore network statistics and patterns. |
| `./w$definition <word1> <word2>` | Explain a direct connection and its evidence. |
| `./w$transcript <YouTube URL>` | Build a separate 3D word network from existing YouTube captions (web Console only). |
| `./w -dictionary` | List words without definitions. |
| `./w -net` | Explore their separate network. |
| `./w/conversation [message]` | Generate a message or respond to a prompt. |
| `profile` | View the linguistic profile. |
| `remove <word>` | Remove a word. |
| `export` | Print dictionary JSON. |
| `help` or `?` | Show the command guide. |

### Add Options

| Option | Purpose |
|---|---|
| `-d "text"` | Supply a definition. |
| `-s word,word` | Add synonyms. |
| `-a word,word` | Add antonyms. |
| `-r word,word` | Add associations. |
| `--offline` | Skip online lookup. |

Use commas without spaces in lists. Quote multi-word entries and definitions. Definition and relationship options apply to the first word when adding several.

### Try a Connection

Enter these in the AEGIS Console:

```text
./w$add bright -d "Giving off much light" -a dark --offline
./w$add dark -d "Having little or no light" -a bright --offline
./w$definition bright dark
```

In a Bash terminal, use `node bin/aegis.js add <word>` instead of an unquoted command containing `$`, which Bash interprets as variable expansion.

[Back to top](#aegis)


### YouTube Caption Networks

In the web Console, enter `./w$transcript` followed by a YouTube video URL.
AEGIS uses existing captions only. If none are available, it reports an error instead of downloading video or audio or running speech-to-text.
Click an edge to see how often its words appeared within four word positions. This measures proximity, not shared meaning.

### Meet Myth

Click **Myth · Help** in the bottom-right corner of the web app. Pick a topic or ask how to add words, explore the graph, import a transcript, or back up your dictionary.

After two console errors within 45 seconds, Myth may show **Need a hand?** without moving focus or opening the help window. Myth detects error events without reading or saving what you type.

## Explore the Network

| Interaction | Result |
|---|---|
| Switch 2D / 3D | Change the network view. |
| Select Main / Mistakes | Switch between defined and undefined vocabulary. |
| Click a word | Inspect its entry. |
| Click a connection | Read why the words are linked. |
| Toggle inferred links | Show or hide candidate relationships. |
| Drag the 3D background | Orbit the network. |
| Scroll in 3D | Zoom in or out. |

### Read the Evidence

| Evidence | What it means |
|---|---|
| Stored | The dictionary records a relationship; it is not independently verified. |
| Automatic | A text or spelling pattern was found; this does not prove shared meaning. |
| Inferred | Shared neighbors suggest a possible link; the relationship is unconfirmed. |

Connection explanations show the relationship, supporting evidence, limitations, and stored definitions.

Typed connection commands use the main dictionary. Clicking an edge explains the currently displayed network, including Mistakes mode.

## The Sudoku Story

Sudoku offers an analogy for one AEGIS experiment: a missing relationship may become easier to recognize by examining the structure around it.

A solver does not always try every combination. Rows, columns, and boxes help narrow the possibilities until a pattern becomes clear.

AEGIS asks a related question: **Can the relationships around words reveal connections that were never entered directly?**

Instead of numbers in a grid, AEGIS works with words in a graph. When two otherwise unconnected words share at least two neighbors, it can suggest an inferred link.

| Sudoku | AEGIS |
|---|---|
| Numbers occupy cells. | Words occupy nodes. |
| Grid constraints narrow possibilities. | Shared neighbors suggest candidate links. |
| A deduction must satisfy strict rules. | A candidate still needs semantic review. |

The distinction matters: Sudoku rules can establish a deduction. Shared neighbors do not prove a meaningful word relationship. AEGIS marks these links as unconfirmed and exposes their evidence.

Sudoku is an inspiration—not a claim to reproduce human intuition or the defining model of the entire project. Other graph-based, statistical, and cognitive approaches can be explored alongside it.

[Back to top](#aegis)

## How It Works

1. **Build vocabulary:** store words, definitions, and relationships.
2. **Connect entries:** use stored references, definition mentions, and shared vocabulary.
3. **Include bridges:** show undefined words referenced by multiple entries.
4. **Group patterns:** cluster connected words with weighted label propagation.
5. **Suggest links:** propose candidates using shared neighbors.
6. **Generate language:** use a vocabulary-derived profile and weighted graph walks.

Words without definitions go into the Mistake Dictionary. Adding a definition moves them into the main dictionary.

## Architecture

| Component | Responsibility |
|---|---|
| `public/engine.js` | Dictionaries, graph construction, inference, profile, and commands. |
| `public/app.js` | Web controls, visualization, and browser persistence. |
| `public/vendor/` | Locally served visualization library. |
| `bin/` | Command-line interface. |
| `scripts/` | Development utilities and local server. |
| `test/` | Offline smoke tests. |
| `data/` | CLI dictionary data. |

Definitions use the [Free Dictionary API](https://dictionaryapi.dev/), with [Cambridge Dictionary](https://dictionary.cambridge.org/) reference links.

## Data & Deployment

Words in the web app stay in that browser’s localStorage. CLI data is stored separately; devices do not synchronize automatically.

| Control | Purpose |
|---|---|
| Export | Download a dictionary backup. |
| Import | Load an exported dictionary. |
| Reset | Clear the browser dictionary—export first. |

To deploy on Vercel, import the repository, select the **Other** framework preset, and use the repository’s `vercel.json` configuration to serve `public/`.

## Roadmap

- Explore embeddings, centrality metrics, and alternative inference models.
- Add timeline playback to show how the network develops.

## License

MIT.

[Launch AEGIS](https://aegis-inky-kappa.vercel.app/) · [Back to top](#aegis)
