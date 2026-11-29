# AEGIS

Adaptive Emergent Graph & Intelligence System — an experimental framework exploring emergent linguistic identity through semantic networks, pattern recognition and evolving relationships between words.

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

In a shell, quote the literal forms (`'./w$add'`) or use the short forms, because `$add` would be expanded by bash.
The web console accepts both forms as typed.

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
