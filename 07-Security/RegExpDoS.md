# Regular Expression Denial of Service (ReDoS)

Examples: [RegExpDoS.js](RegExpDoS.js)

## What it is

Some patterns need extremely long for certain texts. A text of 30 characters can keep the engine busy for seconds, and
each further character doubles the time. Node.js runs your JavaScript in one thread, so one such request stops the server
for everybody. The reason is almost always an innocent pattern of your own, not a pattern of the attacker.

## When to use it

Check a pattern when all three are true:

- The text comes from outside: a form field, a header, a file name, a line in an uploaded file.
- The pattern has a repetition inside a repetition, alternatives that overlap, or two neighbours that match the same
  characters.
- Something must follow that can fail, for example `$`.

## How it works

The engine of V8 tries one way to match. If it fails, it goes back and tries the next (*backtracking*). ECMAScript
describes matching like this too, but lets an engine use a faster method with the same result.

| Pattern | Ways to match the same text | Growth |
|---|---|---|
| `^a+$` | one | with the length |
| `\s+$` | one per start position | with the square of the length |
| `^(a+)+$` | every way to split the text into groups | doubles with each character |

A match ends the search, so valid texts are fast. Only a text that *almost* matches shows the problem.

| Defence | What it does not stop |
|---|---|
| pattern with only one way to match | the next change of the pattern: add a test for the growth |
| length limit before the pattern | an exponential pattern: 30 characters are enough |
| string methods instead of a pattern | nothing left to stop here |
| `RegExp.escape()` for input in a pattern | slow patterns: it stops foreign syntax, not backtracking |
| worker with a time limit | the used processor time until the limit, and many requests at once |

## Trade-offs

- **Rewrite or limit the length:** rewriting removes the cause. A limit is quick and enough for quadratic patterns. Do
  both for text from outside.
- **Pattern or code:** `split()`, `trimEnd()`, `URL.canParse()` or a small loop are often longer, but everybody sees
  what they cost.
- **Another engine:** RE2 *(third-party)* has no backtracking and grows with the length. It has no backreferences and no
  lookaround, and it is a native package that you must build and update.
- **Worker for each check:** starting a thread costs far more than a normal match (10 to 25 ms in an own test).
  Use it only for patterns that you cannot check, such as a search with patterns from users, and then with a fixed
  number of workers.
- **Tools that check patterns:** they find many cases, but not all, and they report some harmless ones.

## Common mistakes

- **Tested with valid input only.** Test with a long text that fails at the last character.
- **`setTimeout` or `Promise.race` as a time limit.** The timer cannot run while the engine is working. The
  `timeout` option of `node:vm` does stop the pattern (own test in both versions), but the server stands still until then.
- **An optional separator:** `(\w+\s?)*`. Without a space it is `(\w+)*`. Require the separator: `\w+(?:\s\w+)*`.
- **`replace(/\s+$/, "")` for long texts.** Use `trimEnd()`.
- **`RegExp.escape()` as protection against slow patterns.** It is for input that becomes *part* of a pattern.
- **Users may enter patterns.** Escaping would destroy them. Run them in a worker with a time limit, or offer a simple
  search with placeholders.
- **Limit checked after the pattern,** or only in the page. The server must check first.
- **Forgotten patterns in packages.** Parsers for headers, dates or Markdown contain patterns too. Update them, and
  limit the size of the input before the call.
- **Time measured as a fixed number** in a test. Computers differ. Compare two lengths instead.

## Performance

Measured on one computer, shortest of 5 runs. Two series; the table shows their range:

| Pattern and text on Windows 11 | Node.js 24.24 | Node.js 26.15 |
|---|---:|---:|
| `^(a+)+$`, 18 characters | 1.5 to 2.2 ms | 1.6 ms |
| `^(a+)+$`, 22 characters | 24 to 25 ms | 26 to 27 ms |
| `^(a+)+$`, 26 characters | 389 to 391 ms | 419 to 443 ms |
| `^a+$`, 50,001 characters | under 0.1 ms | under 0.1 ms |
| `\s+$`, 8,000 spaces and one letter | 29 to 38 ms | 28 ms |
| `\s+$`, 32,000 spaces and one letter | 469 to 473 ms | 452 to 467 ms |

## Version

> ⚠️ **VERSION-DEPENDENT: `RegExp.escape()`.** ES2025, Baseline newly available since 2025-05-01, in Node.js 24 and 26.

- V8 has a second engine without backtracking, but its article describes it as experimental and behind a flag. Do not
  build on it.
- `worker.terminate()` returns a promise since Node.js 12.5.

## Sources

- ECMAScript: [Pattern Semantics](https://tc39.es/ecma262/#sec-pattern-semantics),
  [RepeatMatcher](https://tc39.es/ecma262/#sec-runtime-semantics-repeatmatcher-abstract-operation),
  [`RegExp.escape()`](https://tc39.es/ecma262/#sec-regexp.escape)
- Node.js: [Don't Block the Event Loop](https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop),
  [`worker.terminate()`](https://nodejs.org/api/worker_threads.html#workerterminate)
- V8: [An additional non-backtracking RegExp engine](https://v8.dev/blog/non-backtracking-regexp)
- MDN: [`RegExp.escape()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/escape)
- OWASP (read 2026-12-23): [Regular expression Denial of Service](https://owasp.org/www-community/attacks/Regular_expression_Denial_of_Service_-_ReDoS)

## Related files

- [RegExp.js](../02-Data-and-Collections/RegExp.js): common patterns
- [RegExpAdvanced.md](../02-Data-and-Collections/RegExpAdvanced.md): groups, flags, `RegExp.escape()` in detail
- [EventLoop.md](../04-Async-and-Concurrency/EventLoop.md): why long work blocks everything
- [ConcurrencyLimits.js](../04-Async-and-Concurrency/ConcurrencyLimits.js): a fixed number of workers
