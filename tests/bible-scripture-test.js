// Bible Expert (lib/bible.js): a question that names another faith's scripture finds that scripture's own passages,
// even when the Christian library holds far more passages on the same words, and even when the translator spells the
// book differently ("Koran" for a question about the "Quran").
const fs = require('fs'), os = require('os'), path = require('path');
module.exports = async function (ok) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bible-scr-')), ct = path.join(dir, 'christian-texts'); fs.mkdirSync(ct);
  const koran = 'Title: The Koran (Qur’an), tr. Rodwell\nGroup: World religions\n\nSURA IV.-WOMEN\n\n' +
    'And for their saying, "Verily we have slain the Messiah, Jesus the son of Mary, an Apostle of God." Yet they slew him not, and they crucified him not, but they had only his likeness. ' +
    'They who differed about him were in doubt concerning him: No sure knowledge had they about him, but followed only an opinion, and they did not really slay him.\n\n' +
    'SURA XIX.-MARY\n\nAnd make mention in the Book, of Mary, when she went apart from her family, eastward, and took a veil to shroud herself from them. ' +
    'She said: "How shall I have a son, when man hath never touched me?" He said: "So shall it be. Thy Lord hath said: Easy is this with me."\n';
  fs.writeFileSync(path.join(ct, 'pg-2800.txt'), koran);
  const gita = 'Title: The Bhagavad Gita (The Song Celestial), tr. Edwin Arnold\nGroup: World religions\n\nCHAPTER II\n\nKrishna spoke of duty: better thine own duty, though done imperfectly, than the duty of another well performed. Do thy duty without attachment to its fruit.\n';
  fs.writeFileSync(path.join(ct, 'pg-2388.txt'), gita);
  /* a Christian library with many more passages about Jesus, Mary and the crucifixion */
  for (let i = 0; i < 8; i++) {
    let t = 'Title: Commentary ' + i + '\nGroup: Commentary\n\n';
    for (let j = 0; j < 12; j++) t += 'CHAPTER ' + (j + 1) + '\n\nJesus was crucified under Pontius Pilate, and Mary his mother stood by the cross. The crucifixion of Jesus is the centre of the faith, says this commentary, part ' + i + '.' + j + '. Jesus Jesus Mary.\n\n';
    fs.writeFileSync(path.join(ct, 'c' + i + '.txt'), t);
  }
  const B = require('../lib/bible').create(dir);
  try {
    const plainOld = B.search('Jesus crucified Mary', 6);
    ok('bible scriptures: a question that names no scripture searches as before', plainOld.length > 0 && plainOld[0].title.startsWith('Commentary'));
    const q = B.search('What does the Quran say about Jesus being crucified?', 8);
    ok('bible scriptures: "Quran" finds the Koran, spelled "Koran" by its translator', q.length > 0 && /Koran/.test(q[0].title), q[0] && q[0].title);
    ok('bible scriptures: the verse that answers the question is among them', q.some(x => /crucified him not/.test(x.text)));
    ok('bible scriptures: the Christian sources still come after, for comparison', q.some(x => x.title.startsWith('Commentary')));
    const q2 = B.search('What does the Qur’an say about Mary?', 6);
    ok('bible scriptures: the curly apostrophe spelling works too', q2.length > 0 && /Koran/.test(q2[0].title) && q2.some(x => /make mention in the Book, of Mary/.test(x.text)));
    const q3 = B.search('summarize the koran', 6);
    ok('bible scriptures: naming only the book gives its own passages', q3.length > 0 && /Koran/.test(q3[0].title));
    const q4 = B.search('what does the gita say about duty', 6);
    ok('bible scriptures: the other scriptures work the same way', q4.length > 0 && /Bhagavad Gita/.test(q4[0].title));
    const none = require('../lib/bible').create(path.join(dir, 'empty'));
    ok('bible scriptures: a library without that book still answers, with no error', Array.isArray(none.search('What does the Quran say about Jesus?', 6)));
    none.close && none.close();
  } finally { B.close && B.close(); }
};
