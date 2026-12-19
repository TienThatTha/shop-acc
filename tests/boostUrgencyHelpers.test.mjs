import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  BOOST_URGENCY_QUESTION,
  BOOST_URGENCY_OPTIONS,
  BOOST_URGENCY_ERROR_MESSAGE,
  isValidBoostUrgency,
  getBoostUrgencyOption,
  parseBoostRequestInfo,
  resolveBoostUrgency,
  buildBoostUrgencyPayload,
  validateBoostUrgency,
} from '../src/utils/boostUrgencyHelpers.js';

describe('1. Constants & options', () => {
  it('defines exact required question and two boosting urgency choices', () => {
    assert.equal(BOOST_URGENCY_QUESTION, 'Bạn có cần gấp không?');
    assert.equal(BOOST_URGENCY_OPTIONS.length, 2);
    assert.deepEqual(
      BOOST_URGENCY_OPTIONS.map((o) => [o.id, o.fullLabel]),
      [
        ['urgent', 'Gấp (chạy ngầm + lives)'],
        ['chill', 'Chill đi (chỉ Lives)'],
      ]
    );
  });
});

describe('2. isValidBoostUrgency & getBoostUrgencyOption', () => {
  it('accepts only urgent and chill', () => {
    assert.equal(isValidBoostUrgency('urgent'), true);
    assert.equal(isValidBoostUrgency('chill'), true);
    assert.equal(getBoostUrgencyOption('urgent')?.fullLabel, 'Gấp (chạy ngầm + lives)');
    assert.equal(getBoostUrgencyOption('chill')?.fullLabel, 'Chill đi (chỉ Lives)');

    for (const bad of ['', '   ', null, undefined, 'fast', 'URGENT', 1, {}, []]) {
      assert.equal(isValidBoostUrgency(bad), false);
      assert.equal(getBoostUrgencyOption(bad), null);
    }
  });
});

describe('3. validateBoostUrgency & buildBoostUrgencyPayload', () => {
  it('rejects empty or invalid urgency values', () => {
    for (const bad of ['', null, undefined, 'other']) {
      const res = validateBoostUrgency(bad);
      assert.equal(res.valid, false);
      assert.equal(res.error, BOOST_URGENCY_ERROR_MESSAGE);
      assert.equal(res.option, null);
      assert.deepEqual(buildBoostUrgencyPayload(bad), {});
    }
  });

  it('accepts valid urgency values and builds payload cleanly', () => {
    const urgent = validateBoostUrgency('urgent');
    assert.equal(urgent.valid, true);
    assert.equal(urgent.error, null);
    assert.deepEqual(buildBoostUrgencyPayload('urgent'), {
      urgency: 'urgent',
      urgencyLabel: 'Gấp (chạy ngầm + lives)',
    });

    const chill = validateBoostUrgency('chill');
    assert.equal(chill.valid, true);
    assert.equal(chill.error, null);
    assert.deepEqual(buildBoostUrgencyPayload('chill'), {
      urgency: 'chill',
      urgencyLabel: 'Chill đi (chỉ Lives)',
    });
  });
});

describe('4. parseBoostRequestInfo & resolveBoostUrgency', () => {
  it('parses JSON strings and ignores invalid inputs safely', () => {
    assert.deepEqual(parseBoostRequestInfo('{"urgency":"urgent","note":"nhanh"}'), {
      urgency: 'urgent',
      note: 'nhanh',
    });
    assert.deepEqual(parseBoostRequestInfo({ username: 'abc' }), { username: 'abc' });
    assert.deepEqual(parseBoostRequestInfo('not-json'), {});
    assert.deepEqual(parseBoostRequestInfo(null), {});
    assert.deepEqual(parseBoostRequestInfo([1, 2]), {});
  });

  it('resolves urgency from object, JSON string, urgencyLabel fallback, and returns null for legacy orders', () => {
    assert.equal(resolveBoostUrgency({ urgency: 'urgent' })?.id, 'urgent');
    assert.equal(resolveBoostUrgency('{"urgency":"chill"}')?.id, 'chill');
    assert.equal(resolveBoostUrgency({ urgencyLabel: 'Gấp (chạy ngầm + lives)' })?.id, 'urgent');
    assert.equal(resolveBoostUrgency({ urgencyLabel: 'Chill đi (chỉ Lives)' })?.id, 'chill');
    assert.equal(resolveBoostUrgency({ loginMethod: 'Zing', username: 'old_order' }), null);
    assert.equal(resolveBoostUrgency('{}'), null);
  });
});
