import assert from 'node:assert/strict';
import fs from 'node:fs';
import { compactNarrative } from '../lib/response-length.js';

const prompt = fs.readFileSync('lib/system-prompt.js', 'utf8');
const api = fs.readFileSync('api/chat.js', 'utf8');

assert.match(prompt, /Default to 45–90 words/);
assert.match(prompt, /Hard limit: 120 words/);
assert.match(api, /const MAX_OUTPUT_TOKENS = 256;/);
assert.match(api, /compactNarrative\(result\.text\)/);
assert.match(api, /const MAX_BRIEF_OUTPUT_TOKENS = 2600;/);
assert.match(api, /const PROVIDER_TIMEOUT_MS = 20000;/);

const longResponse = Array.from({ length: 40 }, (_, index) => 'Finding ' + (index + 1) + ' is supported by the published source.').join(' ');
const compactResponse = compactNarrative(longResponse);
assert.ok(compactResponse.trim().split(/\s+/).length <= 120, 'narrative response must stay within 120 words');
assert.ok(compactResponse.endsWith('.'), 'length guard must stop at a complete sentence when possible');
assert.ok(compactResponse.includes('Finding 1') && !compactResponse.includes('Finding 40'));
assert.equal(compactNarrative('A concise answer.'), 'A concise answer.');
assert.equal(compactNarrative(''), '');

console.log('Civic Brain concise-response and progressive-disclosure checks passed.');
