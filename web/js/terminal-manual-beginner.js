// Short, safe first examples for the terminal manual. Detailed reference pages are stored separately.
(() => {
  const pages = {};
  const add = (shell, command, title, meaning, example, result, steps = [], options = {}) => {
    (pages[shell] ||= {})[command] = { title, meaning, example, result, steps, options };
  };

  add('bash', 'ls', 'Show my files', 'See the files and folders in the place you are looking at right now.',
    'ls', 'You get a list of names. An empty folder may show a blank line.', [], {
      '-a': 'Show hidden names too. Hidden names start with a dot.', '-l': 'Show more about each file, like who can read it.', '-la': 'Show hidden names with the extra details.'
    });
  add('bash', 'pwd', 'Where am I?', 'Show the name and location of the folder you are in now.',
    'pwd', 'You see a path such as /home/dev. Each slash separates one folder name from the next.');
  add('bash', 'cd', 'Go to another folder', 'Move to a different folder so the next command starts there.',
    'cd ..', 'You move up one folder. Type pwd to see where you are now.', [['cd', 'Move to a folder.'], ['..', 'Go up one folder.']], {
      '..': 'Go up one folder.', '~': 'Go to your home folder.', '-': 'Go back to the folder you were in before.'
    });
  add('bash', 'grep', 'Find a word', 'Look through lines of text. Show the lines with the word you asked for.',
    'echo Apple | grep -in apple', 'You see 1:Apple.', [
      ['echo Apple', 'Make one line of text with the word Apple.'],
      ['|', 'Pass that line to the next command.'],
      ['grep -in apple', 'Find apple, ignore capital letters, and write the line number.']
    ], {
      '-i': 'Ignore differences between capital and small letters. Apple and apple both match.',
      '-n': 'Show the original line number. The first line is line 1.',
      '-v': 'Show the lines that do not match.', '-c': 'Count the matching lines.',
      '-r, -R': 'Look inside the smaller folders too.', '-H': 'Show the file name next to a match.',
      '-o': 'Show only the part that matched.', '-q': 'Keep the screen quiet. The exit code tells you if there was a match.',
      '-l': 'Show the names of files that have a match.', '-F': 'In GNU grep, read the pattern as plain text.'
    });
  add('bash', 'echo', 'Show a message', 'Write the words you give the terminal.',
    'echo hello', 'You see hello.', [['echo', 'Show the words that follow.'], ['hello', 'The words to show.']], {
      '-n': 'Keep the cursor on the same line after the words.', '-e': 'Read marks like \\n as a new line.', '-E': 'Show marks like \\n as written.'
    });
  add('bash', 'cat', 'Read a file', 'Show the words inside a file. Pick a file name from ls first.', '', '', [],
    { '-n': 'Show a number next to every line.', '-b': 'Add numbers to lines with text.', '-E': 'Show a dollar sign where a line ends.' });
  add('bash', 'chmod', 'Choose who can read a file', 'Change what people can do with a file, like read it or change it.', '', '', [],
    { 'u+r': 'Let the owner read the file. u means owner, + means add, and r means read.' });
  add('bash', 'pipes & chaining', 'Send words to another command', 'A pipe takes the words from one command and gives them to the next one.',
    'echo apple | wc -w', 'The answer is 1 because there is one word.',
    [['echo apple', 'Make a line with one word.'], ['|', 'Send the line to wc.'], ['wc -w', 'Count the words.']]);
  add('bash', 'tree', 'See every folder as a tree', 'Draw your folders and files as an indented tree so you can see the whole layout at once.',
    'tree -L 2', 'Shows folders and files up to 2 levels deep.', [['tree', 'Draw the folder tree.'], ['-L 2', 'Stop after 2 folder levels.']], {
      '-a': 'Include hidden dot-files.', '-d': 'Show directories only (hide files).', '-L N': 'Limit depth to N directory levels.', '-f': 'Print the full relative path for each entry.'
    });
  add('bash', 'find', 'Search for files by name', 'Walk every folder below you and print paths matching a name or type.',
    'find . -name "*.txt"', 'Prints every .txt file below the current folder.', [['find .', 'Start from this folder.'], ['-name "*.txt"', 'Match filenames ending in .txt.']], {
      '-name PAT': 'Match filenames using wildcards (quote them).', '-iname PAT': 'Case-insensitive filename match.', '-type f': 'Match files only (-type d for folders).', '-maxdepth N': 'Limit search depth to N folders.'
    });

  add('zsh', 'ls', 'Show my files', 'List the files and folders in your current macOS folder.',
    'ls -la', 'Prints permissions, sizes, dates, and hidden files such as .zshrc.', [['ls', 'List directory entries.'], ['-la', 'Long format (-l) plus hidden dotfiles (-a).']], {
      '-a': 'Include hidden files beginning with a dot.', '-l': 'Long listing with permissions, owner, size, and date.', '-la': 'Combine -l and -a.'
    });
  add('zsh', 'pwd', 'Where am I?', 'Print the full path of your current macOS folder (such as /Users/moundshroud).', 'pwd', 'Shows your current working directory.');
  add('zsh', 'cd', 'Go to another folder', 'Change into another folder. Use ~ for home, .. for parent, or - for the previous folder.', 'cd ..', 'Moves up one directory.', [['cd', 'Change directory.'], ['..', 'Parent folder.']], {
    '..': 'Go up one folder.', '~': 'Go to your home folder.', '-': 'Jump back to the previous folder.'
  });
  add('zsh', 'sw_vers', 'Check macOS version', 'Show the macOS product name, release version, and build number.', 'sw_vers', 'Prints ProductName, ProductVersion, and BuildVersion.', [], {
    '-productName': 'Print only the product name.', '-productVersion': 'Print only the version number.', '-buildVersion': 'Print only the build identifier.'
  });
  add('zsh', 'brew', 'Manage Homebrew packages', 'List, search, install, or inspect macOS Homebrew command-line packages.', 'brew list', 'Shows every installed Homebrew package.', [['brew', 'Homebrew package manager.'], ['list', 'Show installed formulae.']], {
    'list': 'List installed packages.', 'search': 'Search available formulae.', 'install': 'Install a formula.', 'info': 'Show package details.', 'doctor': 'Check Homebrew health.'
  });
  add('zsh', 'mdfind', 'Spotlight search', 'Search files by name or content from the terminal, just like macOS Spotlight.', 'mdfind todo', 'Prints every file matching todo.', [['mdfind', 'Spotlight CLI search.'], ['todo', 'Keyword to find in filenames or contents.']], {
    '-name': 'Match filenames only.', '-onlyin DIR': 'Restrict search to one folder.'
  });
  add('zsh', 'pbcopy', 'Copy & paste clipboard', 'Pipe any command’s output into pbcopy to put it on the clipboard, then run pbpaste to print it back.', 'echo hello | pbcopy && pbpaste', 'Copies hello to the clipboard and pastes it back.', [
    ['echo hello', 'Produce the text hello.'], ['| pbcopy', 'Copy it into the clipboard.'], ['&& pbpaste', 'Paste it back to the screen.']
  ]);
  add('zsh', 'tree', 'See every folder as a tree', 'Draw folders and files as an indented UTF-8 tree.', 'tree -L 2', 'Shows folders and files up to 2 levels deep.', [['tree', 'Draw folder tree.'], ['-L 2', 'Limit depth to 2 levels.']], {
    '-a': 'Include hidden dotfiles.', '-d': 'Directories only.', '-L N': 'Maximum folder depth.'
  });
  add('zsh', 'setopt', 'Configure Zsh options', 'View currently enabled Zsh options or turn options like autocd and extendedglob on.', 'setopt', 'Lists every enabled Zsh option.');
  add('zsh', 'print', 'Print text the Zsh way', 'Zsh’s built-in output command: print one item per line (-l) or expand prompt tokens (-P).', 'print -l one two', 'Prints one and two on separate lines.', [['print', 'Zsh print builtin.'], ['-l', 'One argument per line.']], {
    '-l': 'Print each argument on its own line.', '-n': 'Do not print a trailing newline.', '-r': 'Raw output (ignore backslashes).', '-P': 'Expand Zsh prompt sequences (%n, %m, %~).'
  });
  add('zsh', 'whence', 'Find what a command is', 'Ask Zsh whether a name is a builtin, alias, function, or executable path.', 'whence -v ls', 'Explains where ls comes from.', [['whence', 'Zsh command locator.'], ['-v', 'Verbose description.']], {
    '-v': 'Verbose description.', '-w': 'Print category (builtin, alias, command).', '-p': 'Search PATH only.'
  });
  add('zsh', 'grep', 'Find a word', 'Search files or piped output line by line for a pattern.', 'echo Apple | grep -in apple', 'Shows 1:Apple.', [
    ['echo Apple', 'Produce one line.'], ['|', 'Pipe to grep.'], ['grep -in apple', 'Case-insensitive (-i) with line numbers (-n).']
  ], { '-i': 'Ignore case.', '-n': 'Show line numbers.', '-r': 'Search subfolders.', '-c': 'Count matching lines.', '-v': 'Invert match.' });

  add('powershell', 'get-childitem', 'Show my files', 'See the names of the files and folders where you are now.', 'Get-ChildItem',
    'You get a list of files and folders.', [], { '-Force': 'Show hidden names too.', '-Recurse': 'Look inside smaller folders too.', '-Filter PATTERN': 'Match names like *.txt.' });
  add('powershell', 'get-location', 'Where am I?', 'Show the path to the folder you are in.', 'Get-Location', 'You see a folder path, such as C:\\Users\\solver.');
  add('powershell', 'set-location', 'Go to another folder', 'Move to another folder (aliases: cd, sl).', 'Set-Location ..', 'Moves up one folder.', [['Set-Location', 'Change current directory.'], ['..', 'Parent folder.']]);
  add('powershell', 'select-string', 'Find a word', 'Show lines that match the word you give it (alias: sls).', '', '', [],
    { '-Pattern PATTERN': 'Give it a word or pattern to find.', '-Path PATH': 'Tell it which file to read.', '-CaseSensitive': 'Require exact uppercase/lowercase match.' });
  add('powershell', 'get-content', 'Read a file', 'Show what is written inside a file (aliases: gc, cat, type).', '', '', [],
    { '-TotalCount N': 'Read only the first N lines.', '-Tail N': 'Read only the last N lines.', '-Raw': 'Read the entire file as one string.' });
  add('powershell', 'where-object', 'Filter pipeline objects', 'Keep only the rows whose property passes a test (aliases: where, ?).',
    'Get-Service | Where-Object Status -eq Running', 'Shows only running services.', [['Get-Service', 'Emit service objects.'], ['| Where-Object Status -eq Running', 'Keep rows where Status equals Running.']],
    { '-eq / -ne': 'Equal / not equal.', '-gt / -lt': 'Greater than / less than.', '-like': 'Wildcard pattern match.', '-match': 'Regular expression match.' });
  add('powershell', 'select-object', 'Pick columns or top rows', 'Keep chosen columns or only the first/last N rows (alias: select).',
    'Get-Process | Select-Object -First 3', 'Shows the first 3 running processes.', [], { '-First N': 'Keep only the first N items.', '-Last N': 'Keep only the last N items.', '-Property': 'Pick specific columns.', '-Unique': 'Remove duplicates.' });
  add('powershell', 'get-process', 'See running programs', 'List running processes with Id, Name, and CPU time (aliases: ps, gps).',
    'Get-Process | Sort-Object CPU -Descending | Select-Object -First 5', 'Shows the 5 busiest processes.');
  add('powershell', 'tree', 'See every folder as a tree', 'Draw the folder hierarchy as an indented tree.', 'tree', 'Displays the folder layout.');

  add('cmd', 'dir', 'Show my files', 'See the files and folders where you are now.', 'dir', 'You get a list of names.', [],
    { '/a': 'Show hidden names too.', '/s': 'Look inside smaller folders too.', '/b': 'Show just the list of names.' });
  add('cmd', 'cd', 'Where am I?', 'See where you are now. Give cd a folder name when you want to move there.', 'cd', 'You see the path to your folder.', [],
    { '/d': 'Change drive letter and directory at the same time.' });
  add('cmd', 'findstr', 'Find a word', 'Show lines matching a word or regex pattern.', '', '', [],
    { '/i': 'Ignore capital letters.', '/n': 'Show line numbers.', '/s': 'Search subdirectories too.', '/c:TEXT': 'Match literal phrase including spaces.' });
  add('cmd', 'type', 'Read a file', 'Show what is written inside a file. Pick a file name from dir first.');
  add('cmd', 'tree', 'See every folder as a tree', 'Draw the folder tree underneath your current folder.', 'tree', 'Shows subfolders as a tree.', [],
    { '/f': 'Include filenames inside each folder.', '/a': 'Use plain ASCII characters instead of box-drawing lines.' });
  add('cmd', 'tasklist', 'See running programs', 'List running Windows processes with PID and memory usage.', 'tasklist', 'Shows every active process.', [],
    { '/v': 'Verbose output with window titles and CPU time.', '/svc': 'Show hosted Windows services.', '/fi FILTER': 'Filter rows (e.g. /fi "status eq running").' });
  add('cmd', 'ipconfig', 'Check network & IP', 'Show IPv4/IPv6 addresses, subnet masks, and default gateway.', 'ipconfig', 'Prints adapter IP addresses.', [],
    { '/all': 'Full adapter details including MAC and DNS.', '/flushdns': 'Clear the Windows DNS resolver cache.' });
  add('cmd', 'certutil', 'Hash or Base64 a file', 'Compute SHA256/MD5 file hashes or encode/decode Base64.', 'certutil -hashfile notes.txt SHA256', 'Prints the SHA-256 fingerprint of notes.txt.', [],
    { '-hashfile': 'Hash a file with SHA256, SHA1, or MD5.', '-encode': 'Encode a file to Base64.', '-decode': 'Decode a Base64 file back.' });

  add('python', 'print', 'Show a message', 'Ask Python to show you some text or a number.', 'print("hello")', 'You see hello.',
    [['print', 'Show something on the screen.'], ['"hello"', 'The quote marks tell Python this is a piece of text.']]);
  add('python', 'len', 'Count the letters', 'Find out how many letters or items are in something.', 'len("cat")', 'You see 3.');
  add('python', 'sum', 'Add some numbers', 'Add all the numbers in a list.', 'sum([1, 2, 3])', 'You see 6.');

  add('node', 'expressions', 'Add some numbers', 'Type a little math problem and let JavaScript work it out.', '2 + 2', 'You see 4.');
  add('node', 'console.log', 'Show a message', 'Ask JavaScript to write a message to the terminal.', 'console.log("hello")', 'You see hello.',
    [['console.log', 'Show a message.'], ['"hello"', 'The quote marks tell JavaScript these are words.']]);
  pages.node['console.log'].sandboxOnly = true;
  add('node', 'buffer.from', 'Read encoded text', 'Turn letters into bytes, then show those bytes as readable text.');

  add('sql', 'show tables', 'See the tables', 'Look at the names of the tables you can read.', 'SHOW TABLES;', 'You see table names. Pick one to use with SELECT.');
  add('sql', 'select', 'Read from a table', 'Pick the columns you want to see. A table holds information in rows and columns.',
    '', '', [], { 'WHERE': 'Keep only rows that pass your check.', 'LIMIT N': 'Show up to this many rows.', 'ORDER BY': 'Choose the order of the rows.' });
  add('sql', 'where', 'Pick rows that match', 'Keep the rows that pass a check, like a name matching the one you asked for.');
  add('sql', 'order by', 'Put rows in order', 'Sort the rows using one column, such as a name or a number.', '', '', [],
    { 'ASC': 'Go from small to big, or A to Z.', 'DESC': 'Go from big to small, or Z to A.' });

  add('git', 'git status', 'See what changed', 'Check your work and see which changes are ready to save.', 'git status',
    'Git describes the current work when a project is open.');
  add('git', 'git log', 'See what was saved', 'Read the list of changes that have already been saved in Git.', 'git log --oneline',
    'You get one short line per saved change, if the project has any.', [], { '--oneline': 'Show one short line for each saved change.' });

  add('docker', 'docker ps', 'See what is running', 'Look for containers. A container is a small space where an app can run.',
    'docker ps -a', 'You see containers in this playground. Some may be stopped.', [], { '-a': 'Show stopped containers as well as running ones.' });
  add('docker', 'docker logs', 'Read an app’s messages', 'See what a container has written. Pick a container name from docker ps -a first.');

  add('network', 'dig', 'Look up an address', 'A name can point to a number called an IP address. Look it up using the playground’s pretend network.',
    'dig api.internal', 'You see what this pretend network knows about the name. The name may be missing in your puzzle.',
    [], { '+short': 'Show a short answer with less extra text.' });
  add('network', 'ping', 'Check for a reply', 'Ask a computer in the playground’s pretend network to send back a short reply.');

  add('crypto', 'base64', 'Change how words are written', 'Write text using a different set of letters. You can change it back.', 'base64 hello',
    'You see aGVsbG8=, which is hello written in Base64.', [], { '-d': 'Change Base64 text back to the original text.' });
  add('crypto', 'hex', 'Read a hex message', 'Hex uses two marks to write each byte. Here you can change hex back to text.', 'hex -d 6869',
    'You see hi.', [], { '-d': 'Change hex back to plain text.' });
  add('crypto', 'rot13', 'Turn letters around', 'Move each letter 13 places. Do it twice and you get the first message back.', 'rot13 uryyb', 'You see hello.');

  window.TerminalPlayground.manualBeginner = pages;
})();
