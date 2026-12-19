import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  detectWebpEncodeSupport,
  getPreferredUploadImageType,
  getShopImageCompressionOptions,
  normalizeCompressionOptions,
  resetPreferredUploadImageTypeCache,
  shouldRetryAsJpeg,
} from '../src/utils/imageCompressionHelpers.js';

const makeMockDoc = (dataUrlPrefix) => ({
  createElement(tag) {
    assert.equal(tag, 'canvas');
    return {
      width: 0,
      height: 0,
      toDataURL() {
        return `${dataUrlPrefix};base64,AAAA`;
      },
    };
  },
});

describe('1. WebP encode capability detection & JPEG fallback', () => {
  it('selects image/webp on Chrome/Edge where canvas outputs data:image/webp', () => {
    const chromeDoc = makeMockDoc('data:image/webp');
    assert.equal(detectWebpEncodeSupport(chromeDoc), true);
    assert.equal(getPreferredUploadImageType(chromeDoc), 'image/webp');
  });

  it('falls back to image/jpeg on Safari/iOS where canvas silently returns data:image/png', () => {
    const safariDoc = makeMockDoc('data:image/png');
    assert.equal(detectWebpEncodeSupport(safariDoc), false);
    assert.equal(getPreferredUploadImageType(safariDoc), 'image/jpeg');
  });

  it('falls back safely to image/jpeg when document is missing or throws', () => {
    resetPreferredUploadImageTypeCache();
    assert.equal(detectWebpEncodeSupport(null), false);
    assert.equal(getPreferredUploadImageType(null), 'image/jpeg');
    const brokenDoc = {
      createElement() {
        throw new Error('canvas disabled');
      },
    };
    assert.equal(getPreferredUploadImageType(brokenDoc), 'image/jpeg');
  });
});

describe('2. Shop compression presets & normalization', () => {
  it('returns crisp presets with alwaysKeepResolution=true for account, icon, and avatar', () => {
    const chromeDoc = makeMockDoc('data:image/webp');
    const safariDoc = makeMockDoc('data:image/png');

    const acc = getShopImageCompressionOptions('account', chromeDoc);
    assert.equal(acc.fileType, 'image/webp');
    assert.equal(acc.maxWidthOrHeight, 1920);
    assert.equal(acc.maxSizeMB, 0.7);
    assert.equal(acc.initialQuality, 0.9);
    assert.equal(acc.alwaysKeepResolution, true);

    const icon = getShopImageCompressionOptions('icon', safariDoc);
    assert.equal(icon.fileType, 'image/jpeg');
    assert.equal(icon.maxWidthOrHeight, 1024);
    assert.equal(icon.maxSizeMB, 0.35);
    assert.equal(icon.alwaysKeepResolution, true);

    const avatar = getShopImageCompressionOptions('avatar', safariDoc);
    assert.equal(avatar.fileType, 'image/jpeg');
    assert.equal(avatar.maxWidthOrHeight, 512);
    assert.equal(avatar.maxSizeMB, 0.2);
    assert.equal(avatar.alwaysKeepResolution, true);

    const chat = getShopImageCompressionOptions('chat', chromeDoc);
    assert.equal(chat.fileType, 'image/webp');
    assert.equal(chat.maxWidthOrHeight, 1440);
    assert.equal(chat.maxSizeMB, 0.35);
    assert.equal(chat.alwaysKeepResolution, true);
  });

  it('normalizes legacy image/webp options to image/jpeg on Safari while preserving explicit image/png', () => {
    const safariDoc = makeMockDoc('data:image/png');

    const normalizedWebp = normalizeCompressionOptions({ fileType: 'image/webp', maxSizeMB: 0.7 }, safariDoc);
    assert.equal(normalizedWebp.fileType, 'image/jpeg');
    assert.equal(normalizedWebp.alwaysKeepResolution, true);

    const normalizedPng = normalizeCompressionOptions({ fileType: 'image/png', alwaysKeepResolution: false }, safariDoc);
    assert.equal(normalizedPng.fileType, 'image/png');
    assert.equal(normalizedPng.alwaysKeepResolution, false);
  });

  it('flags unexpected PNG output for JPEG retry when lossy output was requested', () => {
    assert.equal(shouldRetryAsJpeg({ fileType: 'image/webp' }, { type: 'image/png' }), true);
    assert.equal(shouldRetryAsJpeg({ fileType: 'image/jpeg' }, { type: 'image/png' }), true);
    assert.equal(shouldRetryAsJpeg({ fileType: 'image/webp' }, { type: 'image/webp' }), false);
    assert.equal(shouldRetryAsJpeg({ fileType: 'image/webp' }, { type: 'image/jpeg' }), false);
    assert.equal(shouldRetryAsJpeg({ fileType: 'image/png' }, { type: 'image/png' }), false);
  });
});
