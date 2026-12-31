import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ADMIN_NAME_DISPLAY_EVENT,
  ADMIN_NAME_DISPLAY_OPTIONS,
  ADMIN_NAME_DISPLAY_STORAGE_PREFIX,
  DEFAULT_ADMIN_NAME_DISPLAY,
  getAdminDisplayName,
  getAdminNameDisplayStorageKey,
  getAdminOrderItemDisplayName,
  matchesAdminPlantSearch,
  normalizeAdminNameDisplay,
  readAdminNameDisplay,
  writeAdminNameDisplay,
} from '../src/utils/adminNameDisplay.js';

function createFakeStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => {
      store.set(key, String(value));
    },
    dump: () => Object.fromEntries(store.entries()),
  };
}

test('default preference is internal name and invalid values fall back to default', () => {
  assert.equal(DEFAULT_ADMIN_NAME_DISPLAY, 'name');
  assert.deepEqual(ADMIN_NAME_DISPLAY_OPTIONS, [
    { value: 'name', label: 'Internal name' },
    { value: 'title', label: 'Title' },
    { value: 'commonName', label: 'Common name' },
  ]);
  assert.equal(ADMIN_NAME_DISPLAY_EVENT, 'admin-name-display-change');

  assert.equal(normalizeAdminNameDisplay('name'), 'name');
  assert.equal(normalizeAdminNameDisplay('title'), 'title');
  assert.equal(normalizeAdminNameDisplay('commonName'), 'commonName');
  assert.equal(normalizeAdminNameDisplay(' title '), 'title');
  assert.equal(normalizeAdminNameDisplay('invalid'), 'name');
  assert.equal(normalizeAdminNameDisplay(''), 'name');
  assert.equal(normalizeAdminNameDisplay(null), 'name');
  assert.equal(normalizeAdminNameDisplay(undefined), 'name');
});

test('getAdminDisplayName returns preferred field for plant with internalName, title, commonName', () => {
  const plant = {
    id: '285',
    internalName: 'pencil',
    title: 'Pickle Plant',
    commonName: 'Pickle Plant',
    name: 'Pickle Plant',
  };

  assert.equal(getAdminDisplayName(plant), 'pencil');
  assert.equal(getAdminDisplayName(plant, 'name'), 'pencil');
  assert.equal(getAdminDisplayName(plant, 'title'), 'Pickle Plant');
  assert.equal(getAdminDisplayName(plant, 'commonName'), 'Pickle Plant');
});

test('getAdminDisplayName distinguishes title and commonName and trims whitespace', () => {
  const plant = {
    internalName: '  worker label  ',
    title: '  Display Title  ',
    commonName: '  Botanical Common  ',
    name: '  Public Override  ',
  };

  assert.equal(getAdminDisplayName(plant, 'name'), 'worker label');
  assert.equal(getAdminDisplayName(plant, 'title'), 'Display Title');
  assert.equal(getAdminDisplayName(plant, 'commonName'), 'Botanical Common');
});

test('getAdminDisplayName falls back cleanly when preferred fields are empty', () => {
  assert.equal(
    getAdminDisplayName({ internalName: '', title: 'Pickle Plant', commonName: 'Pickle Common', name: 'Pickle Plant' }, 'name'),
    'Pickle Plant'
  );
  assert.equal(
    getAdminDisplayName({ internalName: '   ', title: '', commonName: 'Pickle Common', name: 'Fallback' }, 'name'),
    'Pickle Common'
  );
  assert.equal(
    getAdminDisplayName({ internalName: '', title: '', commonName: '', name: 'Legacy Name' }, 'name'),
    'Legacy Name'
  );
  assert.equal(
    getAdminDisplayName({ internalName: 'pencil', title: '', commonName: 'Pickle Common' }, 'title'),
    'Pickle Common'
  );
  assert.equal(
    getAdminDisplayName({ internalName: 'pencil', title: '', commonName: '' }, 'title'),
    'pencil'
  );
  assert.equal(
    getAdminDisplayName({ internalName: 'pencil', title: 'Pickle Plant', commonName: '' }, 'commonName'),
    'Pickle Plant'
  );
  assert.equal(
    getAdminDisplayName({ internalName: '', title: '', commonName: '', name: '' }, 'name'),
    ''
  );
  assert.equal(getAdminDisplayName(null, 'name'), '');
});

test('per-admin storage keys differ for different users and handle uid/email', () => {
  const keyUid1 = getAdminNameDisplayStorageKey({ uid: 'admin-1', email: 'a@example.com' });
  const keyUid2 = getAdminNameDisplayStorageKey({ uid: 'admin-2', email: 'b@example.com' });
  const keyEmail = getAdminNameDisplayStorageKey({ email: 'Admin@Example.com' });

  assert.equal(keyUid1, `${ADMIN_NAME_DISPLAY_STORAGE_PREFIX}admin-1`);
  assert.equal(keyUid2, `${ADMIN_NAME_DISPLAY_STORAGE_PREFIX}admin-2`);
  assert.equal(keyEmail, `${ADMIN_NAME_DISPLAY_STORAGE_PREFIX}admin@example.com`);
  assert.notEqual(keyUid1, keyUid2);
  assert.equal(getAdminNameDisplayStorageKey({}), null);
  assert.equal(getAdminNameDisplayStorageKey(null), null);
});

