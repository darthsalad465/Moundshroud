// Downloads public-domain books into books\ for the "Get books" window (and get-books.js).
// Only two sites are allowed: Project Gutenberg and the Internet Archive. Needs internet.
'use strict';
const fs = require('fs'), path = require('path');
const GBASE = () => (process.env.GUTENBERG_BASE || 'https://www.gutenberg.org').replace(/\/$/, '');
const ABASE = () => (process.env.ARCHIVE_BASE || 'https://archive.org').replace(/\/$/, '');
const BOOKS = process.env.GETBOOKS_DIR || path.join(__dirname, '..', 'books'), IDX = path.join(BOOKS, 'index.json');

/* the hand-picked list: add a line to offer another book (Gutenberg number = the digits in gutenberg.org/ebooks/<number>) */
const CATALOG = [
  { src: 'gutenberg', num: '33870', why: 'A world champion teaches the basics clearly, with many diagrams.', mixEst: 'Puzzles 5% · Games 30% · Commentary 65%', rank: 11, sources: 'chess.com, lichess, Dojo 600-1400, GM lists',title: 'Chess Fundamentals', author: 'José Raúl Capablanca', year: '1921', level: 'Beginner', topic: 'Fundamentals', desc: 'Endgames, middlegame ideas and strategy from a world champion. Plenty of diagrams.' },
  { src: 'gutenberg', num: '16377', why: 'A classic first book on the rules and the openings.', mixEst: 'Puzzles 5% · Games 25% · Commentary 70%', rank: 43, sources: 'lichess',title: 'The Blue Book of Chess', author: 'Howard Staunton', year: '1870', level: 'Intermediate', topic: 'Openings', desc: 'Rules, openings and analysis. Uses old-style notation.' },
  { src: 'gutenberg', num: '5614', why: 'Plain positional principles for club players, by Edward Lasker.', mixEst: 'Puzzles 5% · Games 35% · Commentary 60%', title: 'Chess Strategy', author: 'Edward Lasker', year: '1915', level: 'Intermediate', topic: 'Strategy', desc: 'Openings, middlegame plans and endings explained in plain words, with many annotated games.' },
  { src: 'gutenberg', num: '4913', why: 'A short first course on both games; the chess half teaches the basics.', mixEst: 'Puzzles 5% · Games 20% · Commentary 75%', title: 'Chess and Checkers: The Way to Mastership', author: 'Edward Lasker', year: '1918', level: 'Beginner', topic: 'Fundamentals', desc: 'Rules, elementary tactics and endings, with illustrative games. The second half is checkers.' },
  { src: 'gutenberg', num: '34180', why: 'The eyewitness account of Morphy in Europe, 1858-59.', mixEst: 'Puzzles 0% · Games 10% · Commentary 90%', title: 'The Exploits and Triumphs, in Europe, of Paul Morphy, the Chess Champion', author: 'Frederick Milnes Edge', year: '1859', level: 'All levels', topic: 'Games', desc: 'Morphy\'s European tour told by his secretary: the matches, the blindfold displays and the people around him.' },
  { src: 'gutenberg', num: '4902', why: 'A Victorian master looks back on the game and its players.', mixEst: 'Puzzles 0% · Games 5% · Commentary 95%', title: 'Chess History and Reminiscences', author: 'H. E. Bird', year: '1893', level: 'All levels', topic: 'History of ideas', desc: 'The history of chess and personal memories of the London masters of the 19th century.' },
  { src: 'gutenberg', num: '55278', why: 'An original, military-style theory of chess strategy.', mixEst: 'Puzzles 0% · Games 20% · Commentary 80%', title: 'Chess Generalship, Vol. I: Grand Reconnaissance', author: 'Franklin K. Young', year: '1910', level: 'Advanced', topic: 'Strategy', desc: 'Young\'s system of strategic principles drawn from military science, applied to the chessboard.' },
  { src: 'gutenberg', num: '78804', why: 'Philidor\'s Analysis of Chess in an early English edition.', mixEst: 'Puzzles 0% · Games 40% · Commentary 60%', title: 'Studies of Chess', author: 'François-André Danican Philidor, edited by Peter Pratt', year: '1803', level: 'Intermediate', topic: 'Classics', desc: 'Philidor\'s Analysis with Pratt\'s introduction and the poem Caissa. Old descriptive notation.' },
  { src: 'gutenberg', num: '4542', why: 'Small mating puzzles with three pieces.', mixEst: 'Puzzles 95% · Games 0% · Commentary 5%', title: 'Checkmates for Three Pieces', author: 'William Brett Fishburne', level: 'Beginner', topic: 'Problems', desc: 'Short checkmate problems using only three pieces, for practice in seeing mates.' },
  { src: 'gutenberg', num: '4656', why: 'Small mating puzzles with four pieces.', mixEst: 'Puzzles 95% · Games 0% · Commentary 5%', title: 'Checkmates for Four Pieces', author: 'William Brett Fishburne', level: 'Beginner', topic: 'Problems', desc: 'Short checkmate problems using four pieces, a step up from the three-piece set.' },
  /* Internet Archive books are found by a search when you press Download (the best-downloaded free copy is taken) */
  { src: 'search', key: 'my-system', why: 'The most famous book on positional play; it changed how people think.', mixEst: 'Puzzles 5% · Games 30% · Commentary 65%', rank: 2, sources: 'chess.com, lichess, Chessable, Dojo 1600+, GM lists, New in Chess',q: 'title:("my system") AND creator:(nimzowitsch)', title: 'My System', author: 'Aron Nimzowitsch', year: '1929', level: 'Intermediate', topic: 'Strategy', desc: 'The classic on positional play: open files, outposts, blockade, prophylaxis. English translation of 1929.' },
  { src: 'search', key: 'lasker-manual', why: 'A world champion explains how to think about chess, not only moves.', mixEst: 'Puzzles 10% · Games 25% · Commentary 65%', rank: 18, sources: 'chess.com, lichess, Dojo 1400+, GM lists',q: 'title:("manual of chess") AND creator:(lasker)', title: "Lasker's Manual of Chess", author: 'Emanuel Lasker', year: '1927', level: 'Intermediate', topic: 'Strategy', desc: 'A world champion explains combinations, endings and planning.' },
  { src: 'search', key: 'common-sense', why: 'Short, easy lectures that teach the main ideas of a whole game.', mixEst: 'Puzzles 5% · Games 15% · Commentary 80%', rank: 41, sources: 'lichess, GM lists',q: 'title:("common sense in chess") AND creator:(lasker)', title: 'Common Sense in Chess', author: 'Emanuel Lasker', year: '1896', level: 'Beginner', topic: 'Fundamentals', desc: 'Short lectures on openings, middlegame and the ending.' },
  { src: 'search', key: 'modern-ideas', why: 'Shows how chess thinking changed, which helps you understand modern play.', mixEst: 'Puzzles 5% · Games 35% · Commentary 60%', q: 'title:("modern ideas in chess") AND creator:(reti)', title: 'Modern Ideas in Chess', author: 'Richard Réti', year: '1923', level: 'Intermediate', topic: 'History of ideas', desc: 'How chess thinking developed from Morphy to the hypermoderns.' },
  { src: 'search', key: 'my-chess-career', why: 'Capablanca explains his own games in a simple, clear way.', mixEst: 'Puzzles 5% · Games 70% · Commentary 25%', rank: 40, sources: 'chess.com, lichess',q: 'title:("my chess career") AND creator:(capablanca)', title: 'My Chess Career', author: 'José Raúl Capablanca', year: '1920', level: 'Intermediate', topic: 'Games', desc: 'Capablanca\'s own annotated games.' },
  { src: 'search', key: 'alekhine-best', why: 'Deep notes on great attacking games from a world champion.', mixEst: 'Puzzles 5% · Games 90% · Commentary 5%', rank: 22, sources: 'chess.com, lichess, GM lists',q: 'title:("my best games of chess") AND creator:(alekhine)', title: 'My Best Games of Chess 1908-1923', author: 'Alexander Alekhine', year: '1927', level: 'Advanced', topic: 'Games', desc: 'Deeply annotated games by the fourth world champion.' },
  { src: 'search', key: 'chess-strategy', why: 'Short and clear, good for learning to make a plan.', mixEst: 'Puzzles 10% · Games 25% · Commentary 65%', rank: 42, sources: 'chess.com, lichess',q: 'title:("chess strategy") AND creator:(lasker, edward)', title: 'Chess Strategy', author: 'Edward Lasker', year: '1915', level: 'Beginner', topic: 'Strategy', desc: 'A clear introduction to planning and the endgame.' },
  { src: 'search', key: 'principles-mason', why: 'An old but thorough book on how the pieces work together.', mixEst: 'Puzzles 10% · Games 20% · Commentary 70%', q: 'title:("principles of chess") AND creator:(mason)', title: 'The Principles of Chess in Theory and Practice', author: 'James Mason', year: '1894', level: 'Intermediate', topic: 'Endgames', desc: 'Strong on endings and the elements of play.' },
  { src: 'search', key: 'steinitz-instructor', why: 'The first world champion explains the rules of positional play.', mixEst: 'Puzzles 5% · Games 40% · Commentary 55%', q: 'title:("modern chess instructor") AND creator:(steinitz)', title: 'The Modern Chess Instructor', author: 'Wilhelm Steinitz', year: '1889', level: 'Advanced', topic: 'Strategy', desc: 'The first world champion lays out positional principles.' },
  { src: 'search', key: 'philidor', why: 'The first famous chess book, strong on pawns and rook endings.', mixEst: 'Puzzles 5% · Games 30% · Commentary 65%', q: 'title:(analysis game chess) AND creator:(philidor)', title: 'Analysis of the Game of Chess', author: 'François-André Danican Philidor', year: '1749', level: 'Intermediate', topic: 'Endgames', desc: '"Pawns are the soul of chess." Includes the famous rook endings.' },
  { src: 'search', key: 'kling-horwitz', why: 'A historic set of endgame studies to solve.', mixEst: 'Puzzles 85% · Games 0% · Commentary 15%', q: 'title:("chess studies") AND creator:(horwitz OR kling)', title: 'Chess Studies (Endings)', author: 'Josef Kling and Bernhard Horwitz', year: '1851', level: 'Advanced', topic: 'Endgames', desc: 'One of the first great collections of endgame studies.' },
  { src: 'search', key: 'rinck', why: 'A huge set of endgame studies; the diagrams are enough to follow.', mixEst: 'Puzzles 90% · Games 0% · Commentary 10%', q: 'title:("fins de partie") AND creator:(rinck)', title: '1414 Fins de Partie (French)', author: 'Henri Rinck', year: '1927', level: 'Advanced', topic: 'Endgames', desc: 'A huge collection of endgame studies. Diagrams and moves need little French.' },
  { src: 'search', key: 'troitzky', why: 'Beautiful knight endgame studies by a master composer.', mixEst: 'Puzzles 90% · Games 0% · Commentary 10%', q: 'title:(endspielstudien) AND creator:(troitzky)', title: '500 Endspielstudien (German)', author: 'Alexey Troitzky', year: '1924', level: 'Advanced', topic: 'Endgames', desc: 'Studies by the master of knight endings.' },
  { src: 'search', key: 'berger', why: 'The endgame manual of its time, with many examples.', mixEst: 'Puzzles 20% · Games 5% · Commentary 75%', q: 'title:("theorie und praxis der endspiele") AND creator:(berger)', title: 'Theorie und Praxis der Endspiele (German)', author: 'Johann Berger', year: '1890', level: 'Advanced', topic: 'Endgames', desc: 'The great endgame manual of its time.' },
  { src: 'search', key: 'tarrasch-300', why: 'Games from a great teacher, explained for learners.', mixEst: 'Puzzles 5% · Games 90% · Commentary 5%', q: 'title:(dreihundert schachpartien) AND creator:(tarrasch)', title: 'Dreihundert Schachpartien (German)', author: 'Siegbert Tarrasch', year: '1895', level: 'Advanced', topic: 'Games', desc: "Tarrasch's 300 annotated games." },
  { src: 'search', key: 'meister-schachbretts', why: 'A famous book on how chess ideas developed (German original).', mixEst: 'Puzzles 5% · Games 85% · Commentary 10%', q: 'title:("meister des schachbretts") AND creator:(reti)', title: 'Die Meister des Schachbretts (German)', author: 'Richard Réti', year: '1930', level: 'Intermediate', topic: 'Strategy', desc: 'The German original of "Masters of the Chessboard" (1930). The English translation is from 1932, so it is not public domain in the US yet.' },
  { src: 'search', key: 'staunton-handbook', why: 'The standard English chess book for half a century.', mixEst: 'Puzzles 10% · Games 25% · Commentary 65%', q: 'title:("chess-player\'s handbook" OR "chess player\'s handbook") AND creator:(staunton)', title: "The Chess-Player's Handbook", author: 'Howard Staunton', year: '1847', level: 'Beginner', topic: 'Openings', desc: 'The standard English chess book for half a century.' },
  /* The canon (Nov 7): books that top chess lists name. rank 1 = named by the most lists; sources = which lists. src 'search' = a free Internet Archive copy is looked for; src 'advice' = no free copy, the entry only advises (url = where to look, a Google Books search); Download is not offered, the user adds their own PDF with Add a book. */
  { src: 'search', key: 'reassess', why: 'Teaches you how to find a plan, the most-recommended book for club players.', mixEst: 'Puzzles 15% · Games 25% · Commentary 60%', rank: 1, sources: 'chess.com, lichess, Chessable, Dojo 1200-2000, GM lists, New in Chess', q: 'title:("reassess your chess") AND creator:(silman)', title: 'How to Reassess Your Chess', author: 'Jeremy Silman', year: '1993', level: 'Intermediate', topic: 'Strategy', desc: 'Imbalances: how to read a position, find a plan and choose a move.' },
  { src: 'search', key: 'dvoretsky-endgame', why: 'The endgame book strong players study; clear rules and exercises.', mixEst: 'Puzzles 30% · Games 5% · Commentary 65%', rank: 3, sources: 'chess.com, lichess, Chessable, Dojo 1800+, GM lists, Quality Chess', q: 'title:("endgame manual") AND creator:(dvoretsky)', title: "Dvoretsky's Endgame Manual", author: 'Mark Dvoretsky', year: '2003', level: 'Advanced', topic: 'Endgames', desc: 'The endgame book strong players study: technique, defence and exercises.' },
  { src: 'search', key: 'amateurs-mind', why: 'Shows the mistakes club players make and how to fix them.', mixEst: 'Puzzles 15% · Games 40% · Commentary 45%', rank: 4, sources: 'chess.com, lichess, Chessable, Dojo 1200-2000, GM lists', q: 'title:("amateurs mind") AND creator:(silman)', title: "The Amateur's Mind", author: 'Jeremy Silman', year: '1999', level: 'Intermediate', topic: 'Strategy', desc: 'Typical mistakes of club players, with games and lessons from real students.' },
  { src: 'search', key: 'silman-endgame', why: 'Teaches only the endgame knowledge your rating needs.', mixEst: 'Puzzles 25% · Games 0% · Commentary 75%', rank: 5, sources: 'chess.com, lichess, Chessable, Dojo 1000-2000, GM lists', q: 'title:("complete endgame course") AND creator:(silman)', title: "Silman's Complete Endgame Course", author: 'Jeremy Silman', year: '2007', level: 'All levels', topic: 'Endgames', desc: 'The endgame by rating band: learn only what your level needs.' },
  { src: 'search', key: 'fischer-60', why: 'Fischer explains his own best games clearly and honestly.', mixEst: 'Puzzles 5% · Games 90% · Commentary 5%', rank: 6, sources: 'chess.com, lichess, Chessable, Dojo 1600+, GM lists', q: 'title:("60 memorable games") AND creator:(fischer)', title: 'My 60 Memorable Games', author: 'Bobby Fischer', year: '1969', level: 'Intermediate', topic: 'Games', desc: 'Fischer explains his own best games, clearly and honestly.' },
  { src: 'search', key: 'kotov-think', why: 'Teaches how to calculate without getting lost in variations.', mixEst: 'Puzzles 15% · Games 20% · Commentary 65%', rank: 7, sources: 'chess.com, lichess, Chessable, Dojo 1800+, GM lists', q: 'title:("think like a grandmaster") AND creator:(kotov)', title: 'Think Like a Grandmaster', author: 'Alexander Kotov', year: '1971', level: 'Advanced', topic: 'Strategy', desc: 'How to calculate: candidate moves, the tree of variations and when to stop.' },
  { src: 'search', key: 'logical-chess', why: 'Explains every move of master games, so you can follow the thinking.', mixEst: 'Puzzles 5% · Games 90% · Commentary 5%', rank: 8, sources: 'chess.com, lichess, Chessable, Dojo 800-1600, GM lists', q: 'title:("logical chess") AND creator:(chernev)', title: 'Logical Chess: Move by Move', author: 'Irving Chernev', year: '1957', level: 'Beginner', topic: 'Games', desc: 'Every move of 33 master games explained in plain words.' },
  { src: 'search', key: '100-endgames', why: 'The key endings every player should know, with clear rules.', mixEst: 'Puzzles 30% · Games 0% · Commentary 70%', rank: 9, sources: 'chess.com, lichess, Chessable, Dojo 1400-2000, Quality Chess', q: 'title:("100 endgames you must know")', title: '100 Endgames You Must Know', author: 'Jesus de la Villa', year: '2008', level: 'Intermediate', topic: 'Endgames', desc: 'The key endings to know by heart, with clear rules.' },
  { src: 'search', key: 'kasparov-mgp', why: 'The world champions and their best games, deeply explained by Kasparov.', mixEst: 'Puzzles 5% · Games 85% · Commentary 10%', rank: 10, sources: 'chess.com, lichess, Dojo 1800+, GM lists, New in Chess', q: 'title:("my great predecessors") AND creator:(kasparov)', title: 'My Great Predecessors', author: 'Garry Kasparov', year: '2003', level: 'Advanced', topic: 'Games', desc: 'The world champions and their best games, deeply analysed.' },
  { src: 'search', key: 'tal-life', why: 'An exciting look at attacking chess from the Magician of Riga.', mixEst: 'Puzzles 5% · Games 85% · Commentary 10%', rank: 12, sources: 'chess.com, lichess, Dojo 1600+, GM lists', q: 'title:("life and games of mikhail tal")', title: 'The Life and Games of Mikhail Tal', author: 'Mikhail Tal', year: '1976', level: 'Intermediate', topic: 'Games', desc: 'Tal tells his story and explains his attacking games.' },
  { src: 'search', key: 'yusupov-buildup', why: 'A step-by-step training course with many exercises.', mixEst: 'Puzzles 50% · Games 15% · Commentary 35%', rank: 17, sources: 'chess.com, lichess, Dojo 1000-2200, Quality Chess, New in Chess', q: 'title:("build up your chess") AND creator:(yusupov)', title: 'Build Up Your Chess (series)', author: 'Artur Yusupov', year: '2008', level: 'Beginner', topic: 'Fundamentals', desc: 'A step-by-step training course with many exercises. Volume 1 is The Fundamentals.' },
  { src: 'search', key: 'botvinnik-half', why: 'A champion explains his games and how he prepared.', mixEst: 'Puzzles 5% · Games 90% · Commentary 5%', rank: 23, sources: 'chess.com, lichess, GM lists', q: 'title:("half a century of chess") AND creator:(botvinnik)', title: 'Half a Century of Chess', author: 'Mikhail Botvinnik', year: '1978', level: 'Advanced', topic: 'Games', desc: 'The patriarch of Soviet chess on his games and his method of work.' },
  { src: 'search', key: 'aagaard-positional', why: 'Modern positional play with training positions to solve.', mixEst: 'Puzzles 40% · Games 25% · Commentary 35%', rank: 24, sources: 'chess.com, Dojo 1800+, Quality Chess, New in Chess', q: 'title:("excelling at positional chess") AND creator:(aagaard)', title: 'Excelling at Positional Chess', author: 'Jacob Aagaard', year: '2004', level: 'Advanced', topic: 'Strategy', desc: 'Modern positional play with training positions.' },
  { src: 'search', key: 'averbakh-endings', why: 'A full endgame reference by a Soviet grandmaster.', mixEst: 'Puzzles 20% · Games 5% · Commentary 75%', rank: 25, sources: 'Dojo 1800+, lichess, GM lists', q: 'title:("comprehensive chess endings") AND creator:(averbakh)', title: 'Comprehensive Chess Endings', author: 'Yuri Averbakh', year: '1987', level: 'Advanced', topic: 'Endgames', desc: 'A complete endgame reference by a Soviet grandmaster, by piece type.' },
  { src: 'search', key: 'stean-simple', why: 'Plans and pawn structures explained in simple words.', mixEst: 'Puzzles 10% · Games 40% · Commentary 50%', rank: 26, sources: 'chess.com, lichess, Dojo 800-1400', q: 'title:("simple chess") AND creator:(stean)', title: 'Simple Chess', author: 'Michael Stean', year: '1978', level: 'Beginner', topic: 'Strategy', desc: 'Plans and pawn structures explained simply.' },
  { src: 'advice', key: 'chernev-instructive', why: '62 master games with short notes, each teaching one idea.', mixEst: 'Puzzles 5% · Games 90% · Commentary 5%', rank: 13, sources: 'chess.com, lichess, Dojo 1000-1600, GM lists', url: 'https://www.google.com/search?tbm=bks&q=The+Most+Instructive+Games+of+Chess+Ever+Played+Chernev', title: 'The Most Instructive Games of Chess Ever Played', author: 'Irving Chernev', year: '1965', level: 'Intermediate', topic: 'Games', desc: '62 master games with short, clear notes on one idea each.' },
  { src: 'advice', key: 'shereshevsky-endgame', why: 'Teaches plans in the ending, not only fixed positions.', mixEst: 'Puzzles 15% · Games 20% · Commentary 65%', rank: 14, sources: 'Dojo 1800+, lichess, chess.com, GM lists', url: 'https://www.google.com/search?tbm=bks&q=Endgame+Strategy+Shereshevsky', title: 'Endgame Strategy', author: 'Mikhail Shereshevsky', year: '1985', level: 'Advanced', topic: 'Endgames', desc: 'Plans and ideas in the ending, not only fixed positions.' },
  { src: 'advice', key: 'vukovic-attack', why: 'The standard book on how to attack the king.', mixEst: 'Puzzles 15% · Games 45% · Commentary 40%', rank: 15, sources: 'chess.com, lichess, Dojo 1400-2000, GM lists', url: 'https://www.google.com/search?tbm=bks&q=The+Art+of+Attack+in+Chess+Vukovic', title: 'The Art of Attack in Chess', author: 'Vladimir Vukovic', year: '1965', level: 'Intermediate', topic: 'Strategy', desc: 'How attacks on the king are prepared and carried through.' },
  { src: 'advice', key: 'soltis-pawn', why: 'Shows what each pawn structure means for both sides.', mixEst: 'Puzzles 10% · Games 35% · Commentary 55%', rank: 16, sources: 'chess.com, lichess, Dojo 1400-2000', url: 'https://www.google.com/search?tbm=bks&q=Pawn+Structure+Chess+Soltis', title: 'Pawn Structure Chess', author: 'Andrew Soltis', year: '1976', level: 'Intermediate', topic: 'Strategy', desc: 'What each pawn structure means for the plans of both sides.' },
  { src: 'advice', key: 'reti-masters', why: 'Explains the hypermodern ideas through the masters games.', mixEst: 'Puzzles 5% · Games 85% · Commentary 10%', rank: 19, sources: 'chess.com, lichess, GM lists', url: 'https://www.google.com/search?tbm=bks&q=Masters+of+the+Chessboard+Reti', title: 'Masters of the Chessboard', author: 'Richard Reti', year: '1932', level: 'Intermediate', topic: 'Strategy', desc: 'The hypermodern ideas explained through the games of the masters.' },
  { src: 'advice', key: 'polgar-5334', why: 'The biggest puzzle collection; it builds pattern knowledge fast.', mixEst: 'Puzzles 95% · Games 5% · Commentary 0%', rank: 20, sources: 'chess.com, lichess, Chessable, Dojo 800-1600', url: 'https://www.google.com/search?tbm=bks&q=Chess+5334+Problems+Combinations+and+Games+Polgar', title: 'Chess: 5334 Problems, Combinations and Games', author: 'Laszlo Polgar', year: '1994', level: 'Beginner', topic: 'Problems', desc: 'A huge puzzle book sorted by mate type and number of moves.' },
  { src: 'advice', key: 'woodpecker', why: 'A tactics training plan: repeat the same puzzles until they are fast.', mixEst: 'Puzzles 70% · Games 0% · Commentary 30%', rank: 21, sources: 'chess.com, Chessable, Dojo 1400-2200', url: 'https://www.google.com/search?tbm=bks&q=The+Woodpecker+Method+Smith+Tikkanen', title: 'The Woodpecker Method', author: 'Axel Smith and Hans Tikkanen', year: '2018', level: 'Intermediate', topic: 'Problems', desc: 'A tactics training plan: solve the same set again and again, faster each time.' },
  { src: 'advice', key: 'seirawan-winning', why: 'A friendly start from a grandmaster: tactics, strategy and endings.', mixEst: 'Puzzles 25% · Games 15% · Commentary 60%', rank: 27, sources: 'chess.com, lichess, Dojo 800-1400', url: 'https://www.google.com/search?tbm=bks&q=Play+Winning+Chess+Seirawan', title: 'Play Winning Chess', author: 'Yasser Seirawan', year: '1990', level: 'Beginner', topic: 'Fundamentals', desc: 'A friendly start by a grandmaster: tactics, strategy and the endgame.' },
  { src: 'advice', key: 'fine-endings', why: 'The classic endgame reference of its time.', mixEst: 'Puzzles 15% · Games 0% · Commentary 85%', rank: 28, sources: 'chess.com, lichess, Dojo 1200-1800', url: 'https://www.google.com/search?tbm=bks&q=Basic+Chess+Endings+Fine', title: 'Basic Chess Endings', author: 'Reuben Fine', year: '1941', level: 'Intermediate', topic: 'Endgames', desc: 'The classic endgame reference of its time.' },
  { src: 'advice', key: 'fine-openings', why: 'Teaches why openings are played, not move lists to memorise.', mixEst: 'Puzzles 5% · Games 40% · Commentary 55%', rank: 29, sources: 'chess.com, lichess, Dojo 800-1400', url: 'https://www.google.com/search?tbm=bks&q=The+Ideas+Behind+the+Chess+Openings+Fine', title: 'The Ideas Behind the Chess Openings', author: 'Reuben Fine', year: '1943', level: 'Beginner', topic: 'Openings', desc: 'Why the openings are played, not move lists to memorise.' },
  { src: 'advice', key: 'nunn-move-by-move', why: 'Sixteen games explained move by move by a grandmaster.', mixEst: 'Puzzles 5% · Games 90% · Commentary 5%', rank: 30, sources: 'chess.com, lichess, Dojo 1200-1800', url: 'https://www.google.com/search?tbm=bks&q=Understanding+Chess+Move+by+Move+Nunn', title: 'Understanding Chess Move by Move', author: 'John Nunn', year: '2001', level: 'Intermediate', topic: 'Games', desc: 'Sixteen games explained move by move by a grandmaster.' },
  { src: 'advice', key: 'reinfeld-1001', why: 'Pure checkmate practice that builds pattern recognition.', mixEst: 'Puzzles 95% · Games 0% · Commentary 5%', rank: 31, sources: 'chess.com, lichess, Dojo 600-1200', url: 'https://www.google.com/search?tbm=bks&q=1001+Brilliant+Ways+to+Checkmate+Reinfeld', title: '1001 Brilliant Ways to Checkmate', author: 'Fred Reinfeld', year: '1955', level: 'Beginner', topic: 'Problems', desc: 'Mate-in-one to mate-in-three puzzles for pattern practice.' },
  { src: 'advice', key: 'bain-tactics', why: 'Teaches the basic tactical motifs with graded exercises.', mixEst: 'Puzzles 55% · Games 0% · Commentary 45%', rank: 32, sources: 'chess.com, lichess, Dojo 800-1400', url: 'https://www.google.com/search?tbm=bks&q=Chess+Tactics+for+Students+Bain', title: 'Chess Tactics for Students', author: 'John Bain', year: '1994', level: 'Beginner', topic: 'Problems', desc: 'The basic tactical motifs with graded exercises.' },
  { src: 'advice', key: 'bronstein-zurich', why: 'Often called the best tournament book ever written.', mixEst: 'Puzzles 5% · Games 90% · Commentary 5%', rank: 33, sources: 'chess.com, lichess, Dojo 1800+, GM lists', url: 'https://www.google.com/search?tbm=bks&q=Zurich+International+Chess+Tournament+1953+Bronstein', title: 'Zurich International Chess Tournament 1953', author: 'David Bronstein', year: '1956', level: 'Advanced', topic: 'Games', desc: 'The tournament book many call the best ever written.' },
  { src: 'advice', key: 'euwe-judgment', why: 'A world champion shows how to judge a position and plan.', mixEst: 'Puzzles 10% · Games 40% · Commentary 50%', rank: 34, sources: 'lichess, GM lists', url: 'https://www.google.com/search?tbm=bks&q=Judgment+and+Planning+in+Chess+Euwe', title: 'Judgment and Planning in Chess', author: 'Max Euwe', year: '1953', level: 'Intermediate', topic: 'Strategy', desc: 'A world champion on how to judge a position and plan.' },
  { src: 'advice', key: 'euwe-middlegame', why: 'A thorough middlegame course in two books.', mixEst: 'Puzzles 10% · Games 30% · Commentary 60%', rank: 35, sources: 'lichess, GM lists', url: 'https://www.google.com/search?tbm=bks&q=The+Middle+Game+Euwe+Kramer', title: 'The Middle Game', author: 'Max Euwe and Walter Meiden', year: '1964', level: 'Advanced', topic: 'Strategy', desc: 'A thorough middlegame course in two books.' },
  { src: 'advice', key: 'pachman-strategy', why: 'Strategy ideas in a clear, step-by-step order.', mixEst: 'Puzzles 10% · Games 40% · Commentary 50%', rank: 36, sources: 'lichess, GM lists', url: 'https://www.google.com/search?tbm=bks&q=Modern+Chess+Strategy+Pachman', title: 'Modern Chess Strategy', author: 'Ludek Pachman', year: '1963', level: 'Intermediate', topic: 'Strategy', desc: 'Strategy ideas in a clear, step-by-step order.' },
  { src: 'advice', key: 'pandolfini-endgame', why: 'Essential endings taught with short examples and quizzes.', mixEst: 'Puzzles 30% · Games 0% · Commentary 70%', rank: 37, sources: 'chess.com, lichess', url: 'https://www.google.com/search?tbm=bks&q=Pandolfini%27s+Endgame+Course', title: "Pandolfini's Endgame Course", author: 'Bruce Pandolfini', year: '1988', level: 'Intermediate', topic: 'Endgames', desc: 'Essential endings taught with short examples and quizzes.' },
  { src: 'advice', key: 'chernev-capablanca-endings', why: 'Capablanca endings explained move by move; very clear.', mixEst: 'Puzzles 5% · Games 80% · Commentary 15%', rank: 38, sources: 'chess.com, Dojo 1400-1800', url: 'https://www.google.com/search?tbm=bks&q=Capablanca%27s+Best+Chess+Endings+Chernev', title: "Capablanca's Best Chess Endings", author: 'Irving Chernev', year: '1978', level: 'Intermediate', topic: 'Endgames', desc: '60 endings by Capablanca, explained move by move.' },
  { src: 'advice', key: 'nimzowitsch-praxis', why: 'Shows the ideas of My System in his own games.', mixEst: 'Puzzles 5% · Games 70% · Commentary 25%', rank: 39, sources: 'lichess, GM lists', url: 'https://www.google.com/search?tbm=bks&q=Chess+Praxis+Nimzowitsch', title: 'Chess Praxis', author: 'Aron Nimzowitsch', year: '1929', level: 'Advanced', topic: 'Games', desc: 'The sequel to My System: the ideas shown in his own games.' },
  { src: 'advice', key: 'rowson-sins', why: 'Explains the thinking errors that lose games.', mixEst: 'Puzzles 5% · Games 40% · Commentary 55%', rank: 44, sources: 'chess.com, lichess, Dojo 1400-2000, Quality Chess', url: 'https://www.google.com/search?tbm=bks&q=The+Seven+Deadly+Chess+Sins+Rowson', title: 'The Seven Deadly Chess Sins', author: 'Jonathan Rowson', year: '2000', level: 'Intermediate', topic: 'Strategy', desc: 'The thinking errors that lose games, and how to avoid them.' },
  { src: 'advice', key: 'heisman-tactics', why: 'Teaches basic tactics the way a coach would.', mixEst: 'Puzzles 40% · Games 0% · Commentary 60%', rank: 45, sources: 'chess.com, Dojo 800-1400', url: 'https://www.google.com/search?tbm=bks&q=Back+to+Basics+Tactics+Heisman', title: 'Back to Basics: Tactics', author: 'Dan Heisman', year: '2010', level: 'Beginner', topic: 'Problems', desc: 'Basic tactics taught the way a coach would.' },
  { src: 'advice', key: 'webb-tigers', why: 'Practical, funny advice on how to beat players of your own level.', mixEst: 'Puzzles 5% · Games 25% · Commentary 70%', rank: 46, sources: 'chess.com, Dojo 1200-1600', url: 'https://www.google.com/search?tbm=bks&q=Chess+for+Tigers+Simon+Webb', title: 'Chess for Tigers', author: 'Simon Webb', year: '1978', level: 'Intermediate', topic: 'Strategy', desc: 'Practical, funny advice on how to beat players of your own level.' },
  { src: 'advice', key: 'dvoretsky-school', why: 'Training lessons for strong players, with exercises.', mixEst: 'Puzzles 40% · Games 20% · Commentary 40%', rank: 47, sources: 'chess.com, Dojo 2000+, Quality Chess', url: 'https://www.google.com/search?tbm=bks&q=School+of+Future+Champions+Dvoretsky', title: 'School of Future Champions', author: 'Mark Dvoretsky', year: '2006', level: 'Advanced', topic: 'Strategy', desc: 'Dvoretsky\'s training lessons for strong young players.' },
  { src: 'advice', key: 'mueller-pawn-endings', why: 'Explains pawn endings from the basics to deep studies.', mixEst: 'Puzzles 30% · Games 0% · Commentary 70%', rank: 48, sources: 'Dojo 1800+, lichess, Quality Chess', url: 'https://www.google.com/search?tbm=bks&q=Secrets+of+Pawn+Endings+Mueller+Lamprecht', title: 'Secrets of Pawn Endings', author: 'Karsten Mueller and Frank Lamprecht', year: '2000', level: 'Advanced', topic: 'Endgames', desc: 'Pawn endings explained from the basics to deep studies.' }
];

