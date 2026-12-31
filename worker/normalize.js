// One chord standard: chords on their own line ABOVE the lyrics, English names (B, Bb, F#m).
const SEP = /^(\||-|–|x\d+|\d+x|\(x\d+\)|\/:|:\/(x\d+)?|N\.C\.)$/i;
const CHORD = /^(\(?)([A-Ha-h])(is|es(?!us)|#|b)?((?:maj|min|dim|aug|sus|add|m|M|\+|°)?\d*(?:(?:sus|add|maj|no|b|#|-|\+)\d+)*\+?)(?:\/([A-Ha-h])(is|es|#|b)?)?(\)?[*,.]?)$/;
const acc = a => a === 'is' ? '#' : a === 'es' ? 'b' : a || '';
const NOTE = '[chwyty przeniesione nad tekst, dokładne miejsca do sprawdzenia]';

function chord(t, polish) {
  const m = t.match(CHORD);
  if (!m) return t;
  let [, open, root, a, q, bass, ba, close] = m;
  const minor = root === root.toLowerCase() && !/^(m(?!aj)|dim)/.test(q);
  const name = (n, x) => { n = n.toUpperCase(); if (n === 'H') n = 'B'; else if (n === 'B' && polish && !x) x = 'b'; return n + acc(x); };
  return open + name(root, a) + (minor ? 'm' : '') + q + (bass ? '/' + name(bass, ba) : '') + close;
}
const tokens = l => l.trim().split(/\s+/).filter(Boolean);
const isChordLine = l => { const t = tokens(l); return t.some(x => CHORD.test(x)) && t.every(x => CHORD.test(x) || SEP.test(x)); };

// rename chords, keeping each one in its column where there is room
function rename(line, polish) {
  let out = '';
  for (const m of line.matchAll(/\S+/g)) {
    const pad = Math.max(m.index - out.length, out ? 1 : 0);
    out += ' '.repeat(pad) + chord(m[0], polish);
  }
  return out;
}
// "lyric      Am F" -> chord line above, spread over the words (positions are a guess)
function fromEnd(line) {
  const m = line.match(/^(.*?\S)( {2,}|\t+)(\S.*)$/);
  if (!m || tokens(m[1]).every(x => CHORD.test(x) || SEP.test(x)) || !isChordLine(m[3]) || (m[2].length < 4 && tokens(m[3]).length < 2)) return null;
  const words = [...m[1].matchAll(/\S+/g)].map(w => w.index), ch = tokens(m[3]);
  let top = '';
  ch.forEach((c, i) => { const at = words[Math.floor(i * words.length / ch.length)] ?? 0; top += ' '.repeat(Math.max(at - top.length, top ? 1 : 0)) + c; });
  return [top, m[1]];
}

export function normalize(body) {
  let lines = String(body).replace(/\r/g, '').replace(/\(#\)/g, '#').split('\n');
  const polish = lines.some(l => isChordLine(l) && tokens(l).some(t => /^\(?([Hh]|[A-Ha-h]is)/.test(t)));
  let moved = false;
  // chords written under each lyric line: only when no verse in the song starts with a chord line
  const verses = lines.join('\n').split(/\n\s*\n/).map(v => v.split('\n').filter(l => l.trim()));
  const below = v => v.length >= 4 && v.length % 2 === 0 && v.every((l, i) => isChordLine(l) === (i % 2 === 1));
  if (verses.some(below) && !verses.some(v => v.length && isChordLine(v[0]))) {
    for (let i = 0; i + 1 < lines.length; i++)
      if (lines[i].trim() && !isChordLine(lines[i]) && isChordLine(lines[i + 1])) { [lines[i], lines[i + 1]] = [lines[i + 1], lines[i]]; i++; moved = true; }
  }
  lines = lines.flatMap(l => { const s = fromEnd(l); if (s) moved = true; return s || [l]; });
  lines = lines.map(l => isChordLine(l) ? rename(l, polish) : l.trimEnd());
  if (moved && lines[0] !== NOTE) lines.unshift(NOTE, '');
  return lines.join('\n');
}
