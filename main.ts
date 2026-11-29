// Fastest Top-10 Word Counter — make.fun bounty entry.
// Reads /input/<id>.in, writes the 10 most frequent words to /output/<id>.out.
// One language (node22), source only. Design: single byte-scan pass, FNV-1a
// open-addressing table, zero per-word string allocation while counting;
// words are materialised as strings only for the final top 10.

import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const inputDir = "/input";
const outputDir = "/output";
const name = readdirSync(inputDir)[0];
const id = name.slice(0, -".in".length);
const data = readFileSync(`${inputDir}/${name}`);
const n = data.length;

// --- open-addressing hash table over word bytes ---
let cap = 1024;
let mask = cap - 1;
let hashes = new Uint32Array(cap);
let offs = new Uint32Array(cap);
let lens = new Uint16Array(cap);
let counts = new Uint32Array(cap);
let used = new Uint8Array(cap);
let size = 0;

// Arena holding each distinct word's lower-case bytes exactly once.
let arena = new Uint8Array(1 << 20);
let arenaLen = 0;

// Current word being scanned (lower-cased on the fly). The brief caps a
// single word at 1000 letters; the buffer still grows if a longer run ever
// shows up, so no byte is ever dropped.
let wb = new Uint8Array(1024);

function arenaEquals(off: number, len: number): boolean {
  for (let j = 0; j < len; j++) {
    if (arena[off + j] !== wb[j]) return false;
  }
  return true;
}

function growTable(): void {
  const ncap = cap * 2;
  const nmask = ncap - 1;
  const nh = new Uint32Array(ncap);
  const no = new Uint32Array(ncap);
  const nl = new Uint16Array(ncap);
  const nc = new Uint32Array(ncap);
  const nu = new Uint8Array(ncap);
  for (let i = 0; i < cap; i++) {
    if (!used[i]) continue;
    let idx = hashes[i] & nmask;
    while (nu[idx]) idx = (idx + 1) & nmask;
    nu[idx] = 1;
    nh[idx] = hashes[i];
    no[idx] = offs[i];
    nl[idx] = lens[i];
    nc[idx] = counts[i];
  }
  cap = ncap;
  mask = nmask;
  hashes = nh;
  offs = no;
  lens = nl;
  counts = nc;
  used = nu;
}

function countWord(wlen: number): void {
  let h = 2166136261;
  for (let j = 0; j < wlen; j++) {
    h ^= wb[j];
    h = Math.imul(h, 16777619);
  }
  h >>>= 0; // keep the hash unsigned: Uint32Array stores it unsigned, and
  // a signed hash would never equal its stored value on lookup.
  if (size + 1 > cap * 0.7) growTable();
  let idx = h & mask;
  while (used[idx]) {
    if (hashes[idx] === h && lens[idx] === wlen && arenaEquals(offs[idx], wlen)) {
      counts[idx]++;
      return;
    }
    idx = (idx + 1) & mask;
  }
  if (arenaLen + wlen > arena.length) {
    const na = new Uint8Array(arena.length * 2);
    na.set(arena);
    arena = na;
  }
  used[idx] = 1;
  hashes[idx] = h;
  offs[idx] = arenaLen;
  lens[idx] = wlen;
  counts[idx] = 1;
  arena.set(wb.subarray(0, wlen), arenaLen);
  arenaLen += wlen;
  size++;
}

// --- single scan: a word is a maximal run of ASCII letters ---
let wlen = 0;
for (let i = 0; i < n; i++) {
  const b = data[i];
  if ((b >= 65 && b <= 90) || (b >= 97 && b <= 122)) {
    if (wlen === wb.length) {
      const nwb = new Uint8Array(wb.length * 2);
      nwb.set(wb);
      wb = nwb;
    }
    wb[wlen++] = b | 32;
  } else if (wlen > 0) {
    countWord(wlen);
    wlen = 0;
  }
}
if (wlen > 0) countWord(wlen);

// --- top 10 without a full sort: keep the 10 best seen so far ---
// "Best" = higher count, then smaller word (byte order). The worst of the
// kept 10 is the smallest count, then the largest word.
function wordCmp(o1: number, l1: number, o2: number, l2: number): number {
  const m = l1 < l2 ? l1 : l2;
  for (let j = 0; j < m; j++) {
    const d = arena[o1 + j] - arena[o2 + j];
    if (d !== 0) return d;
  }
  return l1 - l2;
}

const topC: number[] = [];
const topO: number[] = [];
const topL: number[] = [];
for (let i = 0; i < cap; i++) {
  if (!used[i]) continue;
  const c = counts[i];
  const o = offs[i];
  const l = lens[i];
  if (topC.length < 10) {
    topC.push(c);
    topO.push(o);
    topL.push(l);
    continue;
  }
  let wi = 0;
  for (let j = 1; j < 10; j++) {
    if (topC[j] < topC[wi] || (topC[j] === topC[wi] && wordCmp(topO[j], topL[j], topO[wi], topL[wi]) > 0)) wi = j;
  }
  if (c > topC[wi] || (c === topC[wi] && wordCmp(o, l, topO[wi], topL[wi]) < 0)) {
    topC[wi] = c;
    topO[wi] = o;
    topL[wi] = l;
  }
}

// Order the kept 10 by count desc, then word asc, and write the answer.
const order = topC.map((_, i) => i);
order.sort((a, b) => {
  if (topC[a] !== topC[b]) return topC[b] - topC[a];
  return wordCmp(topO[a], topL[a], topO[b], topL[b]);
});

let out = "";
for (const i of order) {
  out += `${Buffer.from(arena.buffer, arena.byteOffset + topO[i], topL[i]).toString("ascii")} ${topC[i]}\n`;
}
writeFileSync(`${outputDir}/${id}.out`, out);
