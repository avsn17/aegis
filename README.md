# aegis
AEGIS is an experimental language and cognition research project exploring how meaning, relationships, patterns and linguistic identity can emerge from interconnected information.

# AEGIS
### Adaptive Emergent Graph & Intelligence System

**An experimental framework exploring emergent linguistic identity through semantic networks, pattern recognition, and evolving relationships between words.**

---

## Overview

AEGIS is an experimental language and cognition research project exploring how meaning, relationships, patterns and linguistic identity can emerge from interconnected information.

At its core, AEGIS builds an evolving semantic network from words introduced by the user. Each word becomes a new element within a growing structure of definitions, associations, contexts and semantic relationships.

Rather than treating words as isolated entries in a dictionary, AEGIS investigates how their connections can create larger structures and reveal patterns that are not immediately visible.

As the network expands, it develops an increasingly complex linguistic structure. This structure serves as the foundation for an evolving linguistic personality, which AEGIS uses to generate original sentences and conversations.

## Concept

The central idea behind AEGIS is that meaning can be explored through relationships.

A single word has a definition, but its connections to other words can reveal additional layers of meaning. These relationships can form clusters, patterns, associations and structures that evolve as new information is introduced.

AEGIS makes these relationships observable through an interactive semantic network.

The project explores several interconnected research directions:

- Semantic relationships and associative structures.
- Pattern recognition and emergent organization.
- Language development through interconnected information.
- The relationship between human cognition and artificial language systems.
- The emergence of a recognizable linguistic identity.

## Experimental Approach: Sudoku & Subconscious Pattern Recognition

One possible research approach within AEGIS draws inspiration from the way humans solve Sudoku.

When playing Sudoku, people do not always consciously calculate every possibility. They often recognize patterns, intuitively identify relationships, eliminate contradictions and develop an understanding of the puzzle through a combination of conscious reasoning and less deliberate cognitive processes.

AEGIS investigates whether comparable principles can be deconstructed and explored within language.

Instead of numbers and Sudoku fields, the system works with words and semantic relationships.

The objective is to examine how individual elements interact, how patterns emerge from their relationships and how a larger structure can develop from seemingly independent pieces of information.

**Sudoku is one experimental model within AEGIS, not the defining principle of the entire project.**

Other approaches to cognition, association, semantic analysis and pattern recognition can be explored independently or combined.

## Core Features

### 1. Personal Dictionary

A continuously expanding collection of user-provided words.

Each entry can become part of the larger semantic structure.

### 2. Semantic Network

A dynamic network connecting words through:

- Definitions
- Synonyms and antonyms
- Associations
- Contextual relationships
- Semantic similarities
- Discovered patterns

The network should be interactively accessible and visualized through the AEGIS web interface.

### 3. Pattern Exploration

AEGIS investigates how relationships between words form larger structures.

The goal is to identify recurring patterns, clusters, connections and possible emergent properties.

### 4. Linguistic Personality

As the semantic network develops, AEGIS builds an evolving linguistic profile based on its accumulated vocabulary and relationships.

This profile influences its language generation and conversational behavior.

### 5. Conversation Engine

AEGIS uses its evolving linguistic structure to generate original sentences, express ideas and engage in conversations.

The objective is to make generated language reflect the characteristics of the accumulated semantic network.

### 6. Interactive Visualization

The semantic network should be accessible through a web interface hosted on Vercel.

Users should be able to observe how individual words connect, how the network expands and how its structure changes over time.

---

## Core Commands

AEGIS is designed around four primary operations:

| Command | Function |
|---|---|
| `./w$add` | Add a word to the personal dictionary. |
| `./w$dictionary` | Display all stored words. |
| `./w/net` | Display and explore the semantic network. |
| `./w/conversation` | Generate original sentences and conversations. |

These commands define the conceptual interface of the system and can be implemented through a CLI, web interface or API.

## Architecture

The project is intended to use GitHub for source control and Vercel for hosting the interactive application.

Planned architecture:

```text
AEGIS
│
├── Dictionary
│   └── User-provided words
│
├── Semantic Engine
│   ├── Definitions
│   ├── Associations
│   └── Relationships
│
├── Network Engine
│   ├── Nodes
│   ├── Connections
│   └── Pattern Analysis
│
├── Personality Engine
│   └── Evolving linguistic profile
│
├── Conversation Engine
│   └── Original language generation
│
└── Web Interface
    ├── Dictionary
    ├── Semantic Network
    ├── Network Visualization
    └── Conversation
```

## Dictionary Reference

The Cambridge Dictionary is intended as an initial linguistic reference for definitions and word meanings.

Additional linguistic resources and semantic data sources may be integrated as the project develops.

