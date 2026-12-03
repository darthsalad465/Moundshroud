// Saves a picture from Studio > Sketchpad as a file in Pictures\Moundshroud Sketches (OneDrive Pictures when that is
// where Windows keeps them). Only PNG and JPEG data URLs are taken, the name is cleaned, and an existing file is never
// overwritten: "Sketch.png" becomes "Sketch-2.png".
const fs = require('fs'), os = require('os'), path = require('path');

function picturesDir() {
  const h = os.homedir();
  for (const d of [path.join(h, 'OneDrive', 'Pictures'), path.join(h, 'Pictures')]) if (fs.existsSync(d)) return d;
  return h;
}
const DIR = () => path.join(picturesDir(), 'Moundshroud Sketches');

function save(b) {
  const m = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(String((b && b.data) || ''));
  if (!m) return { ok: false, error: 'That is not a PNG or JPEG picture.' };
  const ext = m[1] === 'png' ? '.png' : '.jpg', buf = Buffer.from(m[2], 'base64');
  if (!buf.length) return { ok: false, error: 'The picture is empty.' };
  const base = String((b && b.name) || 'Sketch').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, ' ').slice(0, 60) || 'Sketch';
  try {
    const dir = DIR(); fs.mkdirSync(dir, { recursive: true });
    let file = path.join(dir, base + ext);
    for (let i = 2; fs.existsSync(file) && i < 10000; i++) file = path.join(dir, base + '-' + i + ext);
    fs.writeFileSync(file, buf);
    return { ok: true, path: file, folder: dir, name: path.basename(file), bytes: buf.length };
  } catch (e) { return { ok: false, error: 'The picture could not be saved: ' + e.message }; }
}

module.exports = { save, DIR };