const decode = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ');
/* the download that is running now (one at a time): { id, title, since, got, total, ctl, cancelled }. A request that stops sending data for STALL ms is dropped, and a lock older than OLD is ignored, so one stuck download can never block the rest. */
let cur = null;
const STALL = () => +process.env.GETBOOKS_STALL_MS || 30000, OLD = 25 * 60e3;
const get = async (u, bin, max) => {
  if (cur && cur.cancelled) throw new Error('Cancelled.');
  const ctl = new AbortController(); if (cur) cur.ctl = ctl; let timer = null, stalled = false;
  const bump = () => { clearTimeout(timer); timer = setTimeout(() => { stalled = true; ctl.abort(); }, STALL()); };
  const fail = e => { if (cur && cur.cancelled) return new Error('Cancelled.'); if (stalled) return new Error('The site stopped sending data. Try again later.'); return e; };
  try {
    bump(); const r = await fetch(u, { signal: AbortSignal.any([ctl.signal, AbortSignal.timeout(1200000)]), headers: { 'User-Agent': 'ChessApp/1.0 (personal book reader)' } });
    if (!r.ok) throw new Error(r.status + ' ' + u);
    if (bin && cur) { cur.total = +r.headers.get('content-length') || 0; cur.got = 0; }
    const parts = []; let n = 0;
    for await (const c of r.body) {
      bump(); parts.push(c); n += c.length; if (bin && cur) cur.got = n;
      if (bin && max && n > max) throw new Error('That file is too big (over ' + Math.round(max / 1e6) + ' MB).');
    }
    const b = Buffer.concat(parts); return bin ? b : b.toString('utf8');
  } catch (e) { throw fail(e); } finally { clearTimeout(timer); }
};
const status = () => { if (cur && Date.now() - cur.since > OLD) cur = null; return cur ? { busy: true, id: cur.id, title: cur.title || '', got: cur.got, total: cur.total, since: cur.since } : { busy: false }; };
const cancel = () => { if (!status().busy) return false; cur.cancelled = true; try { cur.ctl && cur.ctl.abort(); } catch (e) { } return true; };
const readIdx = () => { try { const j = JSON.parse(fs.readFileSync(IDX, 'utf8')); return Array.isArray(j) ? j : []; } catch (e) { return []; } };
/* Windows: <>:"/\|?* cannot be in a file name (a colon even hid "The amateur's mind: ..." in an NTFS stream and left a 0-byte book) */
const safeName = n => String(n).replace(/\s*:\s*/g, ' - ').replace(/[<>"/\\|?*\x00-\x1f]/g, '-');
/* a download whose file is plainly another book (Archive items are often mislabelled: "Practical Chess Exercises" holding "Mastering the End Game Volume 1.pdf") -> the file's own title, else null.
   Plainly = the file name reads as a title (spaces, 2+ plain words) and shares no plain word with the listed title. */
const titleWords = s => new Set(String(s).toLowerCase().split(/[\s,.;:!?()\[\]&'\u2019"\-\u2013\u2014_\/]+/).filter(w => /^[a-z]{4,14}$/.test(w) && !/^(chess|chessbook|book|books|from|with|edition|volume|part)$/.test(w)));
function fileTitle(b) { const f = path.basename(String(b.path || b.file || '')).replace(/\.[^.]+$/, '').replace(/_+/g, ' ').replace(/\s+/g, ' ').trim(), fw = titleWords(f); if (!/\s/.test(f) || fw.size < 2) return null; const tw = titleWords(b.title); for (const w of fw) if (tw.has(w)) return null; return f; }
const addIdx = e => { const idx = readIdx().filter(b => b.id !== e.id); idx.push(e); fs.mkdirSync(BOOKS, { recursive: true }); fs.writeFileSync(IDX, JSON.stringify(idx, null, 1)); };
const idOf = it => it.src === 'advice' ? 'adv-' + it.key : it.src === 'search' ? 'key-' + it.key : it.src === 'archive' ? 'ia-' + it.id : 'pg-' + it.num;
const have = it => { if (it.src === 'search' || it.src === 'advice') return readIdx().some(b => b.catalogKey === it.key && fs.existsSync(path.join(BOOKS, b.id))); const id = idOf(it); return readIdx().some(b => b.id === id) && fs.existsSync(path.join(BOOKS, id)); };
const catalog = () => CATALOG.map(c => Object.assign({}, c, { id: idOf(c), have: have(c) }));

/* a Gutenberg or Internet Archive address (or just a Gutenberg number) -> what to download, or null if it is some other site */
function parseLink(s) {
  s = String(s || '').trim(); let m; if ((m = /^(\d{1,6})$/.exec(s))) return { src: 'gutenberg', num: m[1] };
  let u; try { u = new URL(s); } catch (e) { return null; }
  const h = u.hostname.toLowerCase().replace(/^(www|m)\./, '');
  if (h === 'gutenberg.org') { m = /\/(?:ebooks|files|cache\/epub|etext)\/(\d+)/.exec(u.pathname); return m ? { src: 'gutenberg', num: m[1] } : null; }
  if (h === 'archive.org') { m = /^\/(?:details|download|stream)\/([A-Za-z0-9._\-]+)/.exec(u.pathname); return m ? { src: 'archive', id: m[1] } : null; }
  return null;
}

async function gutenberg(n, log) {
  const id = 'pg-' + n, dir = path.join(BOOKS, id), meta = CATALOG.find(c => c.num === n) || {};
  let html, root;
  for (const [page, base] of [[`${GBASE()}/cache/epub/${n}/pg${n}-images.html`, `${GBASE()}/cache/epub/${n}/`], [`${GBASE()}/files/${n}/${n}-h/${n}-h.htm`, `${GBASE()}/files/${n}/${n}-h/`]]) {
    try { html = await get(page); root = base; break; } catch (e) { log && log('  ' + e.message); }
  }
  if (!html) throw new Error('Could not download that book (check the number and your internet connection).');
  fs.mkdirSync(dir, { recursive: true });
  const imgs = [...new Set([...html.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)].map(m => m[1]).filter(s => !/^(https?:|data:|\/)/i.test(s)))];
  let got = 0;
  for (const rel of imgs) {
    const clean = decodeURIComponent(rel.split('?')[0]), f = path.normalize(path.join(dir, clean)); if (path.relative(dir, f).startsWith('..')) continue;
    try { const b = await get(root + rel, true, 20e6); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, b); got++; } catch (e) { log && log('  image failed: ' + rel); }
  }
  fs.writeFileSync(path.join(dir, 'index.html'), html);
  let title = meta.title || 'Gutenberg book ' + n, author = meta.author || '';
  if (!meta.title) { const t = /<title>([\s\S]*?)<\/title>/i.exec(html); if (t) { const s = decode(t[1]).replace(/\s+/g, ' ').trim(), m = /(?:The )?Project Gutenberg eBook of (.*?)(?:,)? by (.*)$/i.exec(s); if (m) { title = m[1].trim(); author = m[2].trim(); } else title = s.replace(/^.*?eBook of /i, ''); } }
  addIdx({ id, title, author, topic: meta.topic || 'Classics', level: meta.level || 'All levels', desc: meta.desc || 'From Project Gutenberg (public domain).', file: 'index.html', source: 'gutenberg', num: n });
  return { id, title, author, images: got };
}

/* a hand-picked Internet Archive book: search for it and take the most downloaded free copy that has a PDF or text file */
const FREE = ' AND mediatype:(texts) AND NOT collection:(inlibrary OR printdisabled OR lendinglibrary)';
async function findArchive(c) {
  const u = `${ABASE()}/advancedsearch.php?q=${encodeURIComponent('(' + c.q + ')' + FREE)}&fl[]=identifier&fl[]=title&rows=8&page=1&output=json&sort[]=downloads+desc`;
  const docs = (JSON.parse(await get(u)).response || {}).docs || [];
  if (!docs.length) throw new Error('No free copy of "' + c.title + '" was found on the Internet Archive.');
  return docs.map(d => d.identifier);
}
/* ---------- several books in one result: Archive file list / web page -> [{ key, title, base, files: [{ name, fmt, size }] }] ---------- */
const FMT_ORDER = ['PDF', 'EPUB', 'TXT'], bookSlug = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'book';
/* "Surname, Title" (short first part) -> author + title; otherwise the whole name is the title and the item's creator is the author */
const splitTitle = (base, creator) => { const m = /^([^,]{2,30}),\s*(\S.*)$/.exec(String(base || '').trim()); return m && m[1].trim().split(/\s+/).length <= 3 ? { title: m[2].trim(), author: m[1].trim() } : { title: String(base || '').trim(), author: creator || '' }; };
function groupArchive(files) {
  const by = new Map();
  for (const f of files || []) {
    const m = /^(.*?)(_text\.pdf|_djvu\.txt|\.pdf|\.epub)$/i.exec(path.basename(String(f.name || ''))); if (!m) continue;
    const s = m[2].toLowerCase(), fmt = s === '.epub' ? 'EPUB' : s === '_djvu.txt' ? 'TXT' : 'PDF', rank = s === '_text.pdf' ? 1 : 0;
    if (!by.has(m[1])) by.set(m[1], []); by.get(m[1]).push({ name: f.name, fmt, size: +f.size || 0, rank });
  }
  return [...by].map(([base, fs0]) => {
    const real = fs0.filter(f => f.fmt !== 'TXT' && f.rank === 0), use = real.length ? real : fs0.filter(f => f.fmt === 'PDF').length ? fs0.filter(f => f.fmt === 'PDF') : fs0;
    return { key: bookSlug(base), title: base, base, files: use.sort((a, b) => FMT_ORDER.indexOf(a.fmt) - FMT_ORDER.indexOf(b.fmt)).map(f => ({ name: f.name, fmt: f.fmt, size: f.size })) };
  });
}
/* every linked .pdf/.epub on a page is a book (a PDF and EPUB with the same address minus the ending are one book) */
function webBooks(html, pageUrl) {
  const by = new Map(), re = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi; let m;
  while ((m = re.exec(html))) {
    let u = null; try { u = webUrl(new URL(attr(m[1], 'href'), pageUrl).href); } catch (e) { } const e = u && /\.(pdf|epub)$/i.exec(new URL(u).pathname); if (!e) continue;
    const fmt = e[1].toUpperCase(), k = u.replace(/\.(pdf|epub)$/i, ''); u = new URL(u); u.hash = ''; if (!by.has(k)) by.set(k, { key: bookSlug(slugTitle(k)), title: '', files: [] });
    const b = by.get(k); if (!b.files.some(f => f.fmt === fmt)) b.files.push({ name: u.href, fmt, size: 0 }); b.title = b.title || txt(m[2]) || attr(m[1], 'title');
  }
  return [...by.values()].map(b => Object.assign(b, { title: b.title.slice(0, 200) || slugTitle(b.files[0].name.replace(/\.(pdf|epub)$/i, '')), files: b.files.sort((a, c) => FMT_ORDER.indexOf(a.fmt) - FMT_ORDER.indexOf(c.fmt)) }));
}
/* GET /api/getbooks/files: { archive: id } or { web: page url } -> { books: [{ key, title, files, have }] } */
async function listBooks(req) {
  req = req || {};
  if (req.archive) {
    const aid = String(req.archive).replace(/[^A-Za-z0-9._\-]/g, ''), meta = JSON.parse(await peek(`${ABASE()}/metadata/${encodeURIComponent(aid)}`, 30000)), books = groupArchive(meta.files || []), old = readIdx().find(b => b.id === 'ia-' + aid);
    return { books: books.map(b => Object.assign(b, { have: exists('ia-' + aid + '-' + b.key) || (!!old && exists(old.id) && b.files.some(f => path.basename(f.name) === old.file)) })) };
  }
  const u = webUrl(req.web); if (!u) throw new Error('That address cannot be read.');
  const direct = /\.(pdf|epub)$/i.test(new URL(u).pathname), html = direct ? '' : await peek(u, 30000);
  let books = direct ? webBooks('<a href="' + u + '">' + slugTitle(u) + '</a>', u) : webBooks(html, u);
  if (!direct && !books.length) books = await deepBooks(html, u);   // no file link on the page: follow its download links
  return { books: books.map(b => Object.assign(b, { have: b.files.some(f => exists(webId(f.name))) })) };
}
async function archive(aid, log, meta0, pref, file) {
  let id = 'ia-' + aid; const dir0 = () => path.join(BOOKS, id); if (cur) cur.id = id;
  const meta = JSON.parse(await get(`${ABASE()}/metadata/${encodeURIComponent(aid)}`)), files = meta.files || [], m = meta.metadata || {}, one = v => Array.isArray(v) ? v[0] : v;
  let pick = (pref === 'epub' && files.find(f => /\.epub$/i.test(f.name))) || files.find(f => /\.pdf$/i.test(f.name) && !/_text\.pdf$/i.test(f.name)) || files.find(f => /\.pdf$/i.test(f.name)) || files.find(f => /_djvu\.txt$/i.test(f.name)), own = null;
  if (file) {   // one chosen book out of several in the item: its own folder, title and author
    const g = groupArchive(files).find(b => b.files.some(f => f.name === file)); if (!g) throw new Error('That book is not in this Internet Archive item.');
    pick = g.files.find(f => pref === 'epub' && f.fmt === 'EPUB') || g.files[0]; id = 'ia-' + aid + '-' + g.key; if (cur) cur.id = id; own = splitTitle(g.base, String(one(m.creator) || ''));
  }
  if (!pick) throw new Error('No PDF or text file found for that Internet Archive item.');
  const dir = dir0(), name = safeName(path.basename(pick.name)), buf = await get(`${ABASE()}/download/${encodeURIComponent(aid)}/${encodeURIComponent(pick.name)}`, true, 250e6);
  if (own && /\.(pdf|epub)$/i.test(name) && !kindOf(buf)) throw new Error('The site did not send a book file.');
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, name), buf);
  const title = own ? own.title : String(one(m.title) || aid), author = own ? own.author : String(one(m.creator) || '');
  const k = meta0 || {}; addIdx({ id, title: k.title || title, author: k.author || author, topic: k.topic || 'Classics', level: k.level || 'All levels', desc: k.desc || 'From the Internet Archive. Make sure it is public domain where you live.', file: name, source: 'archive', archiveId: aid, catalogKey: k.key || undefined, year: k.year || undefined });
  return { id, title: k.title || title, author: k.author || author, images: 0 };
}

/* ---------- the big list: every chess book on Gutenberg, plus Internet Archive chess books from 1930 or earlier (public domain in the US) ---------- */
const CACHE = path.join(process.env.CHESSAPP_DATA || path.join(__dirname, '..', 'data'), 'book-catalog.json'), WEEK = 7 * 864e5;
/* reads one CSV file (quotes, commas and line breaks inside quotes) row by row */
function csvRows(text, onRow) {
  let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; continue; }
    if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; } else if (c === '\n') { row.push(f.replace(/\r$/, '')); onRow(row); row = []; f = ''; } else f += c;
  }
  if (f || row.length) { row.push(f); onRow(row); }
}
async function more(force) {
  if (!force) { try { const c = JSON.parse(fs.readFileSync(CACHE, 'utf8')); if (Date.now() - c.at < WEEK && c.items && c.items.length) return c; } catch (e) { } }
  const items = [], notes = [];
  try {
    const csv = await get(`${GBASE()}/cache/epub/feeds/pg_catalog.csv`); let head = null;
    csvRows(csv, r => {
      if (!head) { head = r.map(x => x.trim().toLowerCase()); return; } const v = k => r[head.indexOf(k)] || '';
      const about = v('subjects') + ' ' + v('bookshelves') + ' ' + v('title'); if (!/\b(chess|schach|[ée]checs|ajedrez|scacchi)\b/i.test(about) || /^\s*(checkers|draughts)\b/i.test(v('title'))) return; if (v('type') && v('type') !== 'Text') return;
      const num = v('text#').trim(); if (!/^\d+$/.test(num)) return;
      items.push({ src: 'gutenberg', num, title: v('title').replace(/\s+/g, ' ').trim(), author: v('authors').replace(/,\s*\d{3,4}\??-\d{0,4}\??/g, '').replace(/\s+/g, ' ').trim(), lang: v('language'), year: '' });
    });
  } catch (e) { notes.push('Gutenberg list: ' + e.message); }
  try {
    const q = '(subject:(chess OR schach OR echecs OR "échecs" OR ajedrez OR scacchi) OR title:(chess OR schach OR echecs OR "échecs" OR ajedrez OR scacchi OR endgame OR endspiel OR endspiele)) AND mediatype:(texts) AND date:[1600-01-01 TO 1930-12-31] AND NOT collection:(inlibrary OR printdisabled OR lendinglibrary)';
    const u = `${ABASE()}/advancedsearch.php?q=${encodeURIComponent(q)}&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=date&fl[]=language&rows=4000&page=1&output=json&sort[]=downloads+desc`;
    const j = JSON.parse(await get(u)), one = v => Array.isArray(v) ? v.join(', ') : (v || '');
    for (const d of (j.response && j.response.docs) || []) {
      const lang = one(d.language); if (/checkers|draughts/i.test(one(d.title))) continue;
      items.push({ src: 'archive', id: d.identifier, title: one(d.title).replace(/\s+/g, ' ').trim(), author: one(d.creator), lang: (lang || '').slice(0, 12), year: String(d.date || '').slice(0, 4) });
    }
  } catch (e) { notes.push('Internet Archive list: ' + e.message); }
  const out = { at: Date.now(), items, notes };
  if (items.length) { try { fs.mkdirSync(path.dirname(CACHE), { recursive: true }); fs.writeFileSync(CACHE, JSON.stringify(out)); } catch (e) { } }
  return out;
}
/* the big list with "already on your shelf" marks */
async function moreList(force) {
  const c = await more(force), have = new Set(readIdx().map(b => b.id).filter(id => fs.existsSync(path.join(BOOKS, id))));
  return { at: c.at, notes: c.notes || [], items: c.items.map(x => Object.assign({}, x, { bid: idOf(x), have: have.has(idOf(x)) })) };
}