test('readAdminNameDisplay and writeAdminNameDisplay isolate per admin and guard invalid values', () => {
  const storage = createFakeStorage();
  const adminA = { uid: 'uid-a', email: 'a@example.com' };
  const adminB = { email: 'B@Example.com' };

  assert.equal(readAdminNameDisplay(adminA, storage), 'name');
  assert.equal(readAdminNameDisplay(adminB, storage), 'name');

  assert.equal(writeAdminNameDisplay(adminA, 'title', storage), 'title');
  assert.equal(writeAdminNameDisplay(adminB, 'commonName', storage), 'commonName');

  assert.equal(readAdminNameDisplay(adminA, storage), 'title');
  assert.equal(readAdminNameDisplay(adminB, storage), 'commonName');

  // Invalid value written directly into storage falls back to default
  storage.setItem(getAdminNameDisplayStorageKey(adminA), 'bogus');
  assert.equal(readAdminNameDisplay(adminA, storage), 'name');

  // Writing invalid value normalizes to default
  assert.equal(writeAdminNameDisplay(adminB, 'bogus', storage), 'name');
  assert.equal(readAdminNameDisplay(adminB, storage), 'name');

  // No user key -> safely returns default without writing
  assert.equal(writeAdminNameDisplay(null, 'title', storage), 'title');
  assert.equal(readAdminNameDisplay(null, storage), 'name');

  // Throwing storage fails safely to default
  const brokenStorage = {
    getItem: () => { throw new Error('denied'); },
    setItem: () => { throw new Error('quota'); },
  };
  assert.equal(readAdminNameDisplay(adminA, brokenStorage), 'name');
  assert.equal(writeAdminNameDisplay(adminA, 'title', brokenStorage), 'title');
});

test('matchesAdminPlantSearch matches internalName, name, title, commonName, id, and rejects non-matches', () => {
  const plant = {
    id: '285',
    internalName: 'pencil',
    name: 'Pickle Plant',
    title: 'Delosperma echinatum',
    commonName: 'Pickle Plant',
  };

  assert.equal(matchesAdminPlantSearch(plant, ''), true);
  assert.equal(matchesAdminPlantSearch(plant, '   '), true);
  assert.equal(matchesAdminPlantSearch(plant, 'PENC'), true);
  assert.equal(matchesAdminPlantSearch(plant, 'pickle'), true);
  assert.equal(matchesAdminPlantSearch(plant, 'delosperma'), true);
  assert.equal(matchesAdminPlantSearch(plant, '285'), true);
  assert.equal(matchesAdminPlantSearch(plant, '85'), true);
  assert.equal(matchesAdminPlantSearch(plant, 'haworthia'), false);
  assert.equal(matchesAdminPlantSearch(null, 'pencil'), false);
});

test('getAdminOrderItemDisplayName separates internal name from verified public names', () => {
  // Override plant ID 285 -> Pickle Plant
  const overrideProduct = {
    id: '285',
    internalName: 'pencil',
    title: 'Old Wrong Title',
    commonName: 'Old Wrong Common',
    name: 'Pickle Plant',
  };
  const overrideItem = {
    productId: '285',
    name: 'Old Stored Name – 2"-3"',
  };

  assert.equal(getAdminOrderItemDisplayName(overrideItem, overrideProduct, 'name'), 'pencil');
  assert.equal(getAdminOrderItemDisplayName(overrideItem, overrideProduct, 'title'), 'Pickle Plant – 2"-3"');
  assert.equal(getAdminOrderItemDisplayName(overrideItem, overrideProduct, 'commonName'), 'Pickle Plant – 2"-3"');

  // Non-override product
  const regularProduct = {
    id: '999',
    internalName: 'worker-code',
    title: 'Public Title',
    commonName: 'Public Common',
    name: 'worker-code',
  };
  const regularItem = {
    productId: '999',
    name: 'Public Title',
  };

  assert.equal(getAdminOrderItemDisplayName(regularItem, regularProduct, 'name'), 'worker-code');
  assert.equal(getAdminOrderItemDisplayName(regularItem, regularProduct, 'title'), 'Public Title');
  assert.equal(getAdminOrderItemDisplayName(regularItem, regularProduct, 'commonName'), 'Public Common');

  // Fallback when internalName is empty
  assert.equal(
    getAdminOrderItemDisplayName(regularItem, { ...regularProduct, internalName: '' }, 'name'),
    'Public Common'
  );

  // Fallback when product is absent
  assert.equal(getAdminOrderItemDisplayName(regularItem, null, 'name'), 'Public Title');
  assert.equal(getAdminOrderItemDisplayName({}, null, 'name'), '');
});
