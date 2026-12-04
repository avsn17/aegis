# AEGIS

### Adaptive Emergent Graph & Intelligence System

[Live application](https://aegis-inky-kappa.vercel.app/) · [Quick start](#quick-start) · [Commands](#commands) · [Architecture](#architecture) · [Vercel deployment](#vercel-deployment)

AEGIS is an experimental language and cognition research project exploring how meaning, relationships, patterns, and linguistic identity can emerge from interconnected information.

AEGIS builds a semantic graph from definitions, synonyms, antonyms, and associations. It groups connected words, suggests possible links, and generates responses through weighted graph walks.

> AEGIS is an experimental sandbox. Its profile and generated language are not evidence of consciousness or human-like understanding.

## Quick Start

Requires Node.js 18 or later.

```bash
git clone https://github.com/avsn17/aegis.git
cd aegis
npm start
```

Open <http://localhost:3000>, or use the [hosted application](https://aegis-inky-kappa.vercel.app/).

| Command | Purpose |
|---|---|
| `npm start` | Serve the application locally. |
| `node bin/aegis.js` | Open the interactive CLI. |
| `node bin/aegis.js seed` | Load CLI starter words. |
| `node bin/aegis.js net` | Inspect the CLI network. |
| `npm test` | Run offline smoke tests. |

## Commands

Enter these in the web application's Console or interactive CLI:

| Command | Purpose |
|---|---|
| `./w$add <word>` | Add a word and look up its definition. |
| `./w$add <word> -d "meaning"` | Supply a definition. |
| `./w$dictionary [filter]` | List or filter stored words. |
| `./w/net` | Explore network statistics and patterns. |
| `./w$definition <word1> <word2>` | Explain a direct connection and its evidence. |
| `./w$transcript <YouTube URL>` | Build a separate 3D network from existing YouTube captions. |
| `./w -dictionary` | List words without definitions. |
| `./w -net` | Explore the separate missing-definition network. |
| `./w/conversation [message]` | Generate or respond with graph-derived language. |
| `profile` | View the linguistic profile. |
| `remove <word>` | Remove a word. |
| `export` | Print dictionary JSON. |
| `help` or `?` | Show the command guide. |

In Bash, use `node bin/aegis.js add <word>` instead of an unquoted command containing `$`, because Bash interprets `$` as variable expansion.

### Add Options

| Option | Purpose |
|---|---|
| `-d "text"` | Supply a definition. |
| `-s word,word` | Add synonyms. |
| `-a word,word` | Add antonyms. |
| `-r word,word` | Add associations. |
| `--offline` | Skip online lookup. |

Use commas without spaces in lists. Quote multi-word entries and definitions. Definition and relationship options apply to the first word when adding several.

Example:

```text
./w$add bright -d "Giving off much light" -a dark --offline
./w$add dark -d "Having little or no light" -a bright --offline
./w$definition bright dark
```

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

| Evidence | Meaning |
|---|---|
| Stored | The dictionary records a relationship; it is not independently verified. |
| Automatic | A text or spelling pattern was found; this does not prove shared meaning. |
| Inferred | Shared neighbors suggest a possible link; the relationship is unconfirmed. |

Typed connection commands use the main dictionary. Clicking an edge explains the network currently on screen, including Mistakes mode.

## YouTube Caption Networks

In the web Console, enter `./w$transcript` followed by a YouTube video URL.

AEGIS uses existing captions only. If captions are unavailable, it reports an error instead of downloading video or audio or running speech-to-text. Click an edge to see how often its words appeared within four word positions. This measures proximity, not shared meaning.

## Meet Myth

Click **Myth · Help** in the bottom-right corner of the web application. Myth can explain how to add words, explore the graph, import a transcript, or back up a dictionary.

After two console errors within 45 seconds, Myth may show **Need a hand?** without moving focus or opening the help window. Myth detects error events without reading or saving what you type.

## How It Works

1. **Build vocabulary:** store words, definitions, and relationships.
2. **Connect entries:** use stored references, definition mentions, and shared vocabulary.
3. **Include bridges:** show undefined words referenced by multiple entries.
4. **Group patterns:** cluster connected words with weighted label propagation.
5. **Suggest links:** propose candidates using shared neighbors.
6. **Generate language:** use a vocabulary-derived profile and weighted graph walks.

Words without definitions appear in the Mistake Dictionary. Adding a definition moves a word into the main dictionary.

## Architecture

| Component | Responsibility |
|---|---|
| `public/engine.js` | Dictionaries, graph construction, inference, profile, and commands. |
| `public/app.js` | Web controls, visualization, and browser persistence. |
| `public/vendor/` | Locally served visualization libraries. |
| `bin/` | Command-line interface. |
| `scripts/` | Local development server and utilities. |
| `test/` | Offline smoke tests. |
| `data/` | CLI dictionary data. |

Definitions use the [Free Dictionary API](https://dictionaryapi.dev/), with [Cambridge Dictionary](https://dictionary.cambridge.org/) reference links.

## Data

Words in the web application remain in the current browser's `localStorage`. CLI data is stored separately; devices do not synchronize automatically.

| Control | Purpose |
|---|---|
| Export | Download a dictionary backup. |
| Import | Load an exported dictionary. |
| Reset | Clear the browser dictionary after exporting a backup. |

## Vercel Deployment

The repository is configured as a static Vercel deployment through `vercel.json`:

- Framework preset: no framework
- Install command: none
- Build command: none
- Output directory: `public`
- Clean URLs: enabled

Import `avsn17/aegis` into Vercel and use the existing configuration. Vercel will serve the contents of `public/` directly.

For another Vercel deployment:

1. Import the GitHub repository.
2. Keep the framework preset as **Other**.
3. Leave the install and build commands empty.
4. Set the output directory to `public`.
5. Deploy.

The production site is available at <https://aegis-inky-kappa.vercel.app/>.

## Roadmap

- Explore embeddings, centrality metrics, and alternative inference models.
- Add timeline playback to show how the network develops.

## License

MIT.

[Launch AEGIS](https://aegis-inky-kappa.vercel.app/) · [Back to top](#aegis)
