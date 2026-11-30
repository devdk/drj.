import { BPE_MERGES, BPE_BASE_CHARS } from '@/content/lab-data'

/* ==========================================================================
   BPE — the site's own byte-pair encoder, shared

   The encoder behind the Lab's tokeniser instrument (components/lab/
   Tokenizer.tsx, which explains it in full), kept in a plain module so a
   server component can run it too: the Lab's heading is tokenised at build
   time with exactly the vocabulary the instrument below it uses.
   ========================================================================== */

/**
 * Key separator for pair lookups. Must match scripts/build-lab-data.ts.
 *
 * NOT a space: tokens contain spaces (" the" is one symbol), so a space would
 * make the pair ("a", " b") and the pair ("a ", "b") collide on the same key
 * and mis-rank one of them. A NUL cannot occur in the corpus, and is written
 * as an escape so it is visible in the source.
 */
const PAIR_SEP = '\u0000'

/** Rank lookup, built once. Rank = position in the merge table = priority. */
const RANKS = ((): Map<string, number> => {
  const ranks = new Map<string, number>()
  BPE_MERGES.forEach(([a, b], index) => ranks.set(`${a}${PAIR_SEP}${b}`, index))
  return ranks
})()

const KNOWN_CHARS = new Set(BPE_BASE_CHARS)

/** Same split as training: leading whitespace binds to the following word, so
    " the" and "the" are different tokens — as they are in every real model. */
export function preTokenise(text: string): string[] {
  return text.match(/\s*\S+|\s+/g) ?? []
}

export type Token = {
  text: string
  /** True when every character in it was seen during training. */
  known: boolean
  /** Number of merges that built it. 0 = a bare character. */
  merges: number
}

export function encode(text: string): Token[] {
  const out: Token[] = []

  for (const word of preTokenise(text)) {
    const symbols = Array.from(word)

    while (symbols.length > 1) {
      let bestRank = Infinity
      let bestIndex = -1
      for (let i = 0; i < symbols.length - 1; i += 1) {
        const a = symbols[i]
        const b = symbols[i + 1]
        // noUncheckedIndexedAccess: both are `string | undefined` here, and
        // the guard is real rather than ceremonial — a merge that produced an
        // empty symbol would otherwise silently key the map wrongly.
        if (a === undefined || b === undefined) continue
        const rank = RANKS.get(`${a}${PAIR_SEP}${b}`)
        if (rank !== undefined && rank < bestRank) {
          bestRank = rank
          bestIndex = i
        }
      }
      if (bestIndex < 0) break

      const a = symbols[bestIndex]
      const b = symbols[bestIndex + 1]
      if (a === undefined || b === undefined) break
      symbols.splice(bestIndex, 2, a + b)
    }

    for (const symbol of symbols) {
      const characters = Array.from(symbol)
      out.push({
        text: symbol,
        known: characters.every((character) => KNOWN_CHARS.has(character)),
        merges: characters.length - 1,
      })
    }
  }

  return out
}

