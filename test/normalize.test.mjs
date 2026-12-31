import test from 'node:test';
import assert from 'node:assert';
import {normalize} from '../worker/normalize.js';

test('polish names become english, columns kept', () => {
  assert.equal(normalize('h     Fis7   B  Gis\nla'), 'Bm    F#7    Bb G#\nla');
});
test('english B stays B, lowercase is minor, Esus untouched', () => {
  assert.equal(normalize('B d Esus em/G\nla'), 'B Dm Esus Em/G\nla');
});
test('chords at line end move above', () => {
  const out = normalize('Zagubiony na pustyni      c Dis').split('\n');
  assert.deepEqual(out.slice(2), ['Cm        D#', 'Zagubiony na pustyni']);
});
test('chords under lines move above', () => {
  assert.deepEqual(normalize('one two\nG D\nsix ten\nC e').split('\n').slice(2), ['G D', 'one two', 'C Em', 'six ten']);
});
test('lyrics and chords-above songs are untouched, and it is idempotent', () => {
  const s = 'Am       F\nA cop knelt, and kissed\nC\nI am a man';
  assert.equal(normalize(s), s);
  assert.equal(normalize(normalize('a b c      h G')), normalize('a b c      h G'));
});
test('indented single-letter chord lines stay chord lines', () => {
  assert.equal(normalize('     a\n  Przed trawą\n   d     C    F\nla  Dis'.replace('la  Dis', 'la')), '     Am\n  Przed trawą\n   Dm    C    F\nla');
});
