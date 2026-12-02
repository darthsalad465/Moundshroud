// Presentation and source-editing tools for the Coding playground.
(function (root) {
  'use strict';
  // File name, source label, and a short language-specific cue shown above the editor.
  const specs = {
    python: ['main.py', 'Python script', 'Indent blocks with four spaces.'],
    javascript: ['main.js', 'JavaScript source', 'console.log() writes to the console. Page mode adds the DOM and canvas.'],
    html: ['index.html', 'HTML & CSS markup', 'Edit markup and styles to update the page preview.'],
    scratch: ['project.scratch.txt', 'Block script', 'Start with an event block, then add motion, looks, or pen blocks.'],
    sql: ['query.sql', 'SQLite statements', 'Create tables and query them in one script. Each run starts with an empty database.'],
    binary: ['integers.txt', 'Integers', 'Enter one signed integer per line, in decimal, 0b binary, or 0x hex.'],
    scheme: ['main.scm', 'Scheme expressions', 'Evaluate prefix expressions. Use display and newline to print.'],
    prolog: ['main.pl', 'Facts, rules & queries', 'Start a goal with :- initialization(main). Variables begin with uppercase letters.'],
    forth: ['main.fs', 'Forth words', 'Put operands before each word. Use : name … ; to define a word.'],
    basic: ['main.bas', 'BASIC listing', 'Use PRINT to display values and INPUT to read a line. Line numbers are optional.'],
    c: ['main.c', 'C source', 'Start at int main(void). Include <stdio.h> for puts and printf.'],
    cpp: ['main.cpp', 'C++ source', 'Start at int main(). Include <iostream> to use std::cout.'],
    masm: ['main.asm', 'MASM source', 'Use .data and .code with a Windows x64 procedure as the entry point.'],
    rust: ['main.rs', 'Rust source', 'Start at fn main(). Use let mut when a binding needs to change.'],
    csharp: ['Program.cs', 'C# source', 'Top-level statements can call Console.WriteLine without declaring Main.'],
    fsharp: ['main.fsx', 'F# script', 'Use let for bindings and |> to pass a value into the next function.'],
    vbnet: ['Program.vb', 'Visual Basic source', 'Put Sub Main inside a Module and close each block with End.'],
    typescript: ['main.ts', 'TypeScript source', 'Add types to parameters and use an interface to describe object shapes.'],
    nodejs: ['main.cjs', 'Node.js script', 'This example uses CommonJS require() to import a Node module.'],
    powershell: ['main.ps1', 'PowerShell', 'Pipe objects between cmdlets. Variables begin with $.'],
    batch: ['main.bat', 'Command Prompt', 'Run commands at the prompt. FOR variables use %i at the prompt and %%i in a batch file.'],
    vbscript: ['main.vbs', 'VBScript source', 'Use WScript.Echo for output and Dim to declare variables.'],
    jscript: ['main.js', 'JScript source', 'This Windows Script Host dialect uses var and WScript.Echo.'],
    bash: ['main.sh', 'Bash', 'Pipe command output with | and quote expansions such as "$name".'],
    perl: ['main.pl', 'Perl script', 'Use $ for scalar variables and @ for arrays.'],
    awk: ['main.awk', 'AWK rules', 'BEGIN runs before input. Each input record exposes fields as $1, $2, and so on.'],
    sed: ['main.sed', 'sed script', 'Write one editing command per line. s/pattern/replacement/g substitutes every match on a line.'],
    go: ['main.go', 'Go source', 'Start in package main with func main(). Use := for a new local variable.'],
    java: ['Main.java', 'Java source', 'Put public static void main(String[] args) in the Main class.'],
    kotlin: ['Main.kt', 'Kotlin source', 'Use fun main() as the entry point and val for read-only bindings.'],
    swift: ['main.swift', 'Swift source', 'Use let for constants and \\(expression) to interpolate a value into a string.'],
    php: ['main.php', 'PHP script', 'Open with <?php. Variables begin with $ and a dot joins strings.'],
    ruby: ['main.rb', 'Ruby script', 'Use puts to print and each to iterate with a block.'],
    lua: ['main.lua', 'Lua script', 'Use local for bindings, .. to concatenate strings, and end to close blocks.'],
    holyc: ['Main.HC', 'HolyC source', 'U0 is the void type. A format string can be a statement that prints.'],
    asm: ['main.nasm', 'NASM source', 'Use section .text and global _start for the Linux x86-64 example.'],
    haskell: ['Main.hs', 'Haskell source', 'Align statements in a do block. main :: IO () is the entry point.'],
    zig: ['main.zig', 'Zig source', 'Start at pub fn main() and import the standard library with @import("std").'],
    nim: ['main.nim', 'Nim source', 'Indent nested blocks and use echo to print values.'],
    commonlisp: ['main.lisp', 'Common Lisp forms', 'Use prefix calls. (format t …) writes to standard output.'],
    clojure: ['main.clj', 'Clojure forms', 'Use lists for calls and vectors for bindings and ordered data.'],
    erlang: ['main.erl', 'Erlang module', 'Declare -module and -export. Use uppercase first letters for variables.'],
    elixir: ['main.exs', 'Elixir script', 'Use IO.puts for output and fn … end for an anonymous function.'],
    ocaml: ['main.ml', 'OCaml source', 'Use let for bindings and let () = to execute a top-level expression returning unit.'],
    r: ['main.R', 'R script', 'Use <- for assignment and apply operations directly to vectors.'],
    julia: ['main.jl', 'Julia script', 'Use 1:3 for a range and $ to interpolate values in strings.'],
    fortran: ['main.f90', 'Free-form Fortran', 'Use implicit none and declare variables before executable statements.'],
    cobol: ['main.cob', 'Fixed-format COBOL', 'Keep division headers in Area A (columns 8–11) and statements in Area B (12–72).'],
    pascal: ['main.pas', 'Pascal source', 'Use var for declarations, := for assignment, and end. to finish the program.'],
    ada: ['hello.adb', 'Ada procedure body', 'Declare dependencies with with and put executable statements after begin.'],
    d: ['main.d', 'D source', 'Import std.stdio to use writeln and start in main.'],
    crystal: ['main.cr', 'Crystal source', 'Use puts for output and let the compiler infer local variable types.'],
    scala: ['Main.scala', 'Scala source', 'The starter uses a Scala 3 @main entry point and indentation for its body.'],
    dart: ['main.dart', 'Dart source', 'Start in void main() and use print() for output.'],
    wat: ['main.wat', 'WebAssembly text', 'Nest instructions in a (module …) and use (export "…") to expose a function.'],
    bf: ['program.bf', 'Tape instructions', 'Move with < and >, change a cell with + or -, and loop with [ and ].'],
    ook: ['program.ook', 'Ook! instruction pairs', 'Two Ook words make one instruction. Insert a complete pair with the buttons.'],
    cow: ['program.cow', 'COW instructions', 'Capitalization distinguishes commands. MOO and moo control loops.'],
    befunge93: ['program.bf93', 'Befunge-93 playfield', 'Arrows steer the instruction pointer across the 80 × 25 playfield.'],
    funge98: ['program.b98', 'Funge-98 playfield', 'Arrows steer the instruction pointer. Semicolons enclose comments.'],
    fish: ['program.fish', '><> playfield', 'Arrows steer the fish. Use o for character output and ; to stop.'],
    malbolge: ['program.mal', 'Malbolge source', 'Instruction decoding depends on position. Each executed instruction is re-encrypted.'],
    piet: ['program.piet.txt', 'Codel source', 'Choose a colour, then paint a codel. Each source symbol represents one colour.'],
    chicken: ['program.chicken', 'Chicken listing', 'The number of times chicken appears on a line selects an instruction.'],
    intercal: ['program.i', 'INTERCAL statements', 'Use DO or PLEASE DO. Too little or too much courtesy causes an error.'],
    spl: ['greeting.spl', 'Play manuscript', 'Declare the cast above Act I. Enter characters before giving them lines.'],
    chef: ['recipe.chef', 'Recipe manuscript', 'List Ingredients, write the Method, and use Serves to print baking-dish contents.'],
    whitespace: ['program.ws', 'Whitespace source', 'Only Space, Tab, and Line feed are instructions. Other characters are comments.'],
    unlambda: ['program.unl', 'Function applications', 'Use a backtick for application and . followed by a character to print it.'],
    lolcode: ['program.lol', 'LOLCODE source', 'Start with HAI, print with VISIBLE, and end with KTHXBYE.'],
    arnoldc: ['program.arnoldc', 'ArnoldC script', "Use IT'S SHOWTIME to start and TALK TO THE HAND to print."],
    rockstar: ['song.rock', 'Lyric source', 'Say prints a value. Blank lines end blocks.'],
    emojicode: ['main.emojic', 'Emoji source', 'Use 🏁 for the entry point, 🍇 and 🍉 for blocks, and 😀 to print.'],
    false: ['program.f', 'FALSE stack program', 'Square brackets push a function and ! runs it. Use . to print a number.'],
    thue: ['program.thue', 'Rewrite rules', 'Put rules above the bare ::= separator and the initial string below it.'],
    underload: ['program.ul', 'Underload stack program', 'Push text with parentheses, duplicate with :, and print with S.'],
    deadfish: ['program.df', 'Accumulator commands', 'Use i to increment, d to decrement, s to square, and o to print.'],
    slashes: ['program.slashes', 'Substitutions', 'Write /pattern/replacement/ before the text the rule rewrites.'],
    brainflak: ['program.bfl', 'Bracket source', 'Use () for one, {} to pop, [] for stack height, and <> to switch stacks.'],
    hq9: ['program.hq9', 'HQ9+ instructions', 'H says hello, Q prints the source, 9 sings, and + increments a hidden counter.'],
    fractran: ['program.frac', 'Fraction list', 'Set a starting integer, then list fractions in the order they should be tried.'],
    bct: ['program.bct', 'Program bits & data bits', 'Write the program on line 1 and its starting data on line 2.'],
    whenever: ['program.whenever', 'Scheduled statements', 'Number each line. defer waits until its condition becomes false.'],
    hexagony: ['program.hex', 'Hexagonal source', 'Read the source as a hexagon. Spaces are ignored and unused cells are filled with dots.'],
    velato: ['score.velato.txt', 'Note sequence', 'The first note sets the command root. Later notes encode instructions as intervals.']
  };

  const families = {
    web: 'javascript html typescript nodejs jscript php',
    data: 'sql binary r julia awk sed fractran bct',
    visual: 'scratch piet velato',
    systems: 'c cpp masm rust go holyc asm zig nim fortran cobol pascal ada d wat',
    logic: 'scheme prolog forth haskell commonlisp clojure erlang elixir ocaml fsharp',
    terminal: 'bash powershell batch',
    experimental: 'bf ook cow befunge93 funge98 fish malbolge chicken intercal spl chef whitespace unlambda lolcode arnoldc rockstar emojicode false thue underload deadfish slashes brainflak hq9 whenever hexagony'
  };
  const raw = new Set('bf ook cow befunge93 funge98 fish malbolge piet chicken whitespace unlambda spl chef rockstar false thue underload deadfish slashes brainflak hq9 fractran bct hexagony velato binary'.split(' '));
  const input = Object.fromEntries([
    ['Text input', 'basic scheme lolcode rockstar'],
    ['Character input', 'forth fish whitespace unlambda false velato'],
    ['Text or numbers', 'befunge93 funge98 cow piet spl'],
    ['Input bytes', 'bf ook malbolge'],
    ['Program input', 'chicken intercal'],
    ['Numbers', 'chef arnoldc whenever fractran'],
    ['Input records', 'awk'], ['Text to transform', 'sed']
  ].flatMap(([label, ids]) => ids.split(' ').map(id => [id, label])));
  const views = {
    python: ['Python output', 'Python figures'],
    javascript: ['JavaScript console', 'Canvas frames'],
    html: ['Page messages', 'Live page preview', 'Preview page'],
    scratch: ['Sprite messages', 'Sprite stage', 'Run blocks'],
    sql: ['Query results', '', 'Run SQL'],
    binary: ['Base conversions', '', 'Convert'],
    prolog: ['Query output', '', 'Run goals'],
    scheme: ['Evaluation output', '', 'Evaluate'],
    forth: ['Forth output', '', 'Execute words'],
    velato: ['Program output', '', 'Run score'],
    piet: ['Program output', '', 'Run painting'],
    fractran: ['Final integer', '', 'Apply fractions'],
    thue: ['Rewrite output', '', 'Apply rules'],
    bct: ['Tag system result', '', 'Run tag system'],
    whenever: ['Scheduler output', '', 'Run schedule']
  };
  const profiles = Object.fromEntries(Object.entries(specs).map(([id, [file, label, hint]]) => {
    const family = Object.keys(families).find(key => families[key].split(' ').includes(id)) || 'general';
    const [output = 'Program output', screen, action = 'Run'] = views[id] || [];
    return [id, { id, file, label, hint, family, output, screen, action, raw: raw.has(id), input: input[id] }];
  }));

  const keywords = {
    c: 'auto break case char const continue default do double else enum extern float for goto if int long register return short signed sizeof static struct switch typedef union unsigned void volatile while',
    cpp: 'class concept constexpr consteval decltype delete namespace new noexcept nullptr private protected public requires template typename using',
    holyc: 'U0 U8 U16 U32 U64 I8 I16 I32 I64 F64 Bool TRUE FALSE',
    rust: 'as async await break const continue crate dyn else enum false fn for if impl in let loop match mod move mut pub ref return self Self static struct trait true type unsafe use where while',
    java: 'abstract boolean break byte case catch char class continue default do double else enum extends final float for if implements import int interface long new null package private protected public record return short static super switch this throw throws try void while',
    csharp: 'async await bool break class const decimal else enum false foreach get if int internal is namespace new null private public readonly record return set static string struct true using var void while',
    typescript: 'any as asserts boolean declare enum infer interface keyof namespace never number object readonly satisfies string type unknown',
    go: 'break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var',
    kotlin: 'as class companion data else for fun if import in interface is null object package private public return sealed val var when while',
    swift: 'actor as async await case class defer do else enum extension for func guard if import in init let nil private protocol public return struct switch throws var while',
    php: 'echo include require function class namespace use public private protected foreach as if else elseif endif return new null true false',
    ruby: 'alias begin class def do else elsif end ensure false for if in module next nil rescue return self super true unless until when while yield',
    lua: 'and break do else elseif end false for function goto if in local nil not or repeat return then true until while',
    fsharp: 'let rec mutable fun function match with then else type module open member do yield return',
    vbnet: 'Module Sub Function End As Dim Integer String Boolean For Each In To Next Return If Then Else Select Case Imports Public Private New',
    vbscript: 'Sub Function End Dim For Each In To Next If Then Else Set Call Exit Option Explicit',
    basic: 'PRINT INPUT LET IF THEN ELSE FOR TO STEP NEXT WHILE WEND GOTO GOSUB RETURN DIM DATA READ RESTORE END',
    scheme: 'define lambda let let* letrec cond else begin quote quasiquote if and or when unless do set!',
    commonlisp: 'defun defmacro lambda dotimes dolist loop let let* setf setq progn quote if cond t nil',
    clojure: 'def defn defmacro fn let loop recur do if when cond ns require nil',
    forth: 'IF ELSE THEN DO LOOP BEGIN UNTIL WHILE REPEAT VARIABLE CONSTANT DUP DROP SWAP OVER EMIT CR',
    prolog: 'is true fail not once findall forall initialization',
    asm: 'section global extern db dw dd dq equ mov lea push pop call ret syscall xor add sub cmp jmp jne je',
    masm: 'extrn proc endp end db dw dd dq equ mov lea push pop call ret xor add sub cmp jmp jne je ptr',
    haskell: 'case class data deriving do else if import in instance let module newtype of then type where',
    zig: 'const var fn pub while if else return struct enum union switch defer errdefer try catch comptime void',
    nim: 'proc func let var const for while if elif else in of import type object block return',
    erlang: 'after begin case catch end fun if of receive try when',
    elixir: 'def defmodule defp do end fn case cond for if else receive unless with',
    ocaml: 'let rec and in fun function match with type module open begin end of if then else',
    r: 'function for in if else repeat while next break NULL NA TRUE FALSE',
    julia: 'function for in if elseif else end while begin let struct module using import local global return',
    fortran: 'program subroutine function implicit none integer real logical character parameter print do end if then else use contains',
    cobol: 'IDENTIFICATION DIVISION PROGRAM-ID DATA WORKING-STORAGE SECTION PROCEDURE PIC VALUE DISPLAY PERFORM VARYING FROM BY UNTIL END-PERFORM STOP RUN',
    pascal: 'program unit uses interface implementation var const type procedure function begin end integer for to do if then else',
    ada: 'with use procedure function is begin end loop for in if then else type declare package body',
    d: 'module import void auto foreach in out if else for while class struct immutable return',
    crystal: 'def class struct module do end if else unless nil true false require',
    scala: 'def val var object class trait extends given using match case if then else import for yield',
    dart: 'class const final void int double var dynamic for in if else import async await return',
    wat: 'module func export import param result local global memory table i32 i64 f32 f64',
    perl: 'use my our local sub print printf foreach for if else elsif unless while until',
    awk: 'BEGIN END print printf if else for while next exit',
    lolcode: 'HAI KTHXBYE BTW VISIBLE GIMMEH ITZ VISIBLE FOUND MKAY OIC',
    intercal: 'PLEASE DO GIVE UP READ OUT WRITE IN NEXT FORGET RESUME',
    whenever: 'defer again print read'
  };
  const aliases = { python: 'py', javascript: 'js', nodejs: 'js', jscript: 'js', typescript: 'js', bash: 'sh' };
  const insensitive = new Set('sql basic forth asm masm vbnet vbscript batch fortran cobol ada pascal lolcode intercal'.split(' '));
  const symbolRules = {
    bf: /[+\-<>[\].,]/g, ook: /Ook[.!?]/g, cow: /[mMoO]{3}/g,
    deadfish: /[idso]/g, bct: /[01]/g, hq9: /[HQ9+]/g,
    brainflak: /#.*$|[()[\]{}<>]/gm,
    velato: /\/\/.*$|;.*$|\b[A-Ga-g][#sb♯♭]?(?:-?\d)?(?=$|[\s,])/gm,
    emojicode: /💭.*$|(?:\p{Extended_Pictographic}\uFE0F?)/gmu
  };
  function grammar(id, comment) {
    const lang = aliases[id] || id;
    const extra = (id === 'cpp' || id === 'holyc' || id === 'd' ? keywords.c + ' ' : '') + (keywords[id] || '');
    const blocks = { ocaml: ['(*', '*)'], fsharp: ['(*', '*)'], wat: ['(;', ';)'], false: ['{', '}'] };
    return {
      lang, extra, insensitive: insensitive.has(id), symbols: symbolRules[id],
      line: id === 'lolcode' ? 'BTW' : id === 'wat' ? ';;' : id === 'ocaml' ? '' : comment,
      block: blocks[id] || (comment === '//' || id === 'sql' || id === 'php' ? ['/*', '*/'] : null)
    };
  }

  function convert(code) {
    const columns = ['Decimal', 'Binary', 'Hex'];
    const rows = [];
    for (const [index, line] of code.split('\n').entries()) {
      const value = line.trim();
      if (!value) continue;
      if (!/^[+-]?(?:0b[01]+|0x[\da-f]+|\d+)$/i.test(value)) {
        return { ok: false, error: 'Line ' + (index + 1) + ' needs a decimal, 0b binary, or 0x hex integer.' };
      }
      const n = BigInt(value.replace(/^[+-]/, ''));
      const sign = value.startsWith('-') && n ? '-' : '';
      rows.push([sign + n, sign + '0b' + n.toString(2), sign + '0x' + n.toString(16).toUpperCase()]);
    }
    return { ok: true, stdout: [columns, ...rows].map(row => row.join('\t')).join('\n'), tables: [{ columns, rows }] };
  }

  function sourceRows(code, id) {
    let offset = 0;
    return code.split('\n').flatMap(line => {
      const start = offset;
      offset += line.length + 1;
      if (id === 'piet') {
        line = line.trimEnd();
        if (!line || /^\s*\/\//.test(line)) return [];
      }
      return [{ line, start }];
    });
  }

  const colourNames = ['red', 'yellow', 'green', 'cyan', 'blue', 'magenta'];
  const colours = Object.fromEntries([...('rygcbmRYGCBM123456')].map((symbol, i) => {
    const level = Math.floor(i / 6), hue = i % 6;
    const colour = colourNames[hue];
    const name = level === 1 ? colour[0].toUpperCase() + colour.slice(1) : (level === 0 ? 'Light ' : 'Dark ') + colour;
    return [symbol, { name, fill: 'hsl(' + (hue * 60) + ' 100% ' + [87, 50, 37][level] + '%)' }];
  }));
  colours['.'] = { name: 'White', fill: '#fff' };
  colours['#'] = { name: 'Black', fill: '#151515' };
  const pietColour = symbol => colours[({ W: '.', w: '.', K: '#', k: '#', ' ': '#' })[symbol] || symbol];

  const tokens = {
    bf: ['Move left|<', 'Move right|>', 'Increment|+', 'Decrement|-', 'Read|,', 'Print|.', 'Start loop|[', 'End loop|]'],
    ook: ['Move right|Ook. Ook?', 'Move left|Ook? Ook.', 'Increment|Ook. Ook.', 'Decrement|Ook! Ook!', 'Read|Ook. Ook!', 'Print|Ook! Ook.', 'Start loop|Ook! Ook?', 'End loop|Ook? Ook!'],
    cow: ['Move left|mOo', 'Move right|moO', 'Increment|MoO', 'Decrement|MOo', 'Character I/O|Moo', 'Zero|OOO'],
    deadfish: ['Increment|i', 'Decrement|d', 'Square|s', 'Print|o'],
    hq9: ['Hello|H', 'Quine|Q', 'Song|9', 'Increment|+'],
    bct: ['Zero|0', 'One|1'],
    binary: ['Binary prefix|0b', 'Hex prefix|0x'],
    whitespace: ['Space| ', 'Tab|\t', 'Line feed|\n'],
    brainflak: ['One|()', 'Pop|{}', 'Height|[]', 'Swap stacks|<>'],
    false: ['Function|[]', 'Call|!', 'Print number|.', 'Print character|,'],
    underload: ['Duplicate|:', 'Concatenate|*', 'Print|S', 'Execute|^'],
    thue: ['Rule operator|::=', 'Print replacement|~'],
    fractran: ['Fraction separator|/']
  };
  const sections = {
    spl: /^\s*(act\s|scene\s|\[(?:enter|exit|exeunt)\b)/i,
    chef: /^\s*(ingredients|method|serves \d+|cooking time|pre-heat)/i,
    cobol: /^\s*(\w+ DIVISION|[\w-]+ SECTION)\./i,
    masm: /^\s*(\.(?:data|code|const)\b|\w+\s+proc\b)/i,
    asm: /^\s*(section\b|global\b|[\w.]+:)/i,
    prolog: /^\s*(:-\s*initialization\b|[a-z][\w]*(?:\(|\s*:-))/,
    basic: /^\s*(?:\d+\s+)?(?:data|input|gosub|return|end)\b/i,
    whenever: /^\s*\d+\s+/
  };
  const grids = new Set(['piet', 'befunge93', 'funge98', 'fish', 'hexagony']);
  const tape = new Set(['bf', 'ook', 'cow']);
  // Generic typing helpers are disabled for raw source and replaced with literal insertion where needed.
  function replace(ed, value, start = ed.selectionStart, end = ed.selectionEnd) {
    const before = ed.value;
    if (ed.maxLength >= 0 && before.length - (end - start) + value.length > ed.maxLength) return;
    ed.focus({ preventScroll: true });
    ed.setSelectionRange(start, end);
    if (before.slice(start, end) === value) { ed.setSelectionRange(start + value.length, start + value.length); return; }
    document.execCommand('insertText', false, value);
    if (ed.value === before) {
      ed.setRangeText(value, start, end, 'end');
      ed.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }
  function el(tag, cls, value) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (value !== undefined) node.textContent = value;
    return node;
  }
  function button(text, action) {
    const node = el('button', 'ib', text);
    node.type = 'button';
    node.onclick = action;
    return node;
  }
  function selectSource(ed, start, end) {
    ed.focus({ preventScroll: true });
    window.CodeEd?.of(ed)?.reveal(start);
    ed.setSelectionRange(start, end);
  }
  function paintTables(host, tables) {
    host.replaceChildren();
    let budget = 500;
    for (const [index, result] of (tables || []).entries()) {
      const table = el('table', 'pl-results-table');
      table.createCaption().textContent = tables.length > 1 ? 'Result ' + (index + 1) : 'Result';
      const head = table.createTHead().insertRow();
      for (const name of result.columns) {
        const th = el('th', '', name); th.scope = 'col'; head.append(th);
      }
      const body = table.createTBody();
      const visible = Math.min(result.rows.length, budget, 200);
      budget = Math.max(0, budget - visible - 1);
      for (const row of result.rows.slice(0, visible)) {
        const tr = body.insertRow();
        for (const value of row) tr.insertCell().textContent = value;
      }
      const scroll = el('div', 'pl-result-scroll'); scroll.append(table); host.append(scroll);
      if (!result.rows.length) host.append(el('p', 'small mute', '0 rows'));
      else if (visible !== result.rows.length) host.append(el('p', 'small mute', 'Showing ' + visible + ' of ' + result.rows.length + ' rows. Open plain text for the full result.'));
      if (!budget && index < tables.length - 1) {
        host.append(el('p', 'small mute', 'Open plain text for the remaining results.'));
        break;
      }
    }
  }

  function gridTools(host, ed, id) {
    const isPiet = id === 'piet', isHex = id === 'hexagony';
    let paint = 'R';
    const board = el('div', 'pl-playfield'), status = el('div', 'small mute');
    if (isPiet) {
      board.dataset.codel = '';
      const palette = el('div', 'pl-palette');
      palette.setAttribute('role', 'group');
      palette.setAttribute('aria-label', 'Piet colours');
      for (const [symbol, colour] of Object.entries(colours)) {
        const choice = button(symbol, () => {
          paint = symbol;
          for (const pick of palette.children) pick.setAttribute('aria-pressed', String(pick === choice));
        });
        choice.style.setProperty('--pl-codel', colour.fill);
        choice.title = colour.name;
        choice.setAttribute('aria-label', colour.name);
        choice.setAttribute('aria-pressed', String(symbol === paint));
        palette.append(choice);
      }
      const dimensions = el('div', 'pl-source-actions');
      dimensions.append(button('Add row', () => {
        const rows = sourceRows(ed.value, id);
        const width = Math.max(1, ...rows.map(r => r.line.length));
        replace(ed, (ed.value && !ed.value.endsWith('\n') ? '\n' : '') + '#'.repeat(width), ed.value.length, ed.value.length);
      }), button('Add column', () => {
        const rows = sourceRows(ed.value, id);
        if (!rows.length) {
          replace(ed, (ed.value && !ed.value.endsWith('\n') ? '\n' : '') + '#', ed.value.length, ed.value.length);
          return;
        }
        const width = Math.max(...rows.map(r => r.line.length));
        const extra = rows.reduce((sum, row) => sum + width - row.line.length + 1, 0);
        if (ed.value.length + extra > ed.maxLength) return;
        let start = 0;
        const text = [];
        for (const row of rows) {
          const end = row.start + row.line.length;
          text.push(ed.value.slice(start, end), '#'.repeat(width - row.line.length + 1));
          start = end;
        }
        text.push(ed.value.slice(start));
        replace(ed, text.join(''), 0, ed.value.length);
      }));
      host.append(palette, dimensions);
    }
    host.append(status, board);
    function draw() {
      const oldTop = board.scrollTop, oldLeft = board.scrollLeft;
      const oldCell = board.contains(document.activeElement) ? document.activeElement.dataset.cell : '';
      board.replaceChildren();
      const rows = sourceRows(ed.value, id);
      const width = Math.max(0, ...rows.map(r => r.line.length));
      if (isHex) {
        const cells = [...ed.value.matchAll(/\S/g)];
        const size = cells.length ? Math.ceil((3 + Math.sqrt(12 * cells.length - 3)) / 6) : 1;
        status.textContent = cells.length + ' source cells' + (size > 13 ? ' · partial view' : '') + ' · select a symbol to locate it in source';
        for (let y = 0, at = 0; y < Math.min(2 * size - 1, 25); y++) {
          const row = el('div', 'pl-playfield-row pl-hex-row');
          const count = size + Math.min(y, 2 * size - 2 - y);
          for (let x = 0; x < Math.min(count, 90); x++) {
            const cell = cells[at + x];
            const tile = cell ? button(cell[0], () => selectSource(ed, cell.index, cell.index + 1)) : el('span', 'pl-cell', '.');
            if (cell) {
              tile.dataset.cell = y + ':' + x;
              tile.tabIndex = x === 0 && y === 0 ? 0 : -1;
            }
            row.append(tile);
          }
          at += count;
          board.append(row);
        }
        return;
      }
      const clipped = rows.length > 25 || width > 90;
      status.textContent = width + ' columns × ' + rows.length + ' rows' + (clipped ? ' · showing up to 90 × 25' : '');
      for (const [y, { line, start }] of rows.slice(0, 25).entries()) {
        const row = el('div', 'pl-playfield-row');
        const end = Math.min(isPiet ? width : line.length, 90);
        for (let x = 0; x < end; x++) {
          const symbol = line[x] ?? '#';
          const cell = button(isPiet ? symbol : symbol === ' ' ? '·' : symbol, () => {
            if (isPiet) {
              const current = sourceRows(ed.value, id)[y];
              if (!current) return;
              const length = current.line.length;
              return replace(ed, '#'.repeat(Math.max(0, x - length)) + paint,
                current.start + Math.min(x, length), current.start + Math.min(x + 1, length));
            }
            selectSource(ed, start + x, start + x + 1);
          });
          cell.dataset.cell = y + ':' + x;
          cell.tabIndex = x === 0 && y === 0 ? 0 : -1;
          const colour = isPiet && pietColour(symbol);
          if (colour) cell.style.setProperty('--pl-codel', colour.fill);
          cell.setAttribute('aria-label', 'Row ' + (y + 1) + ', column ' + (x + 1) + ', ' + (colour?.name || (symbol === ' ' ? 'space' : symbol)));
          row.append(cell);
        }
        board.append(row);
      }
      board.scrollTop = oldTop;
      board.scrollLeft = oldLeft;
      if (oldCell) board.querySelector('[data-cell="' + oldCell + '"]')?.focus();
    }
    board.addEventListener('keydown', event => {
      const delta = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[event.key];
      const cell = event.target.dataset.cell;
      if (!delta || !cell) return;
      const [y, x] = cell.split(':').map(Number);
      const next = board.querySelector('[data-cell="' + (y + delta[0]) + ':' + (x + delta[1]) + '"]');
      if (next) { event.preventDefault(); event.target.tabIndex = -1; next.tabIndex = 0; next.focus(); }
    });
    return draw;
  }

  function mount(host, ed, id) {
    if (!host) return;
    const palette = tokens[id];
    if (palette) {
      const actions = el('div', 'pl-source-actions');
      for (const item of palette) {
        const [label, symbol] = item.split('|');
        const token = button(id === 'whitespace' ? label : symbol, () => {
          const spaced = id === 'ook' || id === 'cow';
          const before = ed.value[ed.selectionStart - 1], after = ed.value[ed.selectionEnd];
          replace(ed, (spaced && before && !/\s/.test(before) ? ' ' : '') + symbol + (spaced && (!after || !/\s/.test(after)) ? ' ' : ''));
        });
        token.title = label;
        token.setAttribute('aria-label', label);
        actions.append(token);
      }
      host.append(actions);
    }
    let draw;
    if (grids.has(id)) draw = gridTools(host, ed, id);
    if (sections[id]) {
      const field = el('label', 'pl-outline small', 'Jump to section');
      const select = el('select');
      field.append(select); host.append(field);
      select.onchange = () => {
        const option = select.selectedOptions[0];
        selectSource(ed, +option.value, +option.dataset.end);
        select.selectedIndex = 0;
      };
      draw = () => {
        select.replaceChildren(el('option', '', 'Select a line…'));
        select.firstChild.disabled = true;
        const rows = sourceRows(ed.value, id);
        for (const [index, row] of rows.entries()) {
          if (!sections[id].test(row.line)) continue;
          const option = el('option', '', (index + 1) + '  ' + row.line.trim().slice(0, 70));
          option.value = row.start;
          option.dataset.end = row.start + row.line.length;
          select.append(option);
          if (select.length > 60) break;
        }
        select.disabled = select.length < 2;
      };
    }
    if (id === 'whitespace' || id === 'chicken' || tape.has(id)) {
      const readout = el(id === 'whitespace' ? 'pre' : 'div', 'pl-source-readout');
      readout.setAttribute('aria-label', id === 'whitespace' ? 'Visible whitespace' : 'Instruction count');
      host.append(readout);
      draw = () => {
        if (id === 'whitespace') {
          const significant = ed.value.replace(/[^ \t\n]/g, '');
          readout.textContent = significant.slice(0, 1500).replace(/[ \t\n]/g, c => ({ ' ': '·', '\t': '→', '\n': '↵\n' }[c])) + (significant.length > 1500 ? '\n…' : '');
        } else if (id === 'chicken') {
          const lines = ed.value.split('\n');
          readout.textContent = lines.slice(0, 36).map((line, i) => (i + 1) + ' → ' + (line.match(/\bchicken\b/g) || []).length).join('  ·  ') + (lines.length > 36 ? '  …' : '');
        } else {
          const count = id === 'bf' ? (ed.value.match(/[+\-<>[\].,]/g) || []).length : id === 'ook'
            ? Math.floor((ed.value.match(/Ook[.!?]/g) || []).length / 2)
            : (ed.value.match(/[mMoO]{3}/g) || []).filter(op => /^(?:moo|mOo|moO|mOO|Moo|MOo|MoO|MOO|OOO|MMM|OOM|oom)$/.test(op)).length;
          readout.textContent = count + (count === 1 ? ' instruction' : ' instructions');
        }
      };
    }
    if (draw) {
      let update;
      ed.addEventListener('input', () => {
        clearTimeout(update);
        update = setTimeout(() => { if (host.isConnected) draw(); }, 50);
      });
      draw();
    }
  }
  const hasTools = id => !!(tokens[id] || sections[id] || grids.has(id) || tape.has(id) || id === 'chicken');
  const api = { profiles, grammar, hasTools, mount, replace, convert, sourceRows, paintTables };
  root.PlayWorkspaces = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
