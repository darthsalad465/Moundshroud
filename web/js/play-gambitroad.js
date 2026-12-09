// Entertainment > Gambit Road: an original chess RPG in four chapters. Battles are real chess games with the army you gather on the road.
// It is a self-contained page in web/games/gambitroad (art drawn by code, engines from web/js), shown in a frame. Saves live in this browser's storage.
(() => {
  const P = A.play; if (!P) return;
  P.games.gambitroad = {
    name: 'Gambit Road', icon: '♞',
    desc: 'An original chess RPG in four chapters: travel the road, gather an army of pieces, and fight every battle as a real game of chess. Duels against named players are ordinary 8x8 chess. Saves your progress. Arrow keys or WASD to move, Z to talk, Esc for the menu.',
    mount(el, api) {
      el.style.padding = '0'; el.style.alignItems = 'stretch';
      el.innerHTML = '<iframe id="grframe" src="/web/games/gambitroad/index.html" title="Gambit Road" allow="autoplay; fullscreen" style="flex:1;width:100%;min-height:0;height:100%;border:0;background:#16111c"></iframe>';
      const f = el.querySelector('#grframe'); f.addEventListener('load', () => { try { f.contentWindow.focus(); } catch (e) { } });
      try { api.hud('Esc opens the game menu'); } catch (e) { }
      try { A.music && A.music.stop(); } catch (e) { }                       // the game has its own music
      const refocus = () => { try { f.contentWindow.focus(); } catch (e) { } }; el.addEventListener('click', refocus);
      return () => { try { f.src = 'about:blank'; } catch (e) { } };
    }
  };
})();
