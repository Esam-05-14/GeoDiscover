import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

// Use Vite's TSX transform without opening a port or loading local credentials.
const vite = await createServer({
    configFile: false, envDir: false,
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
});
after(() => vite.close());

const { AuthContext } = await vite.ssrLoadModule('/src/contexts/AuthContext.tsx');
const { default: Login } = await vite.ssrLoadModule('/src/pages/Login.tsx');
const { default: api } = await vite.ssrLoadModule('/src/axios.ts');
const { signIn, signUp } = await vite.ssrLoadModule('/src/auth.ts');

function renderForm(registering) {
    return renderToStaticMarkup(h(MemoryRouter, null,
        h(AuthContext.Provider, { value: {} }, h(Login, { registering }))));
}

test('login links to registration and omits the confirmation field', () => {
    const html = renderForm(false);
    assert.match(html, /href="\/register"/);
    assert.match(html, /name="email"/);
    assert.match(html, /name="password"/);
    assert.doesNotMatch(html, /name="password_confirmation"/);
});

test('registration asks for name and confirmation and links back to login', () => {
    const html = renderForm(true);
    assert.match(html, /name="name"/);
    assert.match(html, /name="password_confirmation"/);
    assert.match(html, /href="\/login"/);
    assert.match(html, /Create account/);
});

const profile = { id: 7, name: 'Anna' };
function fakeServer(t, failAt) {
    const requests = [];
    const original = api.defaults.adapter;
    t.after(() => { api.defaults.adapter = original; });
    api.defaults.adapter = async config => {
        requests.push([config.method, config.url, config.data && JSON.parse(config.data)]);
        assert.equal(config.withCredentials, true);
        assert.equal(config.withXSRFToken, true);
        if (config.url === failAt) throw new Error('Rejected ' + failAt);
        return { status: 200, config, headers: {}, data: config.url === '/api/user' ? profile : null };
    };
    return requests;
}

test('login obtains CSRF cookies before posting and loads the signed-in profile', async t => {
    const requests = fakeServer(t);
    assert.deepEqual(await signIn(' Anna@EXAMPLE.org ', ' pass word '), profile);
    assert.deepEqual(requests, [
        ['get', '/sanctum/csrf-cookie', undefined],
        ['post', '/login', { email: 'anna@example.org', password: ' pass word ' }],
        ['get', '/api/user', undefined],
    ]);
});

test('registration uses Laravel field names and preserves the confirmation value', async t => {
    const requests = fakeServer(t);
    assert.deepEqual(await signUp(' Anna ', 'A@Example.org', 'password', 'confirmation'), profile);
    assert.deepEqual(requests[1], ['post', '/register', {
        name: 'Anna', email: 'a@example.org', password: 'password', password_confirmation: 'confirmation',
    }]);
});

test('a failed CSRF request prevents sending credentials', async t => {
    const requests = fakeServer(t, '/sanctum/csrf-cookie');
    await assert.rejects(signIn('a@example.org', 'password'), /Rejected/);
    assert.equal(requests.length, 1);
});

test('rejected registration does not fetch a profile', async t => {
    const requests = fakeServer(t, '/register');
    await assert.rejects(signUp('Anna', 'a@example.org', 'password', 'password'), /Rejected/);
    assert.deepEqual(requests.map(r => r[1]), ['/sanctum/csrf-cookie', '/register']);
});
