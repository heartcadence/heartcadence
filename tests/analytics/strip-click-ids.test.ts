import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stripClickIds, stripClickIdsFromEvent } from '../../src/lib/strip-click-ids.ts';

test('removes click ids from a full address and keeps campaign fields', () => {
  const out = stripClickIds('https://heartcadence.com/lp/x/?utm_source=google&gclid=ABC123&utm_medium=cpc&fbclid=ZZ9');
  assert.equal(out, 'https://heartcadence.com/lp/x/?utm_source=google&utm_medium=cpc');
});

test('drops the question mark when only click ids were present', () => {
  assert.equal(stripClickIds('https://heartcadence.com/lp/x/?gclid=ABC'), 'https://heartcadence.com/lp/x/');
});

test('handles paths, upper case names and fragments', () => {
  assert.equal(stripClickIds('/lp/x/?GCLID=1&a=b#section'), '/lp/x/?a=b#section');
  assert.equal(stripClickIds('https://heartcadence.com/lp/x/#gclid=1&tab=2'), 'https://heartcadence.com/lp/x/#tab=2');
});

test('covers the other advertiser ids', () => {
  for (const id of ['gbraid', 'wbraid', 'dclid', 'msclkid', 'ttclid', 'twclid', 'li_fat_id', 'yclid', '_gl']) {
    assert.equal(stripClickIds(`https://heartcadence.com/?${id}=secret`), 'https://heartcadence.com/');
  }
});

test('leaves addresses without click ids, and plain text, exactly as they are', () => {
  const same = ['https://heartcadence.com/lp/x/?utm_source=google&x=a%20b', '/about/', 'gclid=notanaddress', 'Heart Cadence', ''];
  for (const value of same) assert.equal(stripClickIds(value), value);
});

test('does not match a similar name', () => {
  const value = 'https://heartcadence.com/?mygclid=1&gclidx=2';
  assert.equal(stripClickIds(value), value);
});

test('event hook cleans properties and person properties, and returns clean events untouched', () => {
  const dirty = {
    event: '$pageview',
    properties: { $current_url: 'https://heartcadence.com/lp/x/?gclid=ABC&utm_campaign=c', $referrer: 'https://www.google.com/', n: 3 },
    $set_once: { $initial_current_url: 'https://heartcadence.com/lp/x/?fbclid=Q' },
  };
  const out = stripClickIdsFromEvent(dirty) as typeof dirty;
  assert.equal(out.properties.$current_url, 'https://heartcadence.com/lp/x/?utm_campaign=c');
  assert.equal(out.properties.$referrer, 'https://www.google.com/');
  assert.equal(out.properties.n, 3);
  assert.equal(out.$set_once.$initial_current_url, 'https://heartcadence.com/lp/x/');
  assert.equal(dirty.properties.$current_url.includes('gclid'), true, 'the original is not changed');
  const clean = { event: 'cta_clicked', properties: { campaign: 'c' } };
  assert.equal(stripClickIdsFromEvent(clean), clean);
  assert.equal(stripClickIdsFromEvent(null), null);
});

test('drops click ids the tool copies into properties of its own, at any depth, and keeps campaign fields', () => {
  const event = {
    event: '$pageview',
    properties: {
      utm_source: 'google', gclid: 'SECRETCLICK123', fbclid: null, $session_entry_gclid: 'SECRETCLICK123', $session_entry_utm_source: 'google',
      nested: { $initial_fbclid: 'FBSECRET', keep: 'yes', list: ['https://heartcadence.com/?gclid=SECRETCLICK123'] },
    },
    $set_once: { $initial_gclid: 'SECRETCLICK123', $initial_utm_source: 'google' },
  };
  const out = stripClickIdsFromEvent(event);
  const json = JSON.stringify(out);
  assert.equal(/SECRETCLICK|FBSECRET/.test(json), false);
  assert.equal((out as typeof event).properties.utm_source, 'google');
  assert.equal((out as typeof event).properties.$session_entry_utm_source, 'google');
  assert.equal((out as typeof event).properties.nested.keep, 'yes');
  assert.equal((out as typeof event).$set_once.$initial_utm_source, 'google');
  assert.equal('gclid' in (out as typeof event).properties, false);
});
