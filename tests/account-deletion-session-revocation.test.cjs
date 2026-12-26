'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../supabase/functions/jarvis-delete-account/index.ts'), 'utf8');

test('account deletion revokes refresh sessions globally before deleting the user', () => {
  const revoke = source.indexOf("adminClient.auth.admin.signOut(match[1], 'global')");
  const remove = source.indexOf('adminClient.auth.admin.deleteUser(userData.user.id)');
  assert.ok(revoke >= 0, 'global refresh-session revocation must be present');
  assert.ok(remove > revoke, 'session revocation must happen before user deletion');
  assert.match(source, /if \(revokeError\)[\s\S]*?ACCOUNT_SESSION_REVOCATION_FAILED[\s\S]*?No deletion was performed/);
});

test('account deletion documents that already-issued access JWTs expire rather than revoke instantly', () => {
  assert.match(source, /Already-issued access JWTs remain valid until their exp claim/);
});

test('Supabase server dependencies are pinned to reviewed exact versions', () => {
  const workflow = fs.readFileSync(path.join(__dirname, '../.github/workflows/deploy-supabase-functions.yml'), 'utf8');
  assert.match(source, /npm:@supabase\/supabase-js@2\.121\.0/);
  assert.match(workflow, /version: 2\.122\.1/);
});


test('account deletion failure does not falsely claim refresh sessions remain active', () => {
  assert.match(source, /ACCOUNT_DELETION_FAILED[\\s\\S]*?Refresh sessions were revoked[\\s\\S]*?access token may remain valid until expiry/);
  assert.doesNotMatch(source, /The account could not be deleted\\. Your session remains active/);
});
