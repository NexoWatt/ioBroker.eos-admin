/** Copyright (c) 2026 NexoWatt. All rights reserved. Confidential and Proprietary. */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), vm = require('node:vm');
const { pathToFileURL } = require('node:url');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file));
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const touchHash = '083e11ab28ec00b37d3d47776946c5fad4d79277fdc440cdbb20181a7f064f76';
const originalHash = '952ceb9cef3f7f22a150dd8ea396285f70b9d8c19de8e7c1452bf2ff983ae6bd';
const touchPath = '/apple-touch-icon-eos-v2.png';
const dashboardIcon = '/assets/icons/nexowatt-192.png';
function attrs(tag) { return Object.fromEntries([...tag.matchAll(/([a-z-]+)\s*=\s*["']([^"']*)["']/gi)].map(m => [m[1].toLowerCase(), m[2]])); }
function tags(html, name) { return [...html.matchAll(new RegExp('<' + name + '\\b[^>]*>', 'gi'))].map(m => attrs(m[0])); }
const touch = html => tags(html, 'link').filter(tag => tag.rel === 'apple-touch-icon');
const pages = ['login', 'index', 'history', 'settings', 'smarthome', 'smarthome-config', 'storagefarm', 'ems-apps', 'evcs', 'energy-ledger', 'logic', 'simulation'].map(p => `ui/www/${p}.html`).concat('src-admin/index.html');
test('login keeps the Safari sharing guide and does not offer a profile directly', () => {
  const login = read('ui/www/login.html').toString().match(/<section\b[^>]*id="anmeldung"[\s\S]*?<\/section>/)?.[0];
  assert.ok(login);
  const links = tags(login, 'a').filter(link => link.id === 'eosIphoneHomeHelp');
  assert.equal(links.length, 1);
  assert.equal(links[0].href, '/security/trust/#iphone');
  assert.ok(!login.includes('.mobileconfig'));
  assert.match(login, /Teilen → Zum Home-Bildschirm → Hinzufügen/);
});
test('LIVE menu and general settings omit home-screen help and keep navigation and kiosk controls', () => {
  const dashboard = read('ui/www/index.html').toString();
  const settings = read('ui/www/settings.html').toString();
  for (const html of [dashboard, settings]) {
    assert.doesNotMatch(html, /eosIphoneHome(?:Help|Hint)|\/security\/trust\/#iphone|Home-Bildschirm|\.mobileconfig/i);
  }
  const menu = dashboard.match(/<div\b[^>]*id="menuDropdown"[\s\S]*?<\/div>/)?.[0];
  assert.ok(menu && tags(menu, 'a').some(link => link.href === 'settings.html'));
  const general = settings.match(/<section\b[^>]*data-settings-panel="general"[\s\S]*?<\/section>/)?.[0];
  assert.ok(general && tags(general, 'button').some(button => button.id === 'eosKioskToggle'));
});
test('the customer guide returns to the dashboard for sharing and puts the legacy profile in an optional section', () => {
  const help = read('public/eos-tls/trust.html').toString();
  const section = help.match(/id="iphone"([\s\S]*?)<\/section>/)?.[1];
  assert.ok(section);
  const steps = section.match(/<ol>([\s\S]*?)<\/ol>/)?.[1];
  assert.ok(steps);
  assert.match(steps, /Teilen → Zum Home-Bildschirm → Hinzufügen/);
  assert.ok(tags(steps, 'a').some(link => link.href === '/'));
  assert.ok(!steps.includes('.mobileconfig'));
  const optionalProfile = section.match(/<details>([\s\S]*?)<\/details>/)?.[1];
  assert.ok(optionalProfile);
  assert.ok(tags(optionalProfile, 'a').some(link => link.href === '/ios/NexoWatt-EOS.mobileconfig'));
});
test('adding a station from Safari uses the dedicated icon and preserves the station URL', () => {
  const station = read('ui/www/dc-station-display.html').toString();
  assert.deepEqual(touch(station), [{rel:'apple-touch-icon',type:'image/png',sizes:'180x180',href:touchPath}]);
  assert.ok(!tags(station, 'link').some(link => link.rel === 'manifest' || link.rel === 'canonical'));
  assert.ok(!station.includes('/ios/NexoWatt-EOS.mobileconfig'));
  assert.ok(!tags(station, 'meta').some(meta => meta['http-equiv']?.toLowerCase() === 'refresh'));
  const help = read('public/eos-tls/trust.html').toString();
  for (const text of ['Nicht signiert', 'VPN', 'Link deiner Ladestation', 'Zum Home-Bildschirm']) {
    assert.ok(help.includes(text), text);
  }
});
test('standalone console touch-icon files reuse the original 180px branding without changing the 1024px master', () => {
  const icon = read('ui/www/assets/icons/nexowatt-180.png'); assert.equal(hash(icon), touchHash);
  assert.equal(icon.subarray(0, 8).toString('hex'), '89504e470d0a1a0a'); assert.equal(icon.readUInt32BE(16), 180); assert.equal(icon.readUInt32BE(20), 180);
  for (const file of ['assets/icons/nexowatt-180.png', 'apple-touch-icon.png', touchPath.slice(1)]) {
    assert.deepEqual(read(`src-admin/public/${file}`), icon, file);
  }
  for (const file of ['ui/www/assets/icons/nexowatt-1024.png', 'ui/www/apple-touch-icon.png']) assert.equal(hash(read(file)), originalHash, file);
});
test('customer dashboard pages and their manifest advertise the same original iPhone PNG', () => {
  const manifest = JSON.parse(read('ui/www/manifest.webmanifest'));
  const appIcon = manifest.icons.find(icon => icon.sizes === '192x192' && icon.purpose === 'any');
  assert.ok(appIcon);
  assert.equal(hash(read('ui/www' + dashboardIcon)), '7f93d65d9e1d795bf127e1af31d88d7468ccb70b026f98351d0abbc3f3bd4df6');
  for (const file of pages) {
    const html = read(file).toString(); const icons = touch(html); assert.equal(icons.length, 1, file);
    const customer = file.startsWith('ui/www/');
    const metadata = tags(html, 'link').filter(t => t.rel === 'manifest');
    assert.equal(metadata.length, 1);
    for (const page of ['/', '/login.html?returnTo=%2F', '/system/', '/static/login.html']) {
      const base = 'https://nexowatt.example:8188' + page;
      const resolved = new URL(icons[0].href, base);
      assert.equal(resolved.pathname, customer ? dashboardIcon : touchPath, file);
      if (customer) assert.equal(resolved.href, new URL(appIcon.src, new URL(metadata[0].href, base)).href, file);
    }
  }
  const trustIcons = touch(read('public/eos-tls/trust.html').toString());
  assert.equal(trustIcons.length, 1);
  assert.equal(trustIcons[0].href, touchPath);
  assert.equal(trustIcons[0].sizes, '180x180');
  assert.equal(trustIcons[0].type, 'image/png');
});
test('login form has the supplied uncropped emblem before its heading, independent of the story wordmark', () => {
  const html = read('ui/www/login.html').toString(), card = html.slice(html.indexOf('<div class="nw-login-card">'));
  const icons = tags(card, 'img').filter(t => t.class === 'nw-login-app-icon'); assert.equal(icons.length, 1);
  assert.equal(icons[0].src, '/assets/icons/nexowatt-192.png'); assert.equal(icons[0].alt, 'NexoWatt EOS');
  assert.equal(icons[0].width, '64'); assert.equal(icons[0].height, '64'); assert.equal(icons[0].loading, 'eager');
  assert.ok(card.indexOf('nw-login-app-icon') < card.indexOf('id="loginTitle"')); assert.ok(read('ui/www/assets/icons/nexowatt-192.png').length > 100);
  const css = read('ui/www/login.css').toString(), rule = /\.nw-login-app-icon\{([^}]+)\}/.exec(css)?.[1];
  assert.ok(rule); assert.match(rule, /display:block/); assert.match(rule, /object-fit:contain/); assert.doesNotMatch(rule, /absolute|display:none|overflow:hidden/);
});
test('actual console build rebasing keeps the new touch icon at the public EOS root and leaves scripts untouched', async () => {
  const { rootWebappAssetUrls } = await import(pathToFileURL(path.join(root, 'src-admin/build-tools/eos-public-assets.mjs')).href);
  const input = `<link rel="apple-touch-icon" sizes="180x180" href=".${touchPath}"><script src="./assets/application.js"></script><link rel="stylesheet" href="./assets/application.css">`;
  const out = rootWebappAssetUrls(input);
  assert.equal(touch(out)[0].href, touchPath);
  assert.match(out, /<script src="\.\/assets\/application.js"><\/script>/); assert.match(out, /href="\.\/assets\/application.css"/);
});
test('existing validated hosted-prefix HTML projection keeps anonymous logo and installation links in that instance', () => {
  const file = path.join(root, 'ui/src-ts/runtime-executables/lib/runtime-proxy-html.ts'); const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText,
    { module, exports: module.exports, require, Buffer, URL });
  for (const prefix of ['/proxy/nexowatt-ui.0', '/office/proxy/nexowatt-ui.3']) {
    const html = module.exports.rewriteRuntimeProxyHtml(read('ui/www/login.html').toString(), prefix);
    assert.equal(touch(html)[0].href, prefix + dashboardIcon);
    assert.equal(tags(html, 'img').find(t => t.class === 'nw-login-app-icon').src, prefix + '/assets/icons/nexowatt-192.png');
    assert.equal(tags(html, 'link').find(t => t.rel === 'manifest').href, prefix + '/manifest.webmanifest');
  }
  assert.throws(() => module.exports.rewriteRuntimeProxyHtml(read('ui/www/login.html').toString(), '/proxy/other.0'));
  const manifest = JSON.parse(read('ui/www/manifest.webmanifest'));
  assert.equal(manifest.id, '/'); assert.equal(manifest.start_url, '.'); assert.equal(manifest.scope, './');
  assert.ok(manifest.icons.some(icon => icon.sizes === '1024x1024'));
});