External dictionary integrations will depend on available APIs, licensing and permitted access.

## Technology

Planned technologies and infrastructure:

- **GitHub** — Source code, version control and collaboration.
- **Vercel** — Hosting and deployment of the interactive web application.
- **Semantic Analysis** — Understanding word meanings and relationships.
- **Knowledge Graphs** — Representing words and their connections.
- **Interactive Visualization** — Exploring the evolving network.
- **Language Generation** — Producing sentences and conversations.

## Development Roadmap

- [ ] Establish the initial AEGIS project structure.
- [ ] Implement the personal dictionary.
- [ ] Implement word addition and retrieval.
- [ ] Integrate a dictionary reference source.
- [ ] Develop the semantic relationship engine.
- [ ] Build the network structure.
- [ ] Create interactive network visualization.
- [ ] Develop the linguistic personality engine.
- [ ] Implement the conversation engine.
- [ ] Connect all four core commands.
- [ ] Deploy the application through Vercel.
- [ ] Explore and compare different approaches to pattern recognition and emergent linguistic structures.

## Research Question

**How can relationships between individual pieces of information develop into complex structures that exhibit patterns, meaning and a recognizable linguistic identity?**

AEGIS is an open experimental framework for exploring this question.

It does not assume that one particular theory of cognition, one algorithm or one approach to language is sufficient. Its architecture and research direction should remain adaptable as new ideas and methods emerge.

---

## Vision

AEGIS aims to explore the transition from isolated information to interconnected meaning.

It is not simply a dictionary, a chatbot or a static knowledge graph. It is an evolving system in which accumulated words and their relationships form the basis for further exploration, analysis and language generation.

**From individual words to relationships.  
From relationships to patterns.  
From patterns to emergent linguistic structures.**

---

*AEGIS — An exploration of language, cognition and emergence.*

<!-- aegis-quickstart -->
## Quick start

```bash
npm start                      # web app at http://localhost:3000
node bin/aegis.js seed         # load 13 starter words into data/aegis.json
node bin/aegis.js net          # semantic network, clusters and inferred patterns
node bin/aegis.js              # interactive shell
npm test                       # offline smoke test
```

| Command | CLI short form | Function |
|---|---|---|
| `./w$add <word> [-d "definition"] [-s syn,syn] [-a ant,ant] [-r related,related]` | `add` | Add a word (definitions are looked up online unless `-d` is given). |
| `./w$dictionary [filter]` | `dictionary` | Display all stored words. |
| `./w/net` | `net` | Display and explore the semantic network. |
| `./w/conversation [message]` | `conversation` | Generate sentences or answer a message. |
| `./w -dictionary` | `mistakes dictionary` | Show the **mistake dictionary**: words that have no definition. |
| `./w -net` | `mistakes net` | Show the mistake dictionary's own network. |

A word added without a definition (none given and none found online) goes to the mistake dictionary instead of the main one. Its network links words by the synonyms, antonyms and relations you gave them, plus similar spelling, and suggests close dictionary words ("did you mean"). Give a word a meaning with `./w$add word -d "…"` and it moves to the main dictionary. In the web app, use the **Main / Mistakes** switch above the graph.

In a terminal, `./w -dictionary` and `./w -net` work as typed (the repo contains a `w` launcher). For the others, use the short forms (`./w add meaning`, `./w net`) or quote the literal form, because bash expands `$add`.
The web console and the interactive shell (`./w`) accept every form as typed.

### How it works

- **Network**: words connect through synonyms, antonyms, associations, shared definition vocabulary and words mentioned in each other's definitions. Words that several entries point to, but that are not yet in the dictionary, appear as hollow bridging nodes.
- **Pattern exploration**: clusters come from weighted label propagation. A Sudoku-style constraint pass proposes dashed *inferred* links between unconnected words that share at least two neighbours.
- **Linguistic personality**: derived from vocabulary size, word length, recurring definition themes, contrast between synonyms and antonyms, and network density. It sets how often AEGIS asks questions and which relations it prefers.
- **Conversation**: a walk through the network turns relations into original sentences; replies start from the words found in your message.
- **Dictionary reference**: definitions come from the Free Dictionary API; every entry links to the Cambridge Dictionary, which has no open API.

### Deploy on Vercel

1. Push this repo to GitHub.
2. In Vercel choose **Add New → Project**, import the repo, keep the framework preset **Other**, leave the build settings empty (`vercel.json` already serves `public/`).
3. Deploy. Words live in each visitor's browser (localStorage); use Export / Import to move them or to share them with the CLI.
<!-- /aegis-quickstart -->

### Words without a definition

`./w-dictionary [filter]` lists every word that has no definition, and `./w-net` shows the network built from those words. In the web console the same commands work as typed.
