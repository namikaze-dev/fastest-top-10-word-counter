# Fastest Top-10 Word Counter

make.fun bounty entry: the fastest program that finds the 10 most frequent
words in a large text. One language (Node.js 22), `main.ts` at the repo root.

## How it runs

For each test case the program reads the text from `/input/<id>.in` and
writes its answer to `/output/<id>.out`. Standard input is closed and
standard output is not read.

## How it works

- **Single byte-scan pass.** A word is a maximal run of ASCII letters
  (`a-z`, `A-Z`); every other byte separates words. Letters are lower-cased
  on the fly with one `| 32`.
- **FNV-1a open-addressing table.** Words are counted without ever creating
  a string per word: each distinct word's lower-case bytes are stored once
  in an arena, and the table holds only hashes, arena offsets, lengths and
  counts. The table doubles (and rehashes) at 70% load.
- **Top 10 without a full sort.** Only the 10 best entries seen so far are
  kept (higher count, then smaller word in byte order); the final 10 are
  ordered by count desc, then word asc.
- **`package.json` marks the repo as ESM** (`{"type": "module"}`), so Node
  runs `main.ts` directly without a costly reparse.

## Output

Up to 10 lines, each `word count` with one space, sorted by count highest
first; equal counts sorted by word in byte order. Fewer than 10 distinct
words prints them all; no words prints nothing.

## Test

The kit's 6 public examples pass with the house scorer
(`program/scorer/`), and the program was also timed locally on generated
5 MiB natural text and 250k-distinct-word inputs.

## License

MIT — see `LICENSE`.
