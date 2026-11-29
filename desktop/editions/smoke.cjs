'use strict';

const assert = require('node:assert/strict');
const { app } = require('electron');

module.exports = (win, edition) => {
  const timer = setTimeout(() => { console.error('Edition startup timed out'); app.exit(1); }, 50_000);
  win.webContents.once('did-fail-load', (_event, _code, error) => { console.error(error); app.exit(1); });
  win.webContents.once('did-finish-load', async () => {
    try {
      const evaluate = script => win.webContents.executeJavaScript(script);
      if (edition.id === 'cyber') {
        assert.equal(await evaluate("document.querySelector('h1').textContent"), 'Security report review');
        const actual = await evaluate(`(async () => {
          const report = new File([JSON.stringify({
            vulnerabilities: [{ type: 'Example', url: 'https://example.test/', severity: 'medium', remediation: '<img src=x>' }]
          })], 'test.json', { type:'application/json' });
          const selected = new DataTransfer();
          selected.items.add(report);
          const input = document.querySelector('#current');
          input.files = selected.files;
          input.dispatchEvent(new Event('change'));
          for (let i=0; i<20 && !document.querySelector('#findings details'); i++) await new Promise(r => setTimeout(r, 25));
          return { title: document.querySelector('#findings summary')?.textContent, images: document.querySelectorAll('#findings img').length };
        })()`);
        assert.deepEqual(actual, { title: 'Example · medium', images: 0 });
        if (edition.codingMissions) {
          assert.equal(await evaluate("document.querySelector('a[href=\"/coding\"]').textContent"), 'Coding missions →');
          await Promise.all([
            new Promise(resolve => win.webContents.once('did-finish-load', resolve)),
            evaluate("document.querySelector('a[href=\"/coding\"]').click()")
          ]);
          const available = await evaluate("document.querySelectorAll('#coding-courses button').length");
          assert.equal(available, await evaluate('EditionCodingCatalog.length'));
          assert.ok(available >= 85);
          const opened = await evaluate(`(() => {
            document.querySelector('#coding-courses button').click();
            document.querySelector('[data-mission="first-steps"]').click();
            if (!document.querySelector('[data-first-title]').textContent.includes('Make the computer show a word')) return 'Missing First steps';
            document.querySelector('[data-first="next"]').click();
            if (!document.querySelector('[data-first-title]').textContent.includes('Use a name for a number')) return 'Missing second example';
            document.querySelector('[data-first="back"]').click();
            if (EditionCodingCatalog[0].units.length) {
              document.querySelector('[data-mission="unit-steps"]').click();
              const units = document.querySelectorAll('.coding-unit-list button');
              if (units.length !== 10) return 'Incomplete Python unit list';
              units[1].click();
              if (!document.querySelector('[data-first-title]').textContent.includes('Find one letter')) return 'Missing worked example for Unit 2';
              document.querySelector('[data-first="next"]').click();
              document.querySelector('[data-first="back"]').click();
              if (!document.querySelectorAll('.coding-unit-list button')[1].textContent.includes('Continue')) return 'Unit progress did not persist';
              document.querySelector('#coding-player > button').click();
            }
            document.querySelector('[data-mission="hard"]').click();
            document.querySelector('[data-mission="skip"]').click();
            document.querySelector('[data-mission="next"]').click();
            return document.querySelector('#coding-player .cl-mission').textContent;
          })()`);
          assert.match(opened, /Challenge 2 of 5/);
          await Promise.all([
            new Promise(resolve => win.webContents.once('did-finish-load', resolve)),
            evaluate("document.querySelector('a[href=\"/\"]').click()")
          ]);
          assert.equal(await evaluate("document.querySelector('h1').textContent"), 'Security report review');
        }
      } else {
        const primary = JSON.stringify(edition.tabs[0]);
        const actual = await evaluate(`(async () => {
          for (let i=0; i<100; i++) {
            const active = document.querySelector('main section.panel.on');
            if (typeof A !== 'undefined' && A.cur === ${primary} && active?.id === 'p-' + ${primary} && active.children.length) {
              return { title: document.title, tabs: Object.keys(A.tabs).sort(), active: active.id };
            }
            await new Promise(r => setTimeout(r, 100));
          }
          return { current: typeof A === 'undefined' ? null : A.cur, active: document.querySelector('main section.panel.on')?.id, title: document.title };
        })()`);
        assert.equal(actual.title, edition.name);
        assert.deepEqual(actual.tabs, [...edition.tabs].sort(), JSON.stringify(actual));
        assert.equal(actual.active, 'p-' + edition.tabs[0]);
        for (const tab of edition.tabs.slice(1)) {
          const selected = await evaluate(`(async () => {
            const target = ${JSON.stringify(tab)};
            await A.showTab(target);
            for (let i=0; i<35; i++) {
              const panel = document.getElementById('p-' + target);
              if (A.cur === target && panel?.classList.contains('on') && panel.children.length) return true;
              await new Promise(r => setTimeout(r, 100));
            }
            return { current: A.cur, active: document.querySelector('main section.panel.on')?.id };
          })()`);
          assert.equal(selected, true, 'Secondary tab: ' + tab);
        }
        const routes = { library: '/api/lib/books', studio: '/api/art/status', chess: '/api/sf/status',
          office: '/api/office/status', media: '/api/radio' };
        const response = await evaluate(`fetch(${JSON.stringify(routes[edition.id])}).then(async r => [r.status, !!await r.json()])`);
        assert.deepEqual(response, [200, true], 'Primary workspace backend');
        if (edition.id === 'library') {
          const fixture = process.env.MOUNDSHROUD_EDITION_FIXTURE || '';
          const setup = await evaluate(`(async () => {
            const status = await moundshroudLibrarySetup('status');
            for (let i = 0; i < 50 && !status.engineFound && !document.querySelector('#edition-library-dialog').open; i++) {
              await new Promise(resolve => setTimeout(resolve, 50));
            }
            return { count: status.archiveCount, engineFound: status.engineFound,
              open: document.querySelector('#edition-library-dialog').open };
          })()`);
          assert.deepEqual(setup, fixture ? { count: 1, engineFound: true, open: false } :
            { count: 0, engineFound: false, open: true }, 'Library setup for this profile');
          if (fixture) {
            const rendered = await evaluate(`(async () => {
              const library = await fetch('/api/lib/books').then(response => response.json());
              if (!library.available || library.books[0]?.name !== ${JSON.stringify(fixture)}) return false;
              A.library.read('/wiki/content/' + library.books[0].name, library.books[0].title);
              for (let i = 0; i < 300; i++) {
                const text = A.library.pending();
                if (text && !/offline library is not installed|internal server error|not found/i.test(text)) return true;
                await new Promise(resolve => setTimeout(resolve, 100));
              }
              return false;
            })()`);
            assert.equal(rendered, true, 'Offline archive rendered inside Library');
          }
        }
        for (const unavailable of ['/api/artex/status', '/api/pcshell/shells', '/api/deepeye/status', '/api/sample-lab/analyze']) {
          assert.equal(await evaluate(`fetch(${JSON.stringify(unavailable)}).then(r => r.status)`), 404);
        }
      }
      clearTimeout(timer);
      console.log('Verified ' + edition.name);
      app.exit(0);
    } catch (error) { console.error(error); app.exit(1); }
  });
};
