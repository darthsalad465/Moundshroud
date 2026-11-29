// motion.js: app-wide motion for every look (docs/DESIGN.md section 4, Leif Nov 8). The CSS half is web/motion.css (all of it under html.mo).
//   html.mo is on unless the system "reduce motion" setting, Low-power mode (body.lowpower) or the app's animation switch (OA_CUSTOM anim 0) says no.
//   Motion.page(host)  the new page replaces the old at once and eases in (160 ms, no ghost of the old page); call it right before a page is redrawn into host
//   dialogs (A.dlg / A.closeDlg) grow from the spot that was pressed (0.95 -> 1, 200 ms ease-out) and shrink back there 20% faster (160 ms)
//   Motion.pulse(el)   a gentle scale pulse to confirm a success
(() => {
  const root = document.documentElement, rm = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const OUT = 'cubic-bezier(.22,1,.36,1)', IN = 'cubic-bezier(.55,0,1,.45)';
  const ok = () => !rm.matches && !(document.body && document.body.classList.contains('lowpower')) && !(window.OA_CUSTOM && OA_CUSTOM.cfg && OA_CUSTOM.cfg().anim === 0);
  const sync = () => root.classList.toggle('mo', ok());
  sync(); if (rm.addEventListener) rm.addEventListener('change', sync);
  const watchBody = () => { if (!document.body) return; sync(); new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] }); };
  if (document.body) watchBody(); else addEventListener('DOMContentLoaded', watchBody, { once: true });

  let px = innerWidth / 2, py = 60;   // where the last press was: dialogs grow from there
  addEventListener('pointerdown', e => { px = e.clientX; py = e.clientY; }, true);

  const M = window.Motion = {
    ok, OUT, IN,
    page(host) {
      if (!ok() || !host || !host.firstChild || !host.animate) return;
      host.getAnimations().forEach(x => x.cancel());   // no ghost of the old page (Leif Nov 17): the new page replaces it at once and eases in
      host.animate([{ opacity: .4, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 160, easing: OUT });
    },
    pulse(el) { if (ok() && el && el.animate) el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.04)' }, { transform: 'scale(1)' }], { duration: 320, easing: OUT }); }
  };

  /* dialogs: enter from the trigger, exit back to it */
  const hook = () => {
    const A = window.A; if (!A || !A.dlg || A.dlg._mo) return;
    const open = A.dlg, close = A.closeDlg, $ = id => document.getElementById(id); let t = null;
    const origin = d => { const r = d.getBoundingClientRect(); d.style.transformOrigin = Math.round(px - r.left) + 'px ' + Math.round(py - r.top) + 'px'; };
    A.dlg = function (h, w) {
      const ov = $('ov'), was = ov && ov.classList.contains('on') && !t;
      if (t) { clearTimeout(t); t = null; [$('dlg'), ov].forEach(e => e && e.getAnimations && e.getAnimations().forEach(a => a.cancel())); }   // reopened while closing: keep it open, drop the half-done exit
      const r = open.apply(this, arguments), d = $('dlg');
      if (!was && ok() && d && d.animate) { origin(d); d.animate([{ opacity: 0, transform: 'scale(.95)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: OUT }); ov.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: OUT }); }
      return r;
    };
    A.dlg._mo = 1;
    A.closeDlg = function () {
      const ov = $('ov'), d = $('dlg'), args = arguments, self = this;
      if (!ok() || !ov || !ov.classList.contains('on') || !d || !d.animate) return close.apply(self, args);
      if (t) return;
      d.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.95)' }], { duration: 160, easing: IN, fill: 'forwards' });
      ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: IN, fill: 'forwards' });
      t = setTimeout(() => { t = null; d.getAnimations().forEach(a => a.cancel()); ov.getAnimations().forEach(a => a.cancel()); close.apply(self, args); }, 160);
    };
  };
  hook(); if (!(window.A && A.dlg && A.dlg._mo)) addEventListener('DOMContentLoaded', hook, { once: true });
})();