/* "Search the Internet Archive" tab: live search of archive.org texts about chess. Free copies can be downloaded; borrowable ones (lending library) only open on archive.org.
   words = what was typed (empty = browse), page = 1.., opt.freeOnly hides the borrowable ones. -> { total, items: [{ id, title, author, year, free, url }] } */
const BORROW = /^(inlibrary|printdisabled|lendinglibrary)$/i;
async function searchArchive(words, page, opt) {
  const w = String(words || '').replace(/[^\p{L}\p{N}\s'.\-]/gu, ' ').replace(/\b(AND|OR|NOT|TO)\b/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100);
  const pg = Math.max(1, Math.floor(+page) || 1), one = v => Array.isArray(v) ? v.join(', ') : (v || '');
  const q = 'subject:(chess) AND mediatype:(texts)' + (w ? ' AND (title:(' + w + ') OR creator:(' + w + '))' : '') + (opt && opt.freeOnly ? ' AND NOT collection:(inlibrary OR printdisabled OR lendinglibrary)' : '');
  const u = `${ABASE()}/advancedsearch.php?q=${encodeURIComponent(q)}&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=date&fl[]=collection&fl[]=subject&rows=40&page=${pg}&output=json&sort[]=downloads+desc`;
  const r = JSON.parse(await get(u)).response || {}, items = [];
  for (const d of r.docs || []) {
    if (!d || !d.identifier) continue;
    const cols = [].concat(d.collection || []);
    items.push({ id: String(d.identifier), title: one(d.title).replace(/\s+/g, ' ').trim() || String(d.identifier), author: one(d.creator), year: String(d.date || '').slice(0, 4), about: [].concat(d.subject || []).join(' '), free: !cols.some(c => BORROW.test(c)), have: fs.existsSync(path.join(BOOKS, 'ia-' + d.identifier)), url: 'https://archive.org/details/' + encodeURIComponent(d.identifier) });
  }
  return { total: +r.numFound || items.length, items, raw: (r.docs || []).length };
}

/* ---------- one search, many sites -> { items: [{ src, site, title, author, year, free, have, url, dl }], notes }. dl = what to send to download(); no dl = listed only (open on the site) ---------- */
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';
const peek = async (u, ms) => { const r = await fetch(u, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(ms || 12000) }); if (!r.ok) throw new Error(r.status === 429 ? 'too many searches today' : 'HTTP ' + r.status); return r.text(); };
const base = (k, d) => (process.env[k] || d).replace(/\/$/, '');
const WS = () => base('WIKISOURCE_BASE', 'https://en.wikisource.org'), WSX = () => base('WSEXPORT_BASE', 'https://ws-export.wmcloud.org'), OL = () => base('OPENLIBRARY_BASE', 'https://openlibrary.org'), GB = () => base('GBOOKS_BASE', 'https://www.googleapis.com'), DDG = () => base('DDG_BASE', 'https://html.duckduckgo.com'), LOC = () => base('LOC_BASE', 'https://www.loc.gov'), CPL = () => base('CPL_BASE', 'https://cplorg.contentdm.oclc.org'), COMMONS = () => base('COMMONS_BASE', 'https://commons.wikimedia.org');
const exists = id => fs.existsSync(path.join(BOOKS, id));
const wsId = t => 'ws-' + String(t).replace(/[^A-Za-z0-9]+/g, '_').slice(0, 80);
// sites with no search an app may use (they block bots): found through DuckDuckGo limited to these sites; listed only, never downloaded here
// to add a site later: one line here. Scribd, academia.edu, Issuu, ResearchGate dropped Nov 2 (Leif: need an account). Searched in groups of DDG_GROUP sites per query.
const LISTED = [['pdfcoffee.com', 'pdfcoffee'], ['pdfdrive.com', 'PDF Drive'], ['hathitrust.org', 'HathiTrust'],
  ['gallica.bnf.fr', 'Gallica'], ['europeana.eu', 'Europeana'], ['dp.la', 'DPLA'], ['bdh-rd.bne.es', 'Biblioteca Nacional de España'], ['digitale-sammlungen.de', 'Digitale Sammlungen'], ['wikibooks.org', 'Wikibooks'],
  ['yumpu.com', 'Yumpu'],
  ['qualitychess.co.uk', 'Quality Chess (samples)'], ['newinchess.com', 'New In Chess (samples)'], ['thinkerspublishing.com', 'Thinkers Publishing (samples)'], ['russell-enterprises.com', 'Russell Enterprises (samples)'], ['chessarch.com', 'Chess Archaeology'],
  // other countries' libraries and short-copyright archives: books that are not on Internet Archive / Gutenberg
  ['fadedpage.com', 'Faded Page'], ['gutenberg.ca', 'Project Gutenberg Canada'], ['gutenberg.net.au', 'Project Gutenberg Australia'], ['polona.pl', 'Polona'], ['delpher.nl', 'Delpher'], ['e-rara.ch', 'e-rara'],
  ['onb.ac.at', 'Austrian National Library'], ['staatsbibliothek-berlin.de', 'Berlin State Library'], ['internetculturale.it', 'Internet Culturale'], ['ndk.cz', 'Czech Digital Library'],
  ['hungaricana.hu', 'Hungaricana'], ['finna.fi', 'Finna'], ['cervantesvirtual.com', 'Biblioteca Virtual Cervantes'], ['rusneb.ru', 'Russian National Electronic Library']];
/* "Other languages too": the word for chess in other languages, asked in one extra query per site group; a title with one of them gets its language */
const LANG_WORDS = [['de', 'schach'], ['fr', 'échecs'], ['es', 'ajedrez'], ['it', 'scacchi'], ['ru', 'шахматы'], ['pl', 'szachy'], ['nl', 'schaak'], ['pt', 'xadrez'], ['cs', 'šachy'], ['hu', 'sakk']];
const LANG_RE = [['de', /schach/i], ['fr', /[ée]checs?\b/i], ['es', /ajedrez/i], ['it', /scacch/i], ['ru', /шахмат/i], ['pl', /szach/i], ['nl', /schaak/i], ['pt', /xadrez/i], ['cs', /šach/i], ['hu', /\bsakk/i]];
const langOf = c => (LANG_RE.find(([, r]) => r.test(c.title + ' ' + (c.about || ''))) || [''])[0];
const DDG_GROUP = 5;
// sites that show books in a viewer or behind a login: listed only, never an in-app Download
const NOFILE = /(^|\.)(scribd\.com|academia\.edu|pdfcoffee\.com|pdfdrive\.com|issuu\.com|yumpu\.com|researchgate\.net)$/;
// sites that need an account to read or download a book (shown on "Search in your browser")
const LOGIN = /(^|\.)(scribd\.com|academia\.edu|issuu\.com|researchgate\.net)$/;
/* how a result can be had: free (in-app Download), login, view (read on the site, no file), site (open on the site, may need login) */
const accessOf = c => { if (c.dl) return 'free'; if (c.src === 'archive') return 'login'; let h = ''; try { h = new URL(c.url).hostname; } catch (e) { } return LOGIN.test(h) ? 'login' : NOFILE.test(h) ? 'view' : 'site'; };
const webId = u => 'web-' + require('crypto').createHash('sha1').update(u).digest('hex').slice(0, 12);
/* what the user typed under Extra sites -> [host, host] (path dropped: DuckDuckGo site: matches hosts) */
const siteOf = v => { try { const u = new URL(/^https?:\/\//i.test(v) ? v : 'https://' + v), h = (process.env.GETBOOKS_ALLOW_LOCAL ? u.host : u.hostname).replace(/^www\./, '').toLowerCase(); return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(h) || (process.env.GETBOOKS_ALLOW_LOCAL && /^[a-z0-9.-]+(:\d+)?$/.test(h)) ? [h, h] : null; } catch (e) { return null; } };
function parseDdg(html, extra) {
  const sites = LISTED.concat(extra || []);
  const out = [], re = /class="result__a" href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g; let m;
  while ((m = re.exec(html))) {
    let u = decode(m[1]); const q = /[?&]uddg=([^&]+)/.exec(u); if (q) u = decodeURIComponent(q[1]); else if (u.startsWith('//')) u = 'https:' + u;
    let h; try { h = new URL(u).hostname.replace(/^www\./, ''); } catch (e) { continue; }
    const site = sites.find(x => h === x[0] || h.endsWith('.' + x[0])); if (!site) continue;
    const t = decode(m[2].replace(/<[^>]+>/g, '').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))).replace(/\s*\|\s*PDF\s*$/i, '').replace(/\s*[-|–]\s*(PDFCOFFEE\.COM|Scribd|Academia\.edu|PDF Drive|HathiTrust.*|Full View.*)\s*$/i, '').replace(/\.pdf$/i, '').replace(/\s+/g, ' ').trim();
    if (t) out.push({ src: 'web', site: site[1], title: t, author: '', year: '', free: false, have: exists(webId(u)), url: u, dl: NOFILE.test(h) ? null : { web: u, title: t } });
  }
  return out;
}
/* ---------- chess check: drops books that are not about chess (e.g. "A Christmas Carol" from a library search) ---------- */
const CHESS = /(chess|schach|[ée]chec|ajedrez|scacch|xadrez|szach|[sš]ach|schaak|sakk|shatranj|шахмат|gambit|endgame|endspiel|checkmate|morphy|philidor|capablanca|alekhine|staunton|steinitz|nimzowitsch|tarrasch)/i;
const STOP = new Set('the a an and or of in on to for by with my your his her its at from de la le el der die das und von book books vol volume edition ed'.split(' '));
const words = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 1 && !STOP.has(w));
/* the title (and author) holds at least half of the searched title's real words */
const termMatch = (c, term) => { const t = words(term); if (!t.length) return false; const have = new Set(words(c.title + ' ' + (c.author || ''))); return t.filter(w => have.has(w)).length >= Math.max(1, Math.ceil(t.length / 2)); };
/* a chess word (or a famous player) in the title, author or subjects; matching the typed words alone is not enough. Archive and Gutenberg searches are chess-scoped and send their subjects as `about` */
const isChess = (c, terms) => CHESS.test(c.title + ' ' + (c.author || '') + ' ' + (c.about || ''));

/* ---------- smarter search: query variants, one key per book, match score, order ---------- */
const SPELL = [['nimzowitsch', 'nimzovich', 'nimzovitch'], ['alekhine', 'alechin', 'aljechin'], ['tarrasch', 'tarrash'], ['tchigorin', 'chigorin', 'tschigorin'], ['reti', 'réti'], ['staunton', 'stauton']];
/* what was typed -> up to 3 searches: as typed, title without subtitle (after ':' or ' - '), author surname alone ("... by X" or "Surname, First"), a common other spelling */
const variants = raw => {
  raw = String(raw || '').trim(); if (!raw) return [];
  const out = [raw], add = v => { v = String(v || '').trim(); if (v && !out.some(o => o.toLowerCase() === v.toLowerCase())) out.push(v); };
  const by = /^(.+?)\s+by\s+(.+)$/i.exec(raw); add((by ? by[1] : raw).split(/\s*:\s*|\s+[-–—]\s+/)[0]);
  if (by) add(by[2].trim().split(/\s+/).pop()); const cm = /^([^,\s]+),\s*\S/.exec(raw); if (cm) add(cm[1]);
  for (const g of SPELL) { const h = g.find(s => new RegExp('(^|\\s)' + s + '(\\s|$)', 'i').test(raw)); if (h) add(raw.replace(new RegExp(h, 'i'), g.find(s => s !== h))); }
  return out.slice(0, 3);
};
const surname = a => { a = String(a || '').split(/;|\band\b|&/i)[0].trim(); if (!a) return ''; return words(a.includes(',') ? a.split(',')[0] : a.split(/\s+/).pop()).join(' '); };
/* books with the same name share one key (Leif, Nov 3: group by name; each copy still shows its author): title without subtitle, "(IA ...)" notes, "The",
   the copy's author surname or a famous player's name ("Capablanca Chess Fundamentals" = "Chess fundamentals"). The subtitle stays when the main title is only "Chess"; no words = never merged */
const NAMES = new Set(['morphy', 'philidor', 'capablanca', 'alekhine', 'staunton', 'steinitz', 'nimzowitsch', 'tarrasch', 'lasker', 'tal', 'fischer', 'kasparov', 'karpov', 'botvinnik', 'reti', 'euwe', 'marshall', 'chigorin', 'anderssen']);
// Leif, Nov 7: web copies like "Iossif Dorfman The Method in Chess PDF" are the same book: file words, years and (no author) other copies' author names don't count
const NOISE = new Set('pdf epub djvu mobi txt free download downloads ebook ebooks ocr file pdfcoffee scribd'.split(' '));
const mergeKey = (c, drop) => { const sn = surname(c.author), keep = w => w !== sn && !NAMES.has(w) && !NOISE.has(w) && !/^(1[5-9]|20)\d\d$/.test(w) && !(drop && !c.author && drop.has(w)), t0 = String(c.title || '').replace(/\([^)]*\)/g, ' ').replace(/(\S)\/(?=\D).*$/, '$1'), main = t0.split(/\s*:\s*|\s+[-–—|]\s+/).map(p => words(p).filter(keep)).find(m => m.some(w => w !== 'chess')) || [], t = main.length ? main : words(t0).filter(keep); const vol = [...t0.matchAll(/(?:^|[^\d.])(\d{1,2})(?![\d.])/g)].map(m => 'v' + m[1]); return t.length ? t.concat(vol).join(' ') : 'u|' + (c.site || '') + '|' + (c.url || c.title || ''); };
/* 0-1: how many typed words are in the title (60%), how tight the title is (10%), the author surname was typed (30%); the best of the typed variants counts */
const score = (c, terms) => {
  let best = 0; const th = new Set(words(c.title)), au = surname(c.author);
  for (const t of terms) { const q = words(t); if (!q.length) continue; const hit = q.filter(x => th.has(x)).length; best = Math.max(best, 0.6 * hit / q.length + (th.size ? 0.1 * hit / th.size : 0) + (au && q.includes(au) ? 0.3 : 0)); }
  return Math.round(best * 1000) / 1000;
};
/* what file a download gives: EPUB (Wikisource), HTML (Gutenberg page), PDF (most), 'Page' = a web page, Look inside lists the PDF/EPUB files on it, '' = nothing to download */
const fmtOf = c => { const d = c.dl; if (!d) return ''; if (d.ws) return 'EPUB'; if (d.num) return 'HTML'; if (d.archive || d.gbook) return 'PDF'; const m = /\.(pdf|epub)(\?|#|$)/i.exec(d.web || ''); return m ? m[1].toUpperCase() : /\/(download|pdf)\b/i.test(d.web || '') ? 'PDF' : 'Page'; };
/* best first: match score, then the preferred format, then in-app Download before link only (score is rounded to 0.05 so tiny differences do not beat format) */
const rank = (items, pref) => { const p = String(pref || 'pdf').toUpperCase(); return items.map((c, i) => [c, i]).sort((a, b) => (Math.round(b[0].score * 20) - Math.round(a[0].score * 20)) || ((b[0].fmt === p) - (a[0].fmt === p)) || (!!b[0].dl - !!a[0].dl) || a[1] - b[1]).map(x => x[0]); };
const siteNames = () => Object.keys(SOURCES).concat('Other sites');

/* ---------- saved answers (7 days) and resting sites, so the same search does not ask a site twice ---------- */
const SC_FILE = () => process.env.GETBOOKS_CACHE || (process.env.GETBOOKS_DIR ? path.join(BOOKS, '.search-cache.json') : path.join(__dirname, '..', 'data', 'search-cache.json'));
const KEEP = () => +process.env.GETBOOKS_KEEP_MS || WEEK, REST = () => +process.env.GETBOOKS_REST_MS || 3600e3;
const GAP = () => process.env.GETBOOKS_GAP_MS != null ? +process.env.GETBOOKS_GAP_MS : 400, DGAP = () => process.env.GETBOOKS_DDG_GAP_MS != null ? +process.env.GETBOOKS_DDG_GAP_MS : 1500;
let sc = null, scTimer = null; const resting = {};   // site name -> time it may be asked again
const scLoad = () => { if (sc) return sc; try { sc = JSON.parse(fs.readFileSync(SC_FILE(), 'utf8')); } catch (e) { } if (!sc || typeof sc !== 'object') sc = {}; sc.q = sc.q || {}; sc.probe = sc.probe || {}; sc.sm = sc.sm || {}; return sc; };
const scSave = () => { clearTimeout(scTimer); scTimer = setTimeout(() => { try { const now = Date.now(); for (const k of ['q', 'probe', 'sm']) for (const [x, v] of Object.entries(sc[k])) if (now - v.at > KEEP()) delete sc[k][x]; const ks = Object.keys(sc.q); if (ks.length > 3000) ks.sort((a, b) => sc.q[a].at - sc.q[b].at).slice(0, ks.length - 3000).forEach(k => delete sc.q[k]); fs.mkdirSync(path.dirname(SC_FILE()), { recursive: true }); fs.writeFileSync(SC_FILE(), JSON.stringify(sc)); } catch (e) { } }, 300); };
const scGet = (k, kind) => { const v = scLoad()[kind || 'q'][k]; return v && Date.now() - v.at < KEEP() ? v : null; };
const scPut = (k, v, kind) => { scLoad()[kind || 'q'][k] = Object.assign({ at: Date.now() }, v); scSave(); };
const isBusyErr = e => /too many|HTTP 403|HTTP 429|blocked/i.test(String((e && e.message) || e));
const rest = name => { resting[name] = Date.now() + REST(); };
const restingUntil = name => resting[name] > Date.now() ? resting[name] : 0;
const hhmm = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const wait = ms => new Promise(r => setTimeout(r, ms));
/* the id a downloaded copy gets in books/, so "On your shelf" is right even for saved answers */
const haveOf = c => { const d = c.dl; if (!d) return false; return exists(d.archive ? 'ia-' + d.archive : d.num ? 'pg-' + d.num : d.ws ? wsId(d.ws) : d.gbook ? 'gb-' + d.gbook : d.web ? webId(d.web) : '-'); };

const SOURCES = {
  'Internet Archive': async (w, free, pg) => { const r = await searchArchive(w, pg, { freeOnly: free }); return Object.assign(r.items.map(c => Object.assign(c, { src: 'archive', site: 'Internet Archive', dl: c.free ? { archive: c.id } : null })), { more: r.raw >= 40 }); },
  'Open Library': async (w, f, pg) => {
    const j = JSON.parse(await peek(OL() + '/search.json?q=' + encodeURIComponent('chess ' + w) + '&fields=key,title,author_name,first_publish_year,ia,ebook_access,subject&limit=25&page=' + pg));
    return Object.assign((j.docs || []).map(d => { const ok = d.ebook_access === 'public' && d.ia && d.ia[0]; return { src: 'openlibrary', site: 'Open Library', title: String(d.title || ''), author: (d.author_name || []).join(', '), year: String(d.first_publish_year || ''), free: !!ok, url: OL() + d.key, dl: ok ? { archive: d.ia[0] } : null, about: [].concat(d.subject || []).slice(0, 30).join(' ') }; }), { more: (j.docs || []).length >= 25 });
  },
  'Project Gutenberg': async (w, f, pg) => {
    const j = JSON.parse(await peek(base('GUTENDEX_BASE', 'https://gutendex.com') + '/books/?topic=chess&page=' + pg + '&search=' + encodeURIComponent(w), 30000));   // Gutendex is often slow
    return Object.assign((j.results || []).map(d => ({ src: 'gutenberg', site: 'Project Gutenberg', title: String(d.title || ''), author: (d.authors || []).map(a => a.name).join(', '), year: '', free: true, url: 'https://www.gutenberg.org/ebooks/' + d.id, dl: { num: String(d.id) }, about: [].concat(d.subjects || [], d.bookshelves || []).join(' ') })), { more: !!j.next });
  },
  'Wikisource': async (w, f, pg) => {
    const j = JSON.parse(await peek(WS() + '/w/api.php?action=query&list=search&format=json&srnamespace=0&srlimit=15&sroffset=' + (pg - 1) * 15 + '&srsearch=' + encodeURIComponent('chess ' + w)));
    const ws = (j.query || {}).search || []; return Object.assign(ws.map(d => ({ src: 'wikisource', site: 'Wikisource', title: d.title, author: '', year: '', free: true, url: WS() + '/wiki/' + encodeURIComponent(d.title.replace(/ /g, '_')), dl: { ws: d.title }, about: String(d.snippet || '').replace(/<[^>]+>/g, '') })), { more: ws.length >= 15 });
  },
  'Google Books': async (w, f, pg) => {
    const j = JSON.parse(await peek(GB() + '/books/v1/volumes?filter=free-ebooks&maxResults=20&startIndex=' + (pg - 1) * 20 + '&q=' + encodeURIComponent('chess ' + w)));
    return Object.assign((j.items || []).map(d => { const v = d.volumeInfo || {}, a = d.accessInfo || {}, ok = (a.pdf && a.pdf.downloadLink) || (a.epub && a.epub.downloadLink); return { src: 'gbooks', site: 'Google Books', title: String(v.title || ''), author: (v.authors || []).join(', '), year: String(v.publishedDate || '').slice(0, 4), free: !!ok, url: v.infoLink || '', dl: ok ? { gbook: d.id } : null, about: [].concat(v.categories || []).join(' ') + ' ' + String(v.description || '').slice(0, 400) }; }), { more: (j.items || []).length >= 20 });
  },
  // sites with their own search: no DuckDuckGo, and their PDFs download in the app ({ web } = the file itself)
  'Library of Congress': async (w, f, pg) => {
    const j = JSON.parse(await peek(LOC() + '/books/?fo=json&c=25&sp=' + pg + '&fa=online-format:pdf&q=' + encodeURIComponent('chess ' + w)));
    return Object.assign((j.results || []).filter(d => CHESS.test(d.title + ' ' + [].concat(d.subject || []).join(' '))).map(d => { const f = d.resources && d.resources[0] && d.resources[0].pdf, t = String(d.title || '').replace(/[\s,;:.\/]+$/, ''); return { src: 'loc', site: 'Library of Congress', title: t, author: [].concat(d.contributor || [])[0] || '', year: String(d.date || '').slice(0, 4), free: !!f, url: String(d.url || '').replace(/^\/\//, 'https://'), dl: f ? { web: f, title: t } : null }; }), { more: (j.results || []).length >= 25 });
  },
  'Cleveland Public Library': async w => {   // the John G. White chess collection, the largest chess library in the world
    const j = JSON.parse(await peek(CPL() + '/digital/api/search/collection/all/searchterm/' + encodeURIComponent('chess ' + w) + '/field/all/mode/all/conn/and/maxRecords/25'));
    return (j.items || []).filter(d => d.filetype === 'pdf').map(d => { const m = f => ((d.metadataFields || []).find(x => x.field === f) || {}).value || '', t = String(m('title')), f = CPL() + '/digital/api/collection/' + d.collectionAlias + '/id/' + d.itemId + '/download';
      return { src: 'cpl', site: 'Cleveland Public Library', title: t, author: m('creato'), year: (/\b(1[5-9]\d\d)\b/.exec(m('date')) || [])[1] || '', free: true, url: CPL() + '/digital/collection/' + d.collectionAlias + '/id/' + d.itemId, dl: { web: f, title: t }, about: (d.metadataFields || []).filter(x => !/^(title|creato)$/.test(x.field)).map(x => x.value).join(' ').slice(0, 600) }; });
  },
  'Wikimedia Commons': async (w, f, pg) => {   // scanned old books; the size filter drops one-page school PDFs
    const j = JSON.parse(await peek(COMMONS() + '/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=25&gsroffset=' + (pg - 1) * 25 + '&prop=imageinfo&iiprop=url|size|mime&gsrsearch=' + encodeURIComponent('chess ' + w + ' filetype:office')));
    const cp = Object.values((j.query || {}).pages || {}); return Object.assign(cp.filter(p => { const i = (p.imageinfo || [])[0]; return i && i.mime === 'application/pdf' && i.size > 500000; }).map(p => { const i = p.imageinfo[0], t = p.title.replace(/^File:/, '').replace(/\.pdf$/i, '').replace(/_/g, ' ');
      return { src: 'commons', site: 'Wikimedia Commons', title: t, author: '', year: '', free: true, url: COMMONS() + '/wiki/' + encodeURIComponent(p.title.replace(/ /g, '_')), dl: { web: i.url, title: t } }; }), { more: cp.length >= 25 });
  }
};

/* ---------- the user's own sites: searched by the app itself when it can (search feed, WordPress, search page, sitemap), DuckDuckGo next, the browser last ---------- */
const SCHEME = () => process.env.GETBOOKS_SITE_SCHEME || 'https', PROBE_MS = () => +process.env.GETBOOKS_PROBE_MS || 8000;
const fill = (tpl, q) => tpl.replace(/\{searchTerms\}|\{q\}/g, encodeURIComponent(q)).replace(/[?&][^=&?]+=\{[^}]*\?\}/g, '').replace(/\{[^}]*\?\}/g, '');
const attr = (tag, a) => { const m = new RegExp('\\b' + a + '\\s*=\\s*["\']([^"\']*)["\']', 'i').exec(tag); return m ? decode(m[1]) : ''; };
const txt = s => decode(String(s).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, ' ').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))).replace(/\s+/g, ' ').trim();
/* links on a results page: same site or a book file, with readable text */
function pageLinks(html, pageUrl) {
  const out = [], seen = new Set(), host = new URL(pageUrl).host, re = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi; let m;
  while ((m = re.exec(html))) {
    const href = attr(m[1], 'href'); if (!href || /^(#|mailto:|javascript:|tel:)/i.test(href)) continue;
    let u; try { u = new URL(href, pageUrl); } catch (e) { continue; } if (!/^https?:$/.test(u.protocol)) continue;
    const file = /\.(pdf|epub)(\?|$)/i.test(u.pathname); if (u.host !== host && !file) continue;
    const t = txt(m[2]) || attr(m[1], 'title'); if (t.length < 4 || (!file && t.split(' ').length < 2)) continue;
    u.hash = ''; if (u.href === pageUrl || seen.has(u.href)) continue; seen.add(u.href); out.push({ title: t.slice(0, 200), url: u.href });
  }
  return out;
}
function feedLinks(xml) {
  const out = []; let m; const re = /<(item|entry)\b[\s\S]*?<\/\1>/gi;
  while ((m = re.exec(xml))) { const e = m[0], t = txt((/<title[^>]*>([\s\S]*?)<\/title>/i.exec(e) || [])[1] || ''), l = (/<link[^>]*>([^<]+)<\/link>/i.exec(e) || [])[1] || attr((/<link\b[^>]*>/i.exec(e) || [''])[0], 'href'); if (t && l) out.push({ title: t, url: decode(l.trim()) }); }
  return out;
}
const slugTitle = u => { try { const p = decodeURIComponent(new URL(u).pathname).split('/').filter(Boolean).pop() || ''; return p.replace(/\.(html?|php|aspx?)$/i, '').replace(/[-_+]+/g, ' ').trim(); } catch (e) { return ''; } };
/* how to search a site, found once and kept for a week: { m: 'html'|'feed'|'wp'|'sitemap'|'ddg', tpl, web } (web = a search page a person can open) */
async function probe(host) {
  const old = scGet(host, 'probe'); if (old) return old;
  const root = SCHEME() + '://' + host, ms = PROBE_MS(); let home = '';
  const keep = v => { scPut(host, v, 'probe'); return v; };
  try { home = await peek(root + '/', ms); } catch (e) { if (!/^HTTP/.test(e.message) && !/too many/.test(e.message)) return keep({ m: 'ddg', why: 'the site did not answer' }); }
  let web = '';
  const os = /<link\b[^>]*opensearchdescription\+xml[^>]*>/i.exec(home);
  if (os) { try { const x = await peek(new URL(attr(os[0], 'href'), root + '/').href, ms), urls = [...x.matchAll(/<Url\b[^>]*>/gi)].map(u => ({ type: attr(u[0], 'type'), tpl: attr(u[0], 'template') })).filter(u => /\{searchTerms\}/.test(u.tpl));
    const h = urls.find(u => /html/i.test(u.type)), f = urls.find(u => /rss|atom/i.test(u.type)); if (h) web = h.tpl; if (f) return keep({ m: 'feed', tpl: f.tpl, web }); if (h) return keep({ m: 'html', tpl: h.tpl, web }); } catch (e) { } }
  if (/api\.w\.org|wp-content|wp-json/i.test(home)) { try { const j = JSON.parse(await peek(root + '/wp-json/wp/v2/search?per_page=1&search=chess', ms)); if (Array.isArray(j)) return keep({ m: 'wp', tpl: root + '/wp-json/wp/v2/search?per_page=20&search={q}', web: root + '/?s={q}' }); } catch (e) { } }
  for (const p of ['/?s={q}', '/search?q={q}', '/search/?q={q}', '/search?query={q}']) {
    try { const h = await peek(fill(root + p, 'chess'), ms); if (pageLinks(h, fill(root + p, 'chess')).some(l => CHESS.test(l.title))) return keep({ m: 'html', tpl: root + p, web: root + p }); } catch (e) { }
  }
  let sm = [];
  try { const r = await peek(root + '/robots.txt', ms); sm = [...r.matchAll(/^\s*sitemap:\s*(\S+)/gim)].map(x => x[1]); } catch (e) { }
  for (const s of sm.concat(root + '/sitemap.xml')) { try { const x = await peek(s, ms); if (/<loc>/i.test(x)) return keep({ m: 'sitemap', tpl: s, web }); } catch (e) { } }
  return keep({ m: 'ddg', web, why: 'no search the app can use' });
}
/* every page address in a sitemap (sitemap indexes followed, up to 10 files), kept for a week */
async function sitemapUrls(s) {
  const old = scGet(s, 'sm'); if (old) return old.urls;
  const urls = [], todo = [s], done = new Set();
  while (todo.length && done.size < 10 && urls.length < 50000) { const u = todo.shift(); if (done.has(u)) continue; done.add(u); let x = ''; try { x = await peek(u, PROBE_MS()); } catch (e) { continue; } const locs = [...x.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map(m => decode(m[1])); if (/<sitemapindex/i.test(x)) todo.push(...locs); else urls.push(...locs); }
  scPut(s, { urls }, 'sm'); return urls;
}
/* a site the user added is outside text: only a web address may become a link on the page (never javascript: or data:) */
const webOnly = list => list.filter(c => /^https?:\/\//i.test(c.url));
async function siteSearch(host, pr, term) {
  const q = ('chess ' + term).trim(), mk = l => ({ src: 'web', site: host, title: l.title, author: '', year: '', free: false, url: l.url, dl: NOFILE.test(new URL(l.url).hostname) ? null : { web: l.url, title: l.title } });
  if (pr.m === 'html') { const u = fill(pr.tpl, q); return pageLinks(await peek(u), u).map(mk); }
  if (pr.m === 'feed') return feedLinks(await peek(fill(pr.tpl, q))).map(mk);
  if (pr.m === 'wp') return (JSON.parse(await peek(fill(pr.tpl, q))) || []).map(d => mk({ title: txt(d.title || ''), url: String(d.url || '') })).filter(c => c.title && c.url);
  if (pr.m === 'sitemap') { const tw = words(term); return (await sitemapUrls(pr.tpl)).filter(u => { const s = slugTitle(u).toLowerCase(); return CHESS.test(s) && tw.every(w => s.includes(w)); }).slice(0, 40).map(u => mk({ title: slugTitle(u), url: u })); }
  return [];
}

/* ---------- the browser search: each site's own search page with the words filled in ---------- */
const WEB_SEARCH = { 'Internet Archive': 'https://archive.org/search?query={q}', 'Open Library': 'https://openlibrary.org/search?q={q}', 'Project Gutenberg': 'https://www.gutenberg.org/ebooks/search/?query={q}', 'Wikisource': 'https://en.wikisource.org/w/index.php?search={q}', 'Google Books': 'https://www.google.com/search?tbm=bks&q={q}', 'Library of Congress': 'https://www.loc.gov/books/?q={q}', 'Cleveland Public Library': 'https://cplorg.contentdm.oclc.org/digital/search/searchterm/{q}', 'Wikimedia Commons': 'https://commons.wikimedia.org/w/index.php?search={q}+filetype%3Apdf' };
const ddgWeb = (host, q) => 'https://duckduckgo.com/?q=' + encodeURIComponent(q + ' site:' + host);
/* -> [{ site, url, why? }] for every site; why = the reason the in-app search could not use it this time */
function externalLinks(words0, extraHosts, why) {
  const q = ('chess ' + clean(words0).replace(/\bchess\b/ig, '')).trim(); why = why || {};
  const one = (site, url) => Object.assign({ site, url }, why[site] ? { why: why[site] } : {});
  return Object.keys(WEB_SEARCH).map(n => one(n, fill(WEB_SEARCH[n], q)))
    .concat(LISTED.map(([h, n]) => one(n, ddgWeb(h, q))))
    .concat((extraHosts || []).map(h => { const p = scGet(h, 'probe'); return one(h, p && /^https?:\/\//i.test(p.web) ? fill(p.web, q) : ddgWeb(h, q)); }));   /* p.web can come from the site's own OpenSearch file: a web address or nothing */
}

const clean = v => String(v || '').replace(/[^\p{L}\p{N}\s'.\-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 100);
/* one site, every term: saved answers first, then one question at a time with a short gap; a "too many" answer makes the site rest and stops asking it */
async function runTerms(name, terms, fn, free, gap, page) {
  const items = [], miss = []; let err = null, asked = 0, cached = 0, more = false; const pg = page || 1;
  for (const t of terms) {
    const k = name + '|' + t.toLowerCase() + '|' + (free ? 1 : 0) + (pg > 1 ? '|p' + pg : ''), old = scGet(k); if (old && old.v === 2) { items.push(...old.items); more = more || !!old.more; cached++; continue; }
    if (restingUntil(name)) { miss.push(t); continue; }
    if (asked++ && gap) await wait(gap);
    try { const got = await fn(t, free, pg); scPut(k, { v: 2, more: !!got.more, items: got.map(c => Object.assign({}, c, { have: undefined })) }); items.push(...got); more = more || !!got.more; }
    catch (e) { err = e; miss.push(t); if (isBusyErr(e)) rest(name); else if (asked === 1 && terms.length > 1 && /fetch failed|timeout|ENOTFOUND|aborted/i.test(e.message)) break; }
  }
  return { items, miss, err, cached, more };
}
/* DuckDuckGo limited to the listed sites (and the user's sites that have no search the app can use), in groups */
async function ddgSearch(terms, free, extra, hosts, tr) {
  if (free) return { items: [], miss: [], err: null };
  const all = LISTED.concat(extra.filter(x => hosts.includes(x[0]))), groups = []; for (let i = 0; i < all.length; i += DDG_GROUP) groups.push('(' + all.slice(i, i + DDG_GROUP).map(x => 'site:' + x[0]).join(' OR ') + ')');
  const qs = terms.map(t => t || 'book').flatMap(t => groups.flatMap(g => ['chess ' + t + ' ' + g].concat(tr ? ['(' + LANG_WORDS.map(x => x[1]).join(' OR ') + ') ' + t + ' ' + g] : [])));
  const one = async q => { const h = await peek(DDG() + '/html/?q=' + encodeURIComponent(q)); if (!/result__a|no-results|No results/.test(h)) throw new Error('DuckDuckGo blocked the search'); return parseDdg(h, extra); };
  const r = await runTerms('Other sites', qs, one, false, DGAP()), seen = new Set();
  r.items = r.items.filter(c => !seen.has(c.url) && seen.add(c.url)); return r;
}
/* words = typed words; opt: { freeOnly, tr: other languages too, list: reading-list titles, sites: user's extra sites, only: [site names] to ask again just those }
   -> { items, notes, failed: [site names], external: [{ site, url, why? }] } */
async function searchAll(words0, opt) {
  opt = opt || {}; const pg = Math.max(1, Math.floor(+opt.page) || 1), w = clean(words0).replace(/\bchess\b/ig, '').trim(), free = !!opt.freeOnly, list = [].concat(opt.list || []).map(clean).filter(Boolean);
  const vs = [...new Set(variants(words0).map(v => clean(v).replace(/\bchess\b/ig, '').trim()).filter(Boolean))], terms = (w || !list.length ? (vs.length ? vs : [w]) : []).concat(list), extra = pg > 1 ? [] : [].concat(opt.sites || []).map(siteOf).filter(Boolean), only = opt.only && opt.only.length ? new Set(opt.only) : null;
  const want = n => !only || only.has(n);
  const hosts = extra.map(x => x[0]), probes = {}; await Promise.all(hosts.filter(want).map(async h => { probes[h] = await probe(h).catch(() => ({ m: 'ddg', why: 'the site did not answer' })); }));
  const ddgHosts = hosts.filter(h => probes[h] && probes[h].m === 'ddg');
  const jobs = Object.keys(SOURCES).filter(want).map(n => [n, () => runTerms(n, terms, SOURCES[n], free, GAP(), pg)])
    .concat(hosts.filter(h => want(h) && probes[h] && probes[h].m !== 'ddg').map(h => [h, () => runTerms(h, terms, t => siteSearch(h, probes[h], t).then(webOnly), free, GAP())]));
  if (pg === 1 && !free && (want('Other sites') || ddgHosts.length)) jobs.push(['Other sites', () => ddgSearch(terms, free, extra, ddgHosts, !!opt.tr)]);
  const ok = (n, c) => c.title && (!free || c.dl) && isChess(c, terms), key = c => c.site + '|' + (c.url || c.title);
  const full = c => { const o = Object.assign({}, c, { have: haveOf(c), access: accessOf(c), lang: langOf(c), mk: mergeKey(c), score: score(c, terms), fmt: fmtOf(c) }); delete o.about; return o; };
  let left = jobs.length; const sent = new Set();   // opt.onPart({ items, left }): each site's new books as soon as it answers (the page shows them while the rest search)
  const res = await Promise.all(jobs.map(([n, f]) => f().catch(e => ({ items: [], miss: terms, err: e })).then(r => { left--; if (opt.onPart) try { opt.onPart({ items: r.items.filter(c => ok(n, c) && !sent.has(key(c)) && sent.add(key(c))).map(full), left, total: jobs.length }); } catch (e) { } return r; })));
  const items = [], notes = [], failed = [], why = {};
  res.forEach((r, i) => {
    const n = jobs[i][0], t = restingUntil(n);
    items.push(...r.items.filter(c => ok(n, c)));
    if (!r.miss.length) return;
    failed.push(n); const msg = String((r.err && r.err.message) || r.err || 'no answer').slice(0, 60);
    notes.push(n + (t ? ' is resting until ' + hhmm(t) + ' (too many searches)' + (r.items.length ? ', saved results shown' : '') : " didn't answer (" + msg + ')'));
    why[n] = t ? 'resting until ' + hhmm(t) : msg;
  });
  ddgHosts.forEach(h => { if (why['Other sites']) why[h] = why['Other sites']; else if (probes[h].why) why[h] = 'searched through DuckDuckGo (' + probes[h].why + ')'; });
  if (why['Other sites']) LISTED.forEach(([, s]) => { why[s] = why['Other sites']; });
  const seen = new Set(), out = rank(items.filter(c => !seen.has(key(c)) && seen.add(key(c))).map(full), opt.pref);
  const drop = new Set(out.flatMap(c => words(c.author)).filter(w => w.length > 2 && w !== 'chess')); out.forEach(c => { if (!c.author) c.mk = mergeKey(c, drop); });
  return { items: out, notes, failed, more: jobs.filter((j, i) => res[i].more).map(j => j[0]), external: externalLinks(w || list[0] || '', hosts, why) };
}

/* "Find free copy" for a borrow-only or view-only book: a free Internet Archive or Gutenberg copy with the same title -> { dl, site, title, url } or null */
async function findFree(title, author) {
  const t = clean(title).replace(/\s*\(.*$/, ''), tw = words(t), aw = words(author).filter(x => x.length > 2).slice(-1); if (!tw.length) return null;
  const same = (tt, aa) => { const h = new Set(words(tt + ' ' + (aa || ''))); return tw.filter(x => h.has(x)).length >= Math.max(1, Math.ceil(tw.length * 0.75)) && (!aw.length || aw.some(x => h.has(x))); };
  try {
    const q = 'title:(' + tw.join(' ') + ')' + (aw.length ? ' AND creator:(' + aw[0] + ')' : '') + FREE;
    const docs = ((JSON.parse(await peek(`${ABASE()}/advancedsearch.php?q=${encodeURIComponent(q)}&fl[]=identifier&fl[]=title&fl[]=creator&rows=10&page=1&output=json&sort[]=downloads+desc`)).response || {}).docs) || [];
    const d = docs.find(d => same([].concat(d.title).join(' '), [].concat(d.creator || []).join(' ')));
    if (d) return { dl: { archive: d.identifier }, site: 'Internet Archive', title: [].concat(d.title).join(' '), url: 'https://archive.org/details/' + d.identifier, have: exists('ia-' + d.identifier) };
  } catch (e) { }
  try {
    const j = JSON.parse(await peek(base('GUTENDEX_BASE', 'https://gutendex.com') + '/books/?search=' + encodeURIComponent(tw.concat(aw).join(' ')), 10000));
    const d = (j.results || []).find(d => same(d.title, (d.authors || []).map(a => a.name).join(' ')));
    if (d) return { dl: { num: String(d.id) }, site: 'Project Gutenberg', title: d.title, url: 'https://www.gutenberg.org/ebooks/' + d.id, have: exists('pg-' + d.id) };
  } catch (e) { }
  return null;
}
/* a file from Wikisource or Google Books -> its own folder in books/. Checks it really is a PDF or EPUB, not a web page */
function fileBook(id, name, buf, meta) {
  if (!/^%PDF|^PK/.test(buf.slice(0, 5).toString('latin1'))) throw new Error('The site did not send a book file (it may want you to open it on the site).');
  name = safeName(name); const dir = path.join(BOOKS, id); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, name), buf);
  addIdx(Object.assign({ id, topic: 'Classics', level: 'All levels', file: name }, meta)); return { id, title: meta.title, author: meta.author || '', images: 0 };
}
async function wikisource(title) {
  const id = wsId(title);
  return fileBook(id, id + '.epub', await get(WSX() + '/?format=epub&lang=en&page=' + encodeURIComponent(title), true, 100e6), { title, author: '', desc: 'From Wikisource (public domain).', source: 'wikisource' });
}
/* a page from a search result or extra site: the file itself, or the first PDF/EPUB link on the page */
const LOCAL = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.|\[)/i;
const webUrl = v => { let u; try { u = new URL(String(v)); } catch (e) { return null; } return /^https?:$/.test(u.protocol) && (process.env.GETBOOKS_ALLOW_LOCAL || !LOCAL.test(u.hostname)) ? u.href : null; };
/* by its first bytes: '.pdf', '.epub' (a zip that says it is an EPUB), or '' for anything else (web page, zip, Word file...) */
const kindOf = b => { const h = b.slice(0, 120).toString('latin1'); return /^%PDF/.test(h) ? '.pdf' : /^PK/.test(h) && h.includes('application/epub+zip') ? '.epub' : ''; };
// file hosts a landing page may send us to (besides its own site)
const FILEHOST = /(^|\.)(archive\.org|gutenberg\.org|github\.com|githubusercontent\.com|dropbox\.com|dropboxusercontent\.com|drive\.google\.com|googleusercontent\.com|wikimedia\.org|loc\.gov|oclc\.org|sourceforge\.net)$/i;
/* links on a landing page that may lead to the file: .pdf/.epub links (the preferred one first), then "download" links; own site or a file host only */
function fileLinks(html, pg, pref) {
  const host = new URL(pg).hostname, seen = new Set(), out = [], re = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi; let m;
  while ((m = re.exec(html))) {
    let f = null; try { f = webUrl(new URL(attr(m[1], 'href'), pg).href); } catch (e) { } if (!f || seen.has(f)) continue; seen.add(f);
    const U = new URL(f), e = /\.(pdf|epub)$/i.exec(U.pathname), t = txt(m[2]), dl = /download|mirror/i.test(U.pathname + ' ' + t) || /\b(get|pdf|epub)\b/i.test(t);
    if ((U.hostname === host || FILEHOST.test(U.hostname)) && (e || dl)) out.push({ f, r: e ? (e[1].toLowerCase() === pref ? 0 : 1) : 2 });
  }
  return out.sort((a, b) => a.r - b.r).map(x => x.f);
}
/* one look at an address: { kind: '.pdf'|'.epub' } for a book file (only its first bytes are read), { html } for a page (3 MB at most), {} for anything else */
async function sniff(u) {
  const r = await fetch(u, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(15000) }); if (!r.ok || !r.body || !webUrl(r.url)) throw new Error('HTTP ' + r.status);
  const rd = r.body.getReader(), parts = [], page = /html/i.test(r.headers.get('content-type') || ''); let n = 0;
  try {
    while (n < 3e6) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; if (n >= 200 && !page) break; }
    const b = Buffer.concat(parts), k = kindOf(b); return k ? { kind: k } : page ? { html: b.toString('utf8') } : {};
  } finally { rd.cancel().catch(() => { }); }
}
/* a page with no .pdf/.epub link: follow its download links, 2 steps and 8 visits at most -> [one book with the files found] or [] */
async function deepBooks(html, pg) {
  const title = txt((/<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html) || /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html) || [])[1] || '').slice(0, 200) || slugTitle(pg);
  const seen = new Set([pg]), files = [], todo = [[html, pg, 0]]; let left = 8;
  while (todo.length && left > 0 && !files.length) {
    const [h, at, d] = todo.shift();
    for (const f of fileLinks(h, at, 'pdf')) {
      if (seen.has(f) || left <= 0) continue; seen.add(f); left--;
      let s; try { s = await sniff(f); } catch (e) { continue; }
      const fmt = s.kind && s.kind.slice(1).toUpperCase();
      if (fmt) { if (!files.some(x => x.fmt === fmt)) files.push({ name: f, fmt, size: 0 }); } else if (s.html && d < 1) todo.push([s.html, f, d + 1]);
    }
  }
  return files.length ? [{ key: bookSlug(title), title, files: files.sort((a, b) => FMT_ORDER.indexOf(a.fmt) - FMT_ORDER.indexOf(b.fmt)) }] : [];
}
async function web(u, title, pref, author) {
  const id = webId(u), host = new URL(u).hostname; let b = await get(u, true, 250e6), at = u;
  for (let hop = 0; !kindOf(b); hop++) {   // a landing page: follow it to the file, two hops at most
    if (b.slice(0, 3000).includes(0)) throw new Error('The site did not send a PDF or EPUB (it may want you to open it on the site).');
    let nb = null; if (hop < 2) for (const f of fileLinks(b.toString('utf8'), at, pref === 'epub' ? 'epub' : 'pdf').slice(0, 3)) { try { nb = await get(f, true, 250e6); at = f; break; } catch (e) { if (cur && cur.cancelled) throw e; } }
    if (!nb) throw new Error('No book file found on that page. Open it on the site instead.');
    b = nb;
  }
  return fileBook(id, id + kindOf(b), b, { title: title || host, author: author || '', desc: 'From ' + host + '.', source: 'web', url: u });
}
async function gbook(vid, pref) {
  const id = 'gb-' + vid, v = JSON.parse(await get(GB() + '/books/v1/volumes/' + encodeURIComponent(vid))), a = v.accessInfo || {}, i = v.volumeInfo || {};
  const pdf = !(pref === 'epub' && a.epub && a.epub.downloadLink) && a.pdf && a.pdf.downloadLink, link =pdf || (a.epub && a.epub.downloadLink); if (!link) throw new Error('Google Books has no free download for that book.');
  return fileBook(id, id + (pdf ? '.pdf' : '.epub'), await get(link, true, 250e6), { title: String(i.title || vid), author: (i.authors || []).join(', '), year: String(i.publishedDate || '').slice(0, 4) || undefined, desc: 'From Google Books (free e-book).', source: 'gbooks' });
}

/* req: { num } or { id } (catalog entry) or { url } or { archive } or { ws: Wikisource title } or { gbook: Google volume id }  ->  { id, title, author } */
async function download(req, log) {
  if (status().busy) throw new Error('A download is already running (' + (cur.title || cur.id) + '). Wait for it, or press Cancel.');
  let it = null; req = req || {};
  if (req.url) { it = parseLink(req.url); if (!it) throw new Error('Only Project Gutenberg and Internet Archive addresses are allowed.'); }
  else if (req.id) { const c = CATALOG.find(x => idOf(x) === req.id); if (!c) throw new Error('That book is not on the list.'); if (c.src === 'advice') throw new Error('This one is advice only: get your own copy, then add its PDF with Add a book.'); it = Object.assign({}, c); }
  else if (req.num) it = { src: 'gutenberg', num: String(req.num).replace(/\D/g, '') };
  else if (req.archive) it = { src: 'archive', id: String(req.archive).replace(/[^A-Za-z0-9._\-]/g, ''), file: req.file ? String(req.file) : undefined };
  else if (req.ws) it = { src: 'wikisource', title: String(req.ws).slice(0, 200) };
  else if (req.gbook) it = { src: 'gbooks', id: String(req.gbook).replace(/[^A-Za-z0-9_\-]/g, '') };
  else if (req.web) { const u = webUrl(req.file || req.web); if (!u) throw new Error('That address cannot be downloaded.'); it = Object.assign({ src: 'web', url: u }, req.file ? splitTitle(String(req.title || '').slice(0, 200), '') : { title: String(req.title || '').slice(0, 200) }); }
  if (!it) throw new Error('Nothing to download.');
  it.pref = req.pref === 'epub' ? 'epub' : 'pdf';
  const mine = cur = { id: it.src === 'gutenberg' ? 'pg-' + it.num : it.src === 'archive' ? 'ia-' + it.id : it.src === 'wikisource' ? wsId(it.title) : it.src === 'gbooks' ? 'gb-' + it.id : it.src === 'web' ? webId(it.url) : (it.key || 'search'), title: it.title || '', since: Date.now(), got: 0, total: 0, ctl: null, cancelled: false };
  try {
    if (it.src === 'search') { let last = null; for (const aid of await findArchive(it)) { try { return await archive(aid, log, it, it.pref); } catch (e) { last = e; log && log('  ' + aid + ': ' + e.message); } } throw last || new Error('No downloadable copy found.'); }
    if (it.src === 'wikisource') return await wikisource(it.title);
    if (it.src === 'gbooks') return await gbook(it.id, it.pref);
    if (it.src === 'web') return await web(it.url, it.title, it.pref, it.author);
    return it.src === 'archive' ? await archive(it.id, log, null, it.pref, it.file) :await gutenberg(it.num, log);
  } finally { if (cur === mine) cur = null; }
}
module.exports = { groupArchive, webBooks, splitTitle, listBooks, safeName, fileTitle, _putOldForTest: (k, v) => { scLoad().q[k] = Object.assign({ at: Date.now() }, v); }, CATALOG, catalog, download, parseLink, idOf, moreList, searchArchive, searchAll, findFree, externalLinks, isChess, probe, parseDdg, langOf, LISTED, DDG_GROUP, variants, mergeKey, score, fmtOf, rank, siteNames, kindOf, fileLinks, status, cancel, _setBusyForTest: x => { cur = x ? Object.assign({ got: 0, total: 0, title: '', ctl: null, cancelled: false }, x) : null; } };
