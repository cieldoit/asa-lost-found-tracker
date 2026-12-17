const test = require('node:test');
const assert = require('node:assert/strict');
const { configurePublicOrigin } = require('../public-origin');

test('Render origin is used for CORS and email links when unset', () => {
  const env = { RENDER: 'true', RENDER_EXTERNAL_URL: 'https://asa.onrender.com' };
  assert.equal(configurePublicOrigin(env, true), 'https://asa.onrender.com');
  assert.equal(env.FRONTEND_URL, 'https://asa.onrender.com');
});
test('explicit custom origin takes precedence', () => {
  const env = { FRONTEND_URL: 'https://asa.example.org/', RENDER: 'true', RENDER_EXTERNAL_URL: 'https://asa.onrender.com' };
  assert.equal(configurePublicOrigin(env, true), 'https://asa.example.org');
});
test('production rejects missing or unsafe origins', () => {
  for (const value of ['', 'http://asa.example.org', 'https://localhost', 'https://asa.example.org/path', 'https://user@asa.example.org']) {
    assert.throws(() => configurePublicOrigin({ FRONTEND_URL: value }, true));
  }
  assert.equal(configurePublicOrigin({}, false), undefined);
});
