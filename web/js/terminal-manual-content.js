// Original reference text for the Terminal Playground manual. Options describe the named command in context.
(() => {
  const TP = window.TerminalPlayground;
  const pages = Object.create(null);
  const core = 'https://www.gnu.org/software/coreutils/manual/coreutils.html';
  const bash = 'https://www.gnu.org/software/bash/manual/bash.html';
  const grep = 'https://www.gnu.org/software/grep/manual/grep.html';
  const ms = 'https://learn.microsoft.com/windows-server/administration/windows-commands/';
  const ps = 'https://learn.microsoft.com/powershell/scripting/overview';
  const py = 'https://docs.python.org/3/library/functions.html';
  const node = 'https://nodejs.org/api/repl.html';
  const sql = 'https://www.postgresql.org/docs/current/sql-select.html';
  const git = 'https://git-scm.com/docs/';
  const docker = 'https://docs.docker.com/reference/cli/docker/';
  const add = (shell, name, syntax, description, options = [], examples = [], note = '', source = '') => {
    (pages[shell] ||= Object.create(null))[name.toLowerCase()] = { name, syntax, description, options, examples, note, source };
  };
  const example = (command, result) => [command, result];
  const option = (flag, meaning, detail = '') => [flag, meaning, detail];

  add('bash', 'grep', 'grep [options] PATTERN [FILE ...]', [
    'Read text one line at a time and print the lines whose contents match a pattern. With a FILE argument, grep opens the file. With piped input, grep reads what the preceding command wrote.',
    'PATTERN is one argument. Quote it when it includes a space, or when punctuation should reach grep without the shell interpreting it. A comma in the pattern matches a comma in the input. Ignoring case does not ignore punctuation.',
    'The Playground uses JavaScript-style regular expressions. GNU grep’s basic and extended regex modes differ. In the Bash Sandbox, status 0 means a match, 1 means no matches, and 2 means an error.'
  ], [
    option('-i', 'Ignore differences between uppercase and lowercase.', 'For example, error also matches ERROR. Spacing and punctuation must still match.'),
    option('-n', 'Prefix each selected line with its original number.', 'Numbering starts at 1 for each input file. When reading a pipe, numbers refer to the incoming stream.'),
    option('-v', 'Select lines that do not match.', 'Useful for removing blank lines with grep -v "^$".'),
    option('-c', 'Print counts rather than matching text.', 'Counts selected lines. Repeated matching words on one line still contribute one selected line.'),
    option('-r, -R', 'Search inside directories recursively.', 'Use an explicit directory such as projects or . for the current directory. Directory traversal details vary by mode.'),
    option('-H', 'Prefix selected lines with their file names.', 'Available in Bash Sandbox. Input from a pipe has no filename to print.'),
    option('-o', 'Show matching text rather than the full line.', 'The Playground returns the first match on each selected line.'),
    option('-q', 'Suppress output and use exit status to detect a match.', 'Available in Bash Sandbox. Example: grep -q todo notes.txt && echo found.'),
    option('-l', 'List matching file names.', 'Available in Bash Sandbox. It is useful when the file containing a match matters more than the text.'),
    option('-F', 'Treat patterns as fixed strings in GNU grep.', 'Upstream option. Use simple literal patterns without regex punctuation in the Playground.')
  ], [
    example('grep -i -n "error" projects/api.log', 'Shows matches with line numbers, including lines with ERROR in uppercase.'),
    example('cat projects/api.log | grep -i -n "error"', 'Reads the same text from a pipe. Combine the flags as -in if you prefer.'),
    example('printf "%s\\n" "PROD, Verified" "prod verified" | grep -in "prod, verified"', 'Prints 1:PROD, Verified. The second line has no comma, so it does not match.')
  ], 'Start by checking the input with cat or head. An empty result often means the exact pattern is absent. Run pwd if a relative file path fails.', grep);

  add('bash', 'ls', 'ls [-a] [-l] [PATH ...]', 'List a directory or display the specified file. Omit PATH to list your current directory.', [
    option('-a', 'Include names beginning with a dot.', 'Use this when a puzzle mentions a hidden file.'),
    option('-l', 'Use a long listing.', 'Includes permission bits, owner information, size, and the name.'),
    option('-la', 'Combine -l and -a.', 'Shows both metadata and hidden names.')
  ], [example('ls -la', 'Inspect the current directory, including dotfiles.')], 'For the full path of your current directory, use pwd.', core);
  add('bash', 'cd', 'cd [DIRECTORY | -]', 'Change the shell’s current directory. This changes where relative paths start.', [
    option('-', 'Return to the previous working directory.'), option('..', 'Move up one directory level.'), option('~', 'Go to the shell’s home directory.')
  ], [example('cd projects && pwd', 'Changes into projects and prints the new location if cd succeeds.')], 'Absolute paths begin with /. A path such as var/log is relative and changes meaning after cd.', bash);
  add('bash', 'pwd', 'pwd', 'Print the absolute path of the current working directory. Use it to check where a relative filename will be resolved.', [], [example('pwd', 'Prints the current virtual directory, such as /home/dev.')], '', bash);
  add('bash', 'cat', 'cat [options] [FILE ...]', 'Write file contents to standard output in the order listed. With no file or with a lone -, read from standard input.', [
    option('-n', 'Number all output lines.'), option('-b', 'Number nonblank output lines.'), option('-E', 'Show line endings using a dollar sign.'),
    option('-s', 'Squeeze repeated adjacent blank lines.'), option('-T', 'In GNU cat, show tab characters as ^I.'),
    option('-A', 'In Bash Sandbox, mark line endings. GNU cat also makes tabs and other nonprinting characters visible.')
  ], [example('cat notes.txt', 'Read the complete file.'), example('cat notes.txt | grep -n todo', 'Pass the contents to grep.')], 'Use head or tail for large files. An error such as Permission denied comes from reading the file.', core);
  for (const [name, where] of [['head', 'first'], ['tail', 'last']]) {
    add('bash', name, name + ' [-n COUNT | -c BYTES] [FILE]', 'Read the ' + where + ' lines of a file or of piped input. The default count is ten.', [
      option('-n COUNT', 'Choose a line count.', 'For example, -n 3 selects the ' + where + ' three lines.'),
      option('-c BYTES', 'Count bytes instead of lines, as in -c 20.', 'Useful for cutting a binary or a long single line.'),
      option('-COUNT', 'Compact Playground syntax for selecting lines.', '-3 is equivalent to -n 3 in the supplied examples.'),
      option('+N', 'With tail -n +N, start at line N instead of counting from the end.', 'tail -n +2 skips the first line.')
    ], [example(name + ' -n 3 projects/api.log', 'Shows the ' + where + ' three log entries.')], 'Following a live file is beyond the Playground’s static file view.', core);
  }
  add('bash', 'find', 'find [DIRECTORY] [-name PATTERN] [-type f|d] [TESTS] [ACTION]', 'Walk a directory tree and print matching paths. Use find for file names and grep for the text inside files.', [
    option('-name PATTERN', 'Match a basename against a wildcard.', 'Quote a pattern like "*.log" so find receives the wildcard itself.'),
    option('-iname PATTERN', 'Match a name without case sensitivity.'), option('-type f', 'Select regular files.'), option('-type d', 'Select directories.'),
    option('-maxdepth N, -mindepth N', 'Limit how far below the start folder find walks.', 'Use -maxdepth 1 to stay in the folder you named.'),
    option('-path PATTERN', 'Match the whole printed path instead of just the name.', 'find . -path "*log*" finds anything whose path mentions log.'),
    option('-size +N, -empty', 'Select by size (c bytes, k, M) or for empty files and folders.'),
    option('-not TEST, ! TEST, -a, -o', 'Negate a test, combine two with and, or combine two with or.', 'find . -not -name "*.txt" -type f lists the files that are not text files.'),
    option('-exec CMD {} \\;', 'Run a command for every match, with {} replaced by the path.', 'find . -name "*.md" -exec cat {} \\; reads every match.'),
    option('-delete, -print, -printf FORMAT, -ls', 'Remove matches, or choose the output format.', 'find /tmp -name "*.tmp" -delete removes the matches. -printf "%f\\n" prints just the names.')
  ], [example('find . -name "*.log"', 'Look below the current directory for filenames ending in .log.'), example('find . -maxdepth 1 -type f -empty', 'List the empty files directly in the current folder.')], '', 'https://www.gnu.org/software/findutils/manual/html_mono/find.html');
  add('bash', 'chmod', 'chmod [options] MODE PATH ...', 'Change permission bits. A symbolic mode selects a class, operation, and permission. An octal mode describes groups of permission bits for owner, group, and others.', [
    option('u+r', 'Add read access for the owner.', 'u selects the owner, + adds one bit, and r means read. The other bits are preserved.'),
    option('u-r, g+w, o=', 'Remove, add, or replace selected permissions.', '- removes a bit. = sets the selected class to the specified bits. a means all classes.'),
    option('644, 600', 'Set the ordinary bits with octal digits.', 'Each digit is read 4 + write 2 + execute 1. 644 gives the owner read/write and everyone else read.'),
    option('-R', 'Apply the change recursively.', 'Changes the directory and items below it.'),
    option('-c', 'Report changed modes.'), option('-v', 'Report each processed path.'), option('-f', 'Suppress access diagnostics where supported.'),
    option('--reference=FILE', 'Copy permission bits from FILE.')
  ], [example('chmod u+r notes.txt', 'Add owner read permission.'), example('stat -c %a notes.txt', 'Verify the resulting numeric mode.')], 'The named file must exist in your current virtual filesystem. Use its absolute path if you are in another directory.', core);
  add('bash', 'stat', 'stat [-c FORMAT] PATH ...', 'Read metadata such as the displayed permissions and size without opening the file contents.', [
    option('-c FORMAT, --format=FORMAT', 'Print only the requested fields.'), option('%a', 'Permissions as octal digits.'),
    option('%A', 'Permissions as letters and dashes.'), option('%n', 'Display the filename supplied.'), option('%%', 'Print a literal percent sign.')
  ], [example('stat -c "%a %A %n" notes.txt', 'Show numeric and symbolic modes next to the filename.')], '', core);
  add('bash', 'wc', 'wc [-lwc] [FILE]', 'Count newlines, words, and bytes. In the Bash Sandbox, a last line without a terminating newline contributes no newline to -l.', [
    option('-l', 'Count newline characters.'), option('-w', 'Count whitespace-separated words.'), option('-c', 'Count bytes.'), option('-m', 'Count characters in Bash Sandbox.')
  ], [example('cat projects/api.log | grep ERROR | wc -l', 'Count the matching log records produced by grep.')], 'Bytes and characters can differ for accented letters and emoji.', core);
  add('bash', 'sort', 'sort [-nru] [-t SEP] [-k FIELD] [FILE]', 'Reorder text lines. The default comparison is text order, so 10 may precede 2. Choose numeric order when values are numbers.', [
    option('-n', 'Sort numbers numerically.'), option('-r', 'Reverse the order.'), option('-u', 'Keep one line for each equal sort key.'),
    option('-t SEP', 'Choose a field separator.'), option('-k FIELD', 'Choose a sort field, numbered from 1.')
  ], [example('printf "%s\\n" 10 2 4 | sort -n', 'Produces 2, 4, and 10 on separate lines in Bash Sandbox.')], '', core);
  add('bash', 'uniq', 'uniq [-cdui] [FILE]', 'Combine consecutive runs of equal lines. Sort first when repeated lines are scattered throughout the input.', [
    option('-c', 'Prefix each run with its count.'), option('-d', 'Keep runs containing duplicates.'), option('-u', 'Keep lines that appear once in their run.'),
    option('-i', 'Compare case-insensitively in Bash Sandbox.')
  ], [example('printf "%s\\n" a b a | sort | uniq -c', 'Prints a count of two for a and one for b.')], '', core);
  add('bash', 'cut', 'cut -d SEPARATOR -f FIELDS [FILE]', 'Extract selected fields from each line. This is suitable for simple delimited text. CSV files with quoted commas need a CSV parser.', [
    option('-d SEPARATOR', 'Set the character that separates fields.'), option('-f FIELDS', 'Select fields, numbered from 1.', '-f2 selects field 2. -f2- selects field 2 and all fields after it.')
  ], [example('echo "env,prod,verified" | cut -d, -f2', 'Prints prod.')], '', core);
  add('bash', 'tr', 'tr [-d] SET1 [SET2]', 'Translate characters read from standard input. tr accepts text from a pipe or input redirection.', [
    option('-d', 'Delete characters in SET1.'), option('a-z A-Z', 'Translate corresponding lowercase letters to uppercase.'),
    option('-s', 'Squeeze consecutive repeats of the specified characters.', 'Bash Sandbox supports this mode with one set, as in tr -s " ".')
  ], [example('tr a-z A-Z < notes.txt', 'Read notes.txt and transform lowercase letters to uppercase.')], '', core);
  add('bash', 'sed', 'sed \'s/PATTERN/REPLACEMENT/FLAGS\' [FILE]', 'Transform each input line with an editing command. The Playground accepts a limited substitution form.', [
    option('s', 'Start a substitution.'), option('g', 'Replace all occurrences on each line.'), option('i', 'Ignore case in the substitution pattern. Use it after the final separator.')
  ], [example('sed \'s/ERROR/FATAL/g\' projects/api.log', 'Prints changed text in the terminal. The original file is kept unless you explicitly write output back.')], '', 'https://www.gnu.org/software/sed/manual/sed.html');
  add('bash', 'awk', 'awk [-F SEP] \'{print FIELD, FIELD}\' [FILE]', 'Work with records and their fields. The Playground supports common field extraction using a print program.', [
    option('-F SEP', 'Set the field separator.'), option('$0', 'The whole current line.'), option('$1, $2', 'The first and second fields, respectively.')
  ], [example('awk \'{print $1, $2}\' projects/api.log', 'Prints the first two whitespace-separated fields from every record.')], 'Quote the program with single quotes so the shell leaves `$1` and `$2` for awk.', 'https://www.gnu.org/software/gawk/manual/gawk.html');
  add('bash', 'base64', 'base64 [-d] [FILE]', 'Encode bytes as printable Base64 text or reverse that encoding. A Base64 string represents bytes and uses no secret key.', [
    option('-d, --decode', 'Read encoded text and reconstruct the underlying bytes.')
  ], [example('echo aGVsbG8= | base64 -d', 'Prints hello.')], 'For stacked layers, apply the decoders in the order shown by the checkpoint policy.', core);
  add('bash', 'xxd', 'xxd [-r] [FILE]', 'Display hexadecimal bytes or reverse a supported hex representation. One byte is represented by two hex digits.', [
    option('-r', 'Reverse a hex dump or the Playground’s simulated hex representation.'), option('-p', 'Use plain hex in real xxd.', 'The Playground’s fixture format may differ from the address-prefixed output of real xxd.')
  ], [example('echo 68656c6c6f | xxd -r', 'Decodes the Playground fixture to hello.')], 'When running real xxd on plain hex, use xxd -r -p.', 'https://vimhelp.org/xxd.txt.html');
  for (const name of ['sha256sum', 'sha1sum', 'md5sum']) {
    add('bash', name, name + ' [-c] [FILE ...]', 'Calculate a digest from exact input bytes. A digest lets you compare a file against a recorded value. It does not reveal the original bytes.', [
      option('-c, --check', 'Read expected digests from a manifest and verify the listed files.'), option('-b', 'Mark output as binary-format input.'), option('-t', 'Mark output as text-format input.')
    ], [example(name + ' notes.txt', 'Prints a digest and the filename.')], 'A final newline changes the digest. Match the algorithm named in the evidence manifest. For new integrity workflows, use SHA-256.', core);
  }
  add('bash', 'printf', 'printf FORMAT [ARG ...]', 'Print data using an explicit format. Unlike the usual echo behavior, printf only writes a newline when the format requests one.', [
    option('%s', 'Insert a string.'), option('%d', 'Format an integer.'), option('%b', 'Interpret supported backslash escapes in the argument.'), option('\\n', 'Write a newline.'), option('%%', 'Print a percent sign.'), option('-v NAME', 'Store the result in a Bash Sandbox variable.')
  ], [example('printf "<%s>\\n" alpha beta', 'Produces one formatted line per argument.')], '', bash);
  add('bash', 'echo', 'echo [-n] [TEXT ...]', 'Print arguments with a space between them. In ordinary use, echo adds a final newline.', [option('-n', 'Suppress the final newline.'), option('-e', 'Interpret supported backslash escapes in Bash Sandbox.'), option('-E', 'Disable backslash interpretation in Bash Sandbox.')],
    [example('echo -n hello', 'Writes the five letters without a final newline.')], 'Use printf when exact output bytes matter.', bash);
  for (const [name, description, opts] of [
    ['mkdir', 'Create a directory at the specified virtual path.', [option('-p', 'Create missing parent directories and accept an existing directory.')]],
    ['rm', 'Remove virtual filesystem entries. Recursive removal includes the contents of directories.', [option('-r, -R', 'Remove directories and their contents.'), option('-f', 'Suppress missing-file complaints.')]],
    ['tee', 'Copy piped input to the screen and to a file at the same time.', [option('-a', 'Append rather than overwrite.')]],
    ['touch', 'Create an empty file when a path does not exist.', []],
    ['rmdir', 'Remove an empty directory. A directory with files still in it is rejected.', []],
    ['cp', 'Copy a file to a second virtual path. The source remains available.', []],
    ['mv', 'Rename a virtual file or move it to another virtual path.', []]
  ]) {
    const operands = ['cp', 'mv'].includes(name) ? ' SOURCE DESTINATION' : ' PATH';
    add('bash', name, name + (opts.length ? ' [options]' : '') + operands, description, opts, [], 'These descriptions refer to the Playground filesystem.', core);
  }

  add('bash', 'pipes & chaining', 'COMMAND | FILTER     COMMAND && NEXT     COMMAND || FALLBACK', 'A pipe moves output from one command into the next command’s input. Chaining operators decide which command to run based on exit status.', [
    option('|', 'Pipe standard output.'), option('|&', 'Pipe standard output and errors in Bash Sandbox.'),
    option('&&', 'Run the next command on success.'), option('||', 'Run the next command on failure.'), option(';', 'Run the next command regardless of status.'),
    option('set -o pipefail', 'Use the rightmost failed stage as the pipeline status in Bash Sandbox.'), option('$?', 'Get the last exit status.')
  ], [example('false || echo fallback', 'Prints fallback in Bash Sandbox.')], 'Puzzle rooms and Labyrinth accept many pipes and chains, with fewer Bash scripting features.', bash);
  add('bash', 'redirection', 'COMMAND > FILE      COMMAND >> FILE      COMMAND < FILE', 'Connect a command’s input or output to a file. The Bash Sandbox applies file redirections from left to right.', [
    option('>', 'Write output to a file, replacing the old contents.'), option('>>', 'Append output to a file.'), option('<', 'Read input from a file.'),
    option('2>', 'Send diagnostics to a file in Bash Sandbox.'), option('2>&1', 'Send diagnostics to the current output destination in Bash Sandbox.'),
    option('<<<', 'Feed a string followed by a newline in Bash Sandbox.')
  ], [example('grep todo notes.txt > matches.txt', 'Save output in the virtual file matches.txt.')], 'Quote paths with spaces. Check a destination before replacing it.', bash);
  add('bash', 'braces & globs', 'file{1,2}.txt     file*.txt     file?.txt', 'Brace expansion generates candidate words. Globs match names in the virtual directory. Quote a pattern when the receiving command should interpret it.', [
    option('{a,b}', 'Generate one word per listed alternative.'), option('*', 'Match zero or more characters in a path component.'), option('?', 'Match one character.'),
    option('[abc]', 'Match one character from the set.')
  ], [example('cat fragments/part{1,2,3}.txt', 'Read three files in order if the active challenge supplies those files.')], '', bash);

  for (const [name, description, opts, cmd, source] of [
    ['capinfos', 'Report metadata for bundled packet-capture files.', [option('-t','Show capture file type.'),option('-c','Count packets.'),option('-E','Show link-layer encapsulation.'),option('-d','Sum original packet lengths in bytes.')], 'capinfos -tc baseline.pcapng incident.pcapng', 'https://www.wireshark.org/docs/man-pages/capinfos.html'],
    ['tshark', 'View recorded packets and extract fields from a bundled capture.', [option('-r FILE','Read a bundled capture file.'),option('-Y FILTER','Apply a display filter to decoded packets.'),option('-T fields','Produce field-oriented output.'),option('-e FIELD','Select a field. Repeat the option to select multiple columns.'),option('-E header=y','Add field names as a header.')], 'tshark -r incident.pcapng -Y dns -T fields -e frame.number -e dns.qry.name', 'https://www.wireshark.org/docs/man-pages/tshark.html'],
    ['tcpdump', 'Print packet summaries from bundled capture evidence.', [option('-nn','Display numeric addresses and ports.'),option('-r FILE','Read a saved capture.'),option('-c COUNT','Stop after this many matching packets.'),option('tcp and dst port 443','Select TCP packets whose destination port is 443.')], 'tcpdump -nn -r incident.pcapng tcp and dst port 443', 'https://www.kali.org/tools/tcpdump/'],
    ['yara', 'Compare a bundled artifact with the provided training indicator rules.', [option('-s','Print matching strings and their offsets.'),option('-c','Print the number of matching rules.')], 'yara -s indicators.yar incident-artifact.txt', 'https://yara.readthedocs.io/en/stable/commandline.html'],
    ['jq', 'Read JSON or a bundled event log and apply a filter. Use single quotes around the filter so its pipes and double quotes reach jq.', [option('-r','Print string results without surrounding JSON quotes.'),option('-c','Print compact JSON.'),option('.field','Select an object field.'),option('.items[]','Yield the members of an array.'),option('select(CONDITION)','Keep values where the supported condition matches.')], 'jq -r \'select(.event_type == "alert") | .alert.signature\' eve.json', 'https://jqlang.org/manual/'],
    ['lastb', 'Inspect recent failed login records from the bundled evidence.', [option('-n COUNT','Limit the number of displayed records.'),option('USER','Restrict output to matching account names.')], 'lastb -n 2 ops', 'https://raw.githubusercontent.com/util-linux/util-linux/v2.39/login-utils/last.1.adoc'],
    ['password-audit', 'Read synthetic password policy findings and outcomes for the training sample.', [option('--format csv','Return comma-separated findings for text pipelines.'),option('--format json','Return structured findings suitable for jq.')], 'password-audit --format json', 'https://pages.nist.gov/800-63-4/sp800-63b.html']
  ]) add('bash', name, cmd, description, opts, [example(cmd, 'Run against the Playground’s offline evidence.')], 'Use security-tools to list the bundled evidence and available commands.', source);

  add('powershell', 'Get-ChildItem', 'Get-ChildItem [PATH] [-Force] [-Recurse] [-Filter PATTERN]', 'List the items in a directory. PowerShell typically sends objects, so you can follow this command with a cmdlet that filters their properties.', [
    option('-Force', 'Include items normally hidden from a listing.'), option('-Recurse', 'Walk through subdirectories.'), option('-Filter PATTERN', 'Filter names with a wildcard such as *.txt.'), option('-Path PATH', 'Choose a location.')
  ], [example('Get-ChildItem -Force', 'List the visible and hidden entries.')], 'Aliases include ls, dir, and gci. These names follow PowerShell syntax here.', 'https://learn.microsoft.com/powershell/module/microsoft.powershell.management/get-childitem');
  add('powershell', 'Select-String', 'Select-String -Pattern PATTERN [-Path PATH]', 'Search text or piped values. Matching text is displayed with its line context. PowerShell search is case-insensitive by default.', [
    option('-Pattern PATTERN', 'Search for this expression.'), option('-Path PATH', 'Read from this file or path.'), option('-CaseSensitive', 'In PowerShell, match uppercase and lowercase exactly.'), option('-SimpleMatch', 'In PowerShell, treat the pattern as literal text.')
  ], [example('Select-String patch notes.txt', 'Search notes.txt for lines mentioning a patch.')], 'PowerShell-specific switches and output objects depend on simulator coverage.', 'https://learn.microsoft.com/powershell/module/microsoft.powershell.utility/select-string');
  add('powershell', 'Get-Content', 'Get-Content [PATH]', 'Read the contents of a file. Pipe the results to Select-String to search, or to Measure-Object to count.', [
    option('-Path PATH', 'Specify the file. In the Playground, the positional path is the most portable form.'),
    option('-TotalCount N', 'Real PowerShell reads the first N items.'), option('-Tail N', 'Real PowerShell reads the last N lines.'), option('-Raw', 'Real PowerShell reads the whole file as one string.')
  ], [example('Get-Content notes.txt', 'Read the virtual notes file.')], 'Use the positional path for Playground examples.', 'https://learn.microsoft.com/powershell/module/microsoft.powershell.management/get-content');
  add('cmd', 'dir', 'dir [PATH] [/a] [/s] [/b]', 'List files and directories. Use switches with forward slashes in this shell.', [option('/a','Include entries with hidden attributes.'),option('/s','Include subdirectories.'),option('/b','Use a bare list without the normal table headers.')],
    [example('dir /s /b', 'Show bare paths for entries under the current directory.')], '', ms + 'dir');
  add('cmd', 'find', 'find [/i] [/c] "TEXT" [FILE]', 'Search for a literal text string in a file or a pipe. Quote the search string before any filename.', [
    option('/i', 'Ignore uppercase and lowercase.'), option('/c', 'Print the number of selected lines.'), option('/n', 'In real Windows FIND, number the selected lines.')
  ], [example('find /i "patch" notes.txt', 'Search the note regardless of case.')], 'Use /i and /c in CMD Sandbox. For pattern matching, use findstr.', ms + 'find');
  add('cmd', 'findstr', 'findstr [SWITCHES] PATTERN [FILE]', 'Match patterns in a file or piped input. The CMD Sandbox’s simplified matching ignores case and numbers its result rows automatically.', [
    option('/i', 'In Windows FINDSTR, ignore uppercase and lowercase.'), option('/n', 'In Windows FINDSTR, print original file line numbers. The Sandbox numbers the displayed matches instead.'),
    option('/c:TEXT', 'In Windows FINDSTR, treat the supplied string as one search pattern.')
  ], [example('findstr "patch" notes.txt', 'Search the note with the Sandbox matcher.')], 'Switch handling differs between Windows and the CMD Sandbox.', ms + 'findstr');
  add('cmd', 'sort', 'sort [/r] [FILE]', 'Read text and output it in sorted order. With no file, supply input through a pipe.', [
    option('/r', 'Reverse the default order.')
  ], [example('type notes.txt | sort /r', 'Sort the virtual note’s lines in reverse order.')], 'This is the CMD command. Switches use a slash.', ms + 'sort');
  add('cmd', 'taskkill', 'taskkill /PID ID', 'Send a termination request to a process by its process ID. Use tasklist to identify the requested process.', [
    option('/PID ID', 'Select the numeric process ID.'),
    option('/F', 'In Windows TASKKILL, request forced termination.')
  ], [], 'The CMD Sandbox models a status message without terminating a real process.', ms + 'taskkill');
  add('cmd', 'certutil', 'certutil -hashfile FILE ALGORITHM', 'Calculate a digest for a file, or convert between a file and a Base64 representation. A file hash changes when the bytes change.', [
    option('-hashfile FILE ALGORITHM', 'Print a file digest using an algorithm such as SHA256.'),
    option('-encode IN OUT', 'In Windows, write Base64 output.'), option('-decode IN OUT', 'In Windows, restore bytes from Base64.')
  ], [example('certutil -hashfile notes.txt SHA256', 'Inspect the virtual note’s digest.')], 'Encoding and decoding forms may be simulated.', ms + 'certutil');
  add('python', 'range', 'range(stop)     range(start, stop[, step])', 'Produce a sequence of integers up to, but excluding, the stop value. Use list to see the values or for to iterate over them.', [option('start','The first integer. Defaults to zero.'),option('stop','The excluded endpoint.'),option('step','The increment or decrement. Defaults to one.')], [example('list(range(2, 8, 2))','Produces [2, 4, 6].')], '', py + '#func-range');
  add('python', 'print', 'print(value, ...)', 'Write human-readable text to the terminal. Separate multiple values with commas in the call.', [option('sep','Real Python uses this keyword argument to choose the separator.'),option('end','Real Python uses this keyword argument to choose the trailing text.')], [example('print("total", 7)','Prints total 7.')], 'The Playground implements the common positional form.', py + '#print');
  add('node', 'Buffer.from', 'Buffer.from(TEXT, ENCODING).toString(OUTPUT_ENCODING)', 'Convert between a string and a byte buffer. The input encoding explains how to interpret the text, and the output encoding decides how to display the bytes.', [option('utf8','Interpret ordinary Unicode text.'),option('base64','Interpret or display Base64 text.'),option('hex','Interpret or display pairs of hex digits.')], [example('Buffer.from("aGk=", "base64").toString("utf8")','Produces the string hi.')], '', 'https://nodejs.org/api/buffer.html');
  add('node', 'console.log', 'console.log(value, ...)', 'Write a message to the simulated console. This is useful for inspecting values while evaluating JavaScript statements.', [], [example('console.log("hi", 42)','Prints hi 42.')], '', 'https://nodejs.org/api/console.html');
  add('sql', 'SELECT', 'SELECT [DISTINCT] COLUMNS FROM TABLE [WHERE CONDITION] [ORDER BY COLUMN] [LIMIT N];', 'Read columns from a table. WHERE decides which rows to keep, and ORDER BY decides their order before LIMIT chooses how many to print.', [option('DISTINCT','Remove duplicate output rows.'),option('WHERE','Filter rows by a condition.'),option('ORDER BY','Sort the rows. ASC is ascending and DESC is descending.'),option('LIMIT N','Return up to N rows.'),option('OFFSET N','Skip the first N rows in query order.')], [example('SELECT name FROM users ORDER BY name LIMIT 3;','Return up to three names in name order.')], 'Put strings in single quotes. Table and column names depend on the current exercise.', sql);
  add('sql', 'JOIN', 'SELECT COLUMNS FROM TABLE_A JOIN TABLE_B ON MATCH;', 'Combine rows from tables based on a relationship. Qualify shared column names using table aliases.', [option('INNER JOIN','Keep only combinations that satisfy ON.'),option('LEFT JOIN','Keep all rows from the left table and fill missing matches with NULL.'),option('ON','Set the condition linking rows from both tables.')], [], 'Inspect the table names and key columns before writing the query.', sql);
  add('git', 'git log', 'git log [--oneline]', 'Review the commit history of the simulated repository. The first line in a compact log contains a commit identifier and its subject.', [option('--oneline','Print a compact line per commit.'),option('--author=PATTERN','Filter author information in real Git. Supported in some scenario interpreters.'),option('--grep=PATTERN','Filter commit messages in real Git. Supported in some scenario interpreters.')], [example('git log --oneline','Read the abbreviated history.')], 'Start with a seeded job or create and commit changes in Sandbox.', git + 'git-log');
  add('git', 'git commit', 'git commit -m MESSAGE [--allow-empty]', 'Record the staged changes as a commit in the current virtual repository. The message describes what the commit represents.', [option('-m MESSAGE','Provide the commit message as a command argument.'),option('--allow-empty','Allow a commit when no changes are staged in Sandbox.')], [example('git commit -m "record first snapshot"','Records the staged snapshot after git add.')], 'Use git status to check your staging area first.', git + 'git-commit');
  add('git', 'git status', 'git status [--short]', 'Inspect the working tree and staging area. Use it before committing to see which files have been selected.', [option('-s, --short','In real Git, show compact status codes. Playground may show the normal status report.')], [example('git status','Read the repository and staging state.')], '', git + 'git-status');
  add('docker', 'docker run', 'docker run [-d] [--name NAME] IMAGE [COMMAND]', 'Create and start a virtual container from an image. Use an explicit name when you need to identify it again.', [option('-d','Run detached in real Docker. The Playground records a running state.'),option('--name NAME','Give the container a readable name.'),option('-i','Keep standard input open in real Docker.'),option('-t','Request a terminal in real Docker.')], [example('docker run -d --name web nginx:1.25-alpine','Adds a virtual running container named web.')], 'The Playground simulates the container lifecycle.', docker + 'container/run/');
  add('docker', 'docker ps', 'docker ps [-a]', 'List running containers. Use the name or simulated container ID when looking up the same entry later.', [option('-a','Include stopped and created containers.')], [example('docker ps -a','List all simulated containers.')], '', docker + 'container/ls/');
  add('docker', 'docker compose', 'docker compose up|down|ps|logs|build|config', 'Inspect or change the simulated service group. Compose works at the group level rather than addressing just one container.', [option('up','Create or start the simulated services.'),option('down','Stop and remove the simulated service containers.'),option('ps','List the service containers.'),option('logs','Show service output.'),option('build','Build the service images in real Compose.'),option('config','Show the composition configuration.')], [example('docker compose ps','List the virtual service group.')], '', docker + 'compose/');
  add('network', 'dig', 'dig [RECORD TYPE] NAME [+short]', 'Ask for DNS records in the simulated data set. DNS associates names with information such as IPv4 addresses.', [option('A','Request an IPv4 address record.'),option('TXT','Request a text record where the scenario includes one.'),option('+short','Print compact addresses in the Network Sandbox.')], [example('dig +short api.internal','Print the fixture address, if available in the current mode.')], 'The answer comes from the current virtual scenario.', '');
  add('network', 'ping', 'ping HOST', 'Read the simulator’s example reachability report. A reply includes a round-trip time, and the summary shows sent and received counts.', [], [example('ping api.internal','Shows the virtual reachability report.')], 'A real network can drop ICMP messages even when other protocols work.');
  add('crypto', 'base64', 'base64 [-d] TEXT', 'Convert text to printable Base64 or recover text from a Base64 representation.', [option('-d','Decode Base64 rather than encoding text.')], [example('base64 -d aGVsbG8=','Recovers hello.')], 'This shell accepts text as its argument. The Bash command normally uses a file or a pipe.', core);
  add('crypto', 'hex', 'hex [-d] TEXT', 'Represent text using hexadecimal bytes or reverse the representation.', [option('-d','Decode hex pairs to text.')], [example('hex -d 68656c6c6f','Recovers hello.')]);
  add('crypto', 'rot13', 'rot13 TEXT', 'Rotate letters by 13 positions. Applying ROT13 a second time recovers the input. Digits and punctuation are preserved.', [], [example('rot13 uryyb','Recovers hello.')]);
  add('crypto', 'entropy', 'entropy TEXT', 'Estimate the randomness of the supplied text from character frequencies. Short or repetitive examples can have low entropy.', [], [], 'Entropy alone does not identify the format of a payload.');

  for (const [name, syntax, description, labels, sample, note] of [
    ['tree', 'tree [-a] [-d] [-L N] [-f] [-P PAT] [-I PAT] [-s] [DIRECTORY]', 'Draw the directory hierarchy as an indented UTF-8 tree. Works in both App-only and Whole-PC modes.', [
      ['-a', 'Include hidden files and folders starting with a dot.'],
      ['-d', 'Show directories only (omit files).'],
      ['-L N', 'Limit tree depth to N directory levels (e.g. tree -L 2).'],
      ['-f', 'Print full paths for every entry.'],
      ['-P PAT', 'List only entries matching the wildcard pattern; folders with no match are pruned (tree -a -P ".*" shows just the hidden tree).'],
      ['-I PAT', 'Exclude entries matching a wildcard pattern.'],
      ['-s', 'Append each entry\'s size in bytes (-h for human sizes).']
    ], 'tree -L 2', 'Use -L 2 on large folders to keep output concise and fast.'],
    ['curl', 'curl [-s] [-S] [-L] [-i] [-I] [-X METHOD] [-H HEADER] [-d DATA] [-o FILE] URL', 'Transfer data to or from a URL over HTTP/HTTPS. Useful for inspecting APIs, headers, and status codes.', [
      ['-s', 'Silent mode: hide progress meter.'],
      ['-S', 'Show errors even when -s is active (combine as -sS).'],
      ['-L', 'Follow HTTP 301/302 redirects automatically.'],
      ['-i', 'Include HTTP response status line and headers above the body.'],
      ['-I', 'Fetch response headers only (HTTP HEAD request).'],
      ['-X METHOD', 'Choose HTTP method (GET, POST, PUT, PATCH, DELETE).'],
      ['-H HEADER', 'Add a custom request header (e.g. -H "Accept: application/json").'],
      ['-d DATA', 'Send POST request body data.'],
      ['-o FILE', 'Write response body to FILE instead of printing it.'],
      ['-v', 'Verbose output showing TLS handshake, request headers, and response headers.'],
      ['-k', 'Allow insecure/self-signed TLS certificates (testing only).']
    ], 'curl -i https://api.internal/health', 'Combine flags as curl -sSL URL for clean scripted fetches.'],
    ['ps', 'ps [aux | -ef | -u USER | -p PID]', 'Take a snapshot of running processes with their PID, user, CPU/memory usage, and command.', [
      ['aux', 'BSD-style: all users, user-oriented columns, including background daemons.'],
      ['-e', 'Select every process on the system.'],
      ['-f', 'Full-format listing including parent PID (PPID) and full command line.'],
      ['-u USER', 'Filter processes owned by USER.'],
      ['-p PID', 'Show only the process matching PID.']
    ], 'ps aux', 'Pipe into grep (ps aux | grep node) to find one program quickly.'],
    ['ss', 'ss [-t] [-u] [-l] [-p] [-n] [-a]', 'Inspect open TCP and UDP network sockets, listening ports, and owning processes.', [
      ['-t', 'Show TCP sockets.'],
      ['-u', 'Show UDP sockets.'],
      ['-l', 'Show only listening sockets.'],
      ['-p', 'Show the process / PID using each socket.'],
      ['-n', 'Show numeric ports and IP addresses instead of resolving names.'],
      ['-a', 'Show both listening and non-listening sockets.']
    ], 'ss -tulpn', 'ss -tulpn is the classic one-liner to see every listening port and its PID.'],
    ['ip', 'ip [a | addr | r | route | link | neigh] [-4 | -6 | -br]', 'Show or inspect network interfaces, IP addresses, routes, and ARP neighbors.', [
      ['a, addr', 'Show IPv4 and IPv6 addresses on every interface.'],
      ['r, route', 'Display the kernel IP routing table.'],
      ['link', 'Show link-layer state and MAC addresses.'],
      ['neigh', 'Show ARP / NDP neighbor cache.'],
      ['-4 / -6', 'Restrict output to IPv4 or IPv6 only.'],
      ['-br', 'Brief single-line summary per interface.']
    ], 'ip a', 'Use ip a for addresses and ip r for your default gateway.'],
    ['ssh', 'ssh [-p PORT] [-i KEYFILE] [-L LOCAL:HOST:PORT] [USER@]HOST [COMMAND]', 'Open an encrypted remote shell session or run a command on another machine.', [
      ['-p PORT', 'Connect to a non-default SSH port (default 22).'],
      ['-i KEYFILE', 'Use a specific private key file for authentication.'],
      ['-L SPEC', 'Local port forward (e.g. -L 8080:localhost:80).'],
      ['-R SPEC', 'Remote port forward.'],
      ['-D PORT', 'Start a local SOCKS5 proxy on PORT.'],
      ['-N', 'Do not execute a remote command (useful for tunnels).'],
      ['-v', 'Verbose connection and authentication debugging.']
    ], 'ssh guest@kiosk-3', 'Type exit to leave a remote SSH session and return to your shell.'],
    ['scp', 'scp [-r] [-P PORT] [-i KEYFILE] SRC DST', 'Securely copy files or directories between local and remote hosts over SSH.', [
      ['-r', 'Copy directories recursively.'],
      ['-P PORT', 'Specify remote SSH port (capital -P, unlike ssh -p).'],
      ['-i KEYFILE', 'Identity private key file.'],
      ['-p', 'Preserve modification times and permissions.'],
      ['-C', 'Enable compression during transfer.']
    ], 'scp notes.txt guest@kiosk-3:~/', 'Note that scp uses capital -P for port while ssh uses lowercase -p.'],
    ['rsync', 'rsync [-a] [-v] [-z] [-h] [--dry-run] [--delete] SRC DST', 'Synchronize files and directories efficiently, transferring only changed data.', [
      ['-a', 'Archive mode: recursive while preserving permissions, times, and symlinks.'],
      ['-v', 'Verbose progress output.'],
      ['-z', 'Compress file data during transfer.'],
      ['-h', 'Human-readable sizes.'],
      ['--dry-run, -n', 'Preview what would change without modifying anything.'],
      ['--delete', 'Remove destination files that no longer exist in the source.'],
      ['--exclude PAT', 'Skip files matching PAT.']
    ], 'rsync -avh projects/ /tmp/backup/', 'Always test with --dry-run before combining with --delete.'],
    ['free', 'free [-h | -m | -g | -b]', 'Display total, used, free, and available RAM and swap memory.', [
      ['-h', 'Human-readable units (Gi, Mi).'],
      ['-m', 'Display values in mebibytes (MiB).'],
      ['-g', 'Display values in gibibytes (GiB).'],
      ['-b', 'Display values in raw bytes.']
    ], 'free -h', 'Check the available column rather than free to judge remaining headroom.'],
    ['lscpu', 'lscpu', 'Display CPU architecture, model name, core count, and clock speed.', [], 'lscpu', 'Use nproc if you only want the numeric core count.'],
    ['uptime', 'uptime [-p | -s]', 'Show current time, how long the system has been running, logged-in users, and load averages.', [
      ['-p', 'Pretty human-readable uptime.'],
      ['-s', 'Show boot date and time.']
    ], 'uptime', 'Load averages cover the past 1, 5, and 15 minutes.'],
    ['dig', 'dig [@SERVER] [+short] DOMAIN [A|AAAA|MX|TXT|NS|CNAME]', 'Query DNS servers for domain records and inspect full response sections.', [
      ['+short', 'Print only the concise answer value(s).'],
      ['@SERVER', 'Query a specific DNS resolver (e.g. @1.1.1.1).'],
      ['A / AAAA', 'IPv4 or IPv6 address records.'],
      ['MX / TXT / NS', 'Mail exchanger, text, or name server records.']
    ], 'dig +short api.internal', 'Use +short when piping a resolved IP into another command.'],
    ['nc', 'nc [-z] [-v] [-u] [-l] [-w SEC] HOST PORT', 'Netcat: test TCP/UDP port reachability, inspect raw banners, or open raw sockets.', [
      ['-z', 'Zero-I/O mode: check if a port is open without sending data.'],
      ['-v', 'Verbose connection status.'],
      ['-u', 'Use UDP instead of TCP.'],
      ['-l', 'Listen mode for incoming connections.'],
      ['-w SEC', 'Connection timeout in seconds.']
    ], 'nc -zv 10.0.0.5 80', 'nc -zv host port is the quickest TCP reachability check.'],
    ['openssl', 'openssl <subcommand> [options]', 'Cryptography toolkit for inspecting TLS certificates, hashing, random bytes, and encryption.', [
      ['version', 'Show OpenSSL version.'],
      ['s_client -connect H:P', 'Inspect a server’s TLS certificate chain.'],
      ['rand -hex N', 'Generate N cryptographically secure random bytes as hex.'],
      ['dgst -sha256 FILE', 'Compute a cryptographic digest of a file.'],
      ['enc -base64', 'Encode or decode Base64 streams.']
    ], 'openssl version', 'Use s_client to inspect certificate expiry and issuer chains.'],
    ['file', 'file [-i] [-b] PATH ...', 'Guess a file’s type from its contents rather than its filename extension.', [
      ['-i', 'Output MIME type strings (e.g. text/plain; charset=utf-8).'],
      ['-b', 'Brief mode: omit filenames from output.']
    ], 'file notes.txt', 'A printable string may fit more than one encoding. Treat the label as a clue.'],
    ['strings', 'strings [-n MIN] [FILE]', 'Extract printable ASCII runs inside any file or binary.', [
      ['-n MIN', 'Minimum character sequence length (default 4).']
    ], 'strings notes.txt', 'Great for finding embedded URLs, banners, or clues in binaries.'],
    ['ln', 'ln [-s] [-f] TARGET LINK_NAME', 'Create a hard or symbolic link pointing to a target path.', [
      ['-s', 'Create a symbolic (soft) link.'],
      ['-f', 'Overwrite an existing link name if present.']
    ], '', 'Use readlink to inspect the stored target or realpath to resolve an absolute path.'],
    ['readlink', 'readlink [-f] LINK', 'Print the target path recorded in a symbolic link.', [
      ['-f', 'Canonicalize by following every symlink to the final absolute path.']
    ], '', 'The stored target can be relative.'],
    ['realpath', 'realpath PATH', 'Resolve a path to its canonical absolute path.', [], 'realpath notes.txt', 'Run pwd to inspect the working directory separately.'],
    ['diff', 'diff [-u] [-i] [-w] [-r] [-q] FILE_A FILE_B', 'Compare text lines in two files or directories.', [
      ['-u', 'Unified diff format with surrounding context lines.'],
      ['-i', 'Ignore case differences.'],
      ['-w', 'Ignore all whitespace changes.'],
      ['-r', 'Recursively compare directories.'],
      ['-q', 'Report only whether files differ without printing every line.']
    ], '', 'Argument order matters when reading - (old) and + (new) lines.'],
    ['paste', 'paste [-d DELIMITER] [-s] FILE ...', 'Combine corresponding lines from multiple inputs side by side.', [
      ['-d DELIMITER', 'Use DELIMITER between columns (default is tab).'],
      ['-s', 'Serial mode: join all lines of one file onto a single line.']
    ], '', 'Use paste -sd, file to join every line of a file with commas.'],
    ['seq', 'seq [-s SEP] [-w] [FIRST [STEP]] LAST', 'Print a sequence of numbers.', [
      ['-s SEP', 'Separate numbers with SEP instead of a newline.'],
      ['-w', 'Equalize width by padding with leading zeroes (01, 02, …).'],
      ['FIRST / STEP / LAST', 'Start value, increment, and inclusive end value.']
    ], 'seq 2 2 8', 'Pipe the output to filters or capture it in a for loop.'],
    ['df', 'df [-h] [-T] [PATH]', 'Report filesystem disk capacity, used space, and available space.', [
      ['-h', 'Human-readable sizes (K, M, G).'],
      ['-T', 'Show filesystem type (ext4, apfs, ntfs).']
    ], 'df -h', 'Use du to measure individual folders instead of whole drives.'],
    ['du', 'du [-s] [-h] [-d N] [PATH]', 'Report disk usage of files and directories.', [
      ['-s', 'Summarize: print only a total for each argument.'],
      ['-h', 'Human-readable sizes.'],
      ['-d N', 'Max directory depth N.']
    ], 'du -sh projects', 'du -sh * shows the total size of every item in the current folder.'],
    ['env', 'env [-i] [VAR=VAL ...] [CMD]', 'Show exported environment variables, or run a command with a modified environment.', [
      ['-i', 'Start with an empty environment.']
    ], 'env', 'Use printenv NAME to look up a single exported variable.'],
    ['export', 'export [-p] NAME[=VALUE]', 'Mark a shell variable for export to child commands.', [
      ['-p', 'Print all exported variables.'],
      ['NAME=VALUE', 'Assign and export in one step.']
    ], '', 'Quote values containing spaces: export MSG="hello world".'],
    ['test', 'test EXPRESSION   |   [ EXPRESSION ]', 'Evaluate a file, string, or numeric condition through exit status (0 = true, 1 = false).', [
      ['-e PATH', 'True if path exists.'],
      ['-f PATH', 'True if path is a regular file.'],
      ['-d PATH', 'True if path is a directory.'],
      ['-r / -w / -x PATH', 'True if path is readable, writable, or executable.'],
      ['-z / -n STRING', 'True if string is empty (-z) or non-empty (-n).'],
      ['-eq -ne -lt -le -gt -ge', 'Integer comparisons (equal, not equal, less, greater).']
    ], 'test -f notes.txt && echo found', 'Always quote variables inside [ "$var" = "ok" ].'],
    ['set', 'set [-e] [-u] [-x] [-o pipefail]', 'Change shell execution options. Use + instead of - to turn an option off.', [
      ['-e', 'Exit immediately if a command fails.'],
      ['-u', 'Treat unset variables as an error.'],
      ['-x', 'Print each command before running it (trace debugging).'],
      ['-o pipefail', 'Pipeline fails if any stage fails, not just the last one.']
    ], '', 'set -euo pipefail is the standard safety header for Bash scripts.'],
    ['tar', 'tar [-c|-x|-t] [-z|-j|-J] [-v] [-f ARCHIVE] [-C DIR] [PATH ...]', 'Create, inspect, or extract tar archives (optionally compressed with gzip/bzip2/xz).', [
      ['-c', 'Create a new archive.'],
      ['-x', 'Extract files from an archive.'],
      ['-t', 'List archive contents without extracting.'],
      ['-z / -j / -J', 'Filter through gzip (.tgz/.tar.gz), bzip2 (.tar.bz2), or xz (.tar.xz).'],
      ['-v', 'Verbose: list each file processed.'],
      ['-f ARCHIVE', 'Archive filename (must come right before the filename).'],
      ['-C DIR', 'Change to DIR before creating or extracting.'],
      ['--exclude PAT', 'Skip files matching PAT.']
    ], 'tar -tzf /tmp/projects.tgz', 'Always inspect unfamiliar archives with tar -tf before extracting.']
  ]) add('bash', name, syntax, description, labels, sample ? [example(sample, 'Try this command against the workspace.')]: [], note, core);

  for (const [name, syntax, description, labels, sample, result] of [
    ['for', 'for NAME in WORD ...; do COMMANDS; done', 'Run a group of commands once for each word. The loop variable holds the current word.', [['in', 'Introduce the words to iterate over.'], ['do', 'Start the command body.'], ['done', 'End the loop.']], 'for item in alpha beta; do printf "<%s>\\n" "$item"; done', 'Prints <alpha> and <beta> on separate lines.'],
    ['while', 'while CONDITION; do COMMANDS; done', 'Repeat the body while the condition command succeeds. The condition is evaluated before each iteration.', [['CONDITION', 'A command whose exit status determines whether the loop repeats.']], '', ''],
    ['until', 'until CONDITION; do COMMANDS; done', 'Repeat the body while the condition command fails. Use this form when a successful condition means the loop is finished.', [['CONDITION', 'A command whose successful status ends the loop.']], '', ''],
    ['if', 'if CONDITION; then COMMANDS; [else COMMANDS;] fi', 'Run a group of commands when a condition command succeeds. A test command can express a file or string condition.', [['then', 'Start the success branch.'], ['else', 'Start the optional failure branch.'], ['fi', 'End the conditional.']], 'if test -f notes.txt; then echo found; else echo missing; fi', 'Prints found when notes.txt exists.'],
    ['alias', 'alias [NAME=VALUE ...]', 'Create a short name that expands at the start of a command. With no arguments, list defined aliases.', [['NAME=VALUE', 'Assign the expansion. Quote it when it includes spaces or options.']], '', ''],
    ['xargs', 'COMMAND | xargs [COMMAND [ARG ...]]', 'Turn words from standard input into arguments for another command. In Bash Sandbox, whitespace splits the items.', [['COMMAND', 'The receiving command. The default is echo.'], ['ARG', 'An initial argument before the items from the pipe.']], 'printf "%s\\n" a b | xargs echo', 'Prints a b.'],
    ['source', 'source FILE', 'Read and run a virtual script in the current shell context. Variables defined there can remain available afterwards.', [['FILE', 'A virtual file containing shell commands.']], '', '']
  ]) add('bash', name, syntax, description, labels, sample ? [example(sample, result)] : [], 'These forms are for Bash Sandbox scripts.', bash);

  for (const [name, syntax, description, labels, sample] of [
    ['Select-Object', 'Select-Object [-Property NAME] [-First N] [-Last N] [-Unique]', 'Choose which properties or how many objects flow out of a pipeline stage. Selection can change the shape of an object.', [['-Property NAME', 'Keep named properties.'], ['-First N', 'Take the first N items.'], ['-Last N', 'Take the last N items.'], ['-Unique', 'Remove repeated objects from the selected sequence.']], 'Get-ChildItem | Select-Object -First 2'],
    ['Sort-Object', 'Sort-Object [-Property NAME] [-Descending]', 'Reorder pipeline objects by a property. For example, sorting by length compares file sizes rather than names.', [['-Property NAME', 'Choose the property to compare.'], ['-Descending', 'Place larger or later values first.']], 'Get-ChildItem | Sort-Object Name'],
    ['Where-Object', 'Where-Object { $_.PROPERTY -OPERATOR VALUE }', 'Send only objects that satisfy a condition down the pipeline. The script block receives one object at a time.', [['$_', 'The object currently being evaluated.'], ['-eq', 'Keep values equal to the comparison value.'], ['-ne', 'Keep unequal values.'], ['-gt', 'Keep values greater than the comparison value.'], ['-like', 'Compare against a wildcard pattern.']], 'Get-ChildItem | Where-Object { $_.Name -like "*.txt" }'],
    ['Measure-Object', 'Measure-Object [-Line] [-Word] [-Character]', 'Summarize pipeline input. For text, use the switches for the units you want to count.', [['-Line', 'Count lines.'], ['-Word', 'Count words.'], ['-Character', 'Count characters.']], 'Get-Content notes.txt | Measure-Object -Line'],
    ['Get-FileHash', 'Get-FileHash PATH [-Algorithm NAME]', 'Calculate a digest from the file’s bytes for an integrity comparison. The algorithm and bytes must match the evidence record.', [['-Algorithm NAME', 'Select a supported digest. SHA256 is PowerShell’s default.']], 'Get-FileHash notes.txt']
  ]) add('powershell', name, syntax, description, labels, [example(sample, 'Try the pipeline against the virtual workspace.')], 'Argument support varies by Playground mode.', ps);

  for (const [name, signature, description, labels, sample] of [
    ['len', 'len(object)', 'Count items in a collection. A string’s length counts characters in real Python, and bytes first need to be decoded if the goal is to count text characters.', [['object', 'A string, collection, or another object that defines a length.']], 'len("hello")'],
    ['sum', 'sum(iterable[, start])', 'Add the items of a numeric sequence. A caller can provide an initial value in real Python.', [['iterable', 'Values to add in order.'], ['start', 'Initial value, normally zero.']], 'sum([2, 4, 6])'],
    ['sorted', 'sorted(iterable, *, key=None, reverse=False)', 'Create a new list in sorted order. A sorting key compares a value derived from each item.', [['key', 'In real Python, a function applied to compute each comparison value.'], ['reverse', 'In real Python, reverse the ordering.']], 'sorted([3, 1, 2])'],
    ['enumerate', 'enumerate(iterable[, start])', 'Pair each item with a running index. Convert the result to a list to inspect the pairs.', [['start', 'The initial index, normally zero.']], 'list(enumerate(["a","b"]))'],
    ['zip', 'zip(iterable, ...)', 'Read corresponding items from each input. In the usual form, iteration ends when the shortest input is exhausted.', [['iterable', 'Each sequence that supplies a column of values.']], 'list(zip(["a", "b"], [1, 2]))'],
    ['int', 'int(value[, base])', 'Convert input to an integer. A base tells Python how to interpret the digits in a string; it is not a rounding instruction.', [['value', 'A string or numeric input.'], ['base', 'Radix for string inputs, such as 16 for hexadecimal.']], 'int("ff", 16)']
  ]) add('python', name, signature, description, labels, [example(sample, 'Evaluate the expression in the REPL.')], 'Playground support focuses on the documented positional examples.', py + '#' + name);

  const sqlDocs = 'https://www.postgresql.org/docs/current/sql-';
  for (const [name, syntax, description, labels, link] of [
    ['WHERE', 'WHERE EXPRESSION [AND|OR EXPRESSION ...]', 'Filter candidate rows. A row survives when its expression evaluates to true.', [['LIKE', 'Match patterns. % matches any sequence, and _ matches one character.'], ['IN', 'Test membership in a list of values.'], ['BETWEEN', 'Test an inclusive range.'], ['IS NULL', 'Check for a missing or unknown value.'], ['AND, OR, NOT', 'Combine or negate conditions. Parentheses make the intended logic explicit.']], 'select'],
    ['ORDER BY', 'ORDER BY COLUMN [ASC|DESC]', 'Sort rows before display or pagination. Rows with equal sort keys can have ties.', [['ASC', 'Use ascending order. This is the default.'], ['DESC', 'Use descending order.']], 'select'],
    ['GROUP BY', 'SELECT GROUP_COLUMN, COUNT(*) FROM TABLE GROUP BY GROUP_COLUMN', 'Combine rows that share grouping values so aggregate functions can produce one result per group.', [['COUNT(*)', 'Count rows in each group.'], ['SUM', 'Add the non-null values in a group.'], ['AVG', 'Average the non-null values in a group.']], 'select'],
    ['INSERT', 'INSERT INTO TABLE (COLUMNS) VALUES (VALUES)', 'Add rows to a table. Match values to the listed columns by position.', [['COLUMNS', 'The columns receiving values.'], ['VALUES', 'The ordered values for the new row.']], 'insert'],
    ['UPDATE', 'UPDATE TABLE SET COLUMN = VALUE [WHERE CONDITION]', 'Change values in rows that match the condition.', [['SET', 'Choose the column assignments.'], ['WHERE', 'Restrict the changed rows. Omitting it updates all rows.']], 'update'],
    ['DELETE', 'DELETE FROM TABLE [WHERE CONDITION]', 'Remove rows from a table.', [['WHERE', 'Choose which rows to remove. Omitting it selects all rows.']], 'delete'],
    ['BEGIN', 'BEGIN; ... COMMIT; | BEGIN; ... ROLLBACK;', 'Open a transaction so a group of changes can be treated as a unit. The SQL Sandbox keeps a snapshot to support rollback.', [['COMMIT', 'Keep the transaction’s changes.'], ['ROLLBACK', 'Undo the transaction’s changes.']], 'begin']
  ]) add('sql', name, syntax, description, labels, [], 'Check the selected Playground mode for available tables and syntax.', sqlDocs + link + '.html');

  for (const [name, syntax, description, labels, sample] of [
    ['add', 'git add PATH ... | git add -A', 'Copy current changes into the staging area. A later edit to the same file needs another add if that edit belongs in the next commit.', [['.', 'Stage changes under the current path.'], ['-A', 'Stage additions, edits, and deletions throughout the repository.']], 'git status'],
    ['diff', 'git diff [--staged]', 'Compare snapshots. With no option, compare the working tree against the index.', [['--staged, --cached', 'Compare the index against the last commit.']], 'git diff --staged'],
    ['branch', 'git branch [NAME]', 'List branch names or create a branch at the current commit. Creating a name does not move the working tree onto it.', [['NAME', 'The new branch name.'], ['-d', 'In real Git, delete a branch after the usual merged-state checks.']], 'git branch'],
    ['switch', 'git switch [-c] BRANCH', 'Change the active branch. The same filename can have different contents on each branch.', [['-c', 'Create a new branch and switch to it.']], 'git status'],
    ['stash', 'git stash [list|pop]', 'Put temporary changes aside so you can resume work later. In real Git, apply and pop differ in whether the saved entry is kept after a successful restoration.', [['list', 'List saved entries.'], ['pop', 'Restore the latest saved entry and remove it after success.']], 'git stash list']
  ]) add('git', 'git ' + name, syntax, description, labels, [example(sample, 'Inspect the virtual repository.')], 'Begin with a virtual repository or a seeded exercise.', git + 'git-' + name);

  for (const [name, exampleCommand, detail] of [
    ['base64url', 'base64url hi', 'Use the URL-safe alphabet. The characters - and _ replace + and / in ordinary Base64.'],
    ['base32', 'base32 hi', 'Write bytes using an alphabet of 32 symbols. Standard Base32 normally uses letters A–Z and digits 2–7.'],
    ['binary', 'binary hi', 'Display each byte in base 2. Grouping into eight bits makes the byte boundaries visible.'],
    ['octal', 'octal hi', 'Display byte values using the digits 0 through 7.'],
    ['decimal', 'decimal hi', 'Display byte values as base-10 numbers.'],
    ['url', 'url hi', 'Percent-encode text for use in a URL component. Percent escapes show byte values in hex.'],
    ['html', 'html "<b>"', 'Convert between literal characters and HTML entities. For example, &lt; represents a less-than sign.'],
    ['unicode', 'unicode hi', 'Convert between text and escape sequences that represent characters.']
  ]) add('crypto', name, name + ' [-d] TEXT', detail, [['-d', 'Reverse this encoding and show the decoded text.']], [example(exampleCommand, 'See the encoded representation of a short input.')], 'Encoding is reversible and uses no secret key.');

  /* ---- Comprehensive PowerShell Reference Pages (all flags & aliases) ---- */
  for (const [name, syntax, description, labels, sample, note] of [
    ['Get-Location', 'Get-Location', 'Print the current working directory path (aliases: pwd, gl).', [], 'Get-Location', 'Use Set-Location (cd) to move elsewhere.'],
    ['Set-Location', 'Set-Location [-Path] PATH | -', 'Change the active working directory (aliases: cd, sl, chdir).', [
      ['-Path PATH', 'Target folder (~ for home, .. for parent, - for previous).'],
      ['-PassThru', 'Return the new location object.']
    ], 'Set-Location ..', 'Backslashes and forward slashes both work in PowerShell paths.'],
    ['Push-Location', 'Push-Location [PATH]', 'Save the current folder onto the location stack and optionally jump to PATH (alias: pushd).', [
      ['-Path PATH', 'Directory to move into after pushing current path.']
    ], 'Push-Location ..', 'Pair with Pop-Location (popd) to jump right back.'],
    ['Pop-Location', 'Pop-Location', 'Return to the most recently saved directory on the stack (alias: popd).', [], 'Pop-Location', 'Great for temporarily stepping into another folder.'],
    ['Set-Content', 'Set-Content -Path FILE -Value TEXT [-Encoding ENC] [-NoNewline]', 'Overwrite a file with new text (alias: sc). Creates the file if it does not exist.', [
      ['-Path FILE', 'Target file to write.'],
      ['-Value TEXT', 'Content to write into the file.'],
      ['-Encoding ENC', 'Text encoding such as UTF8, ASCII, Unicode.'],
      ['-NoNewline', 'Do not append a trailing newline.']
    ], 'Set-Content hello.txt "hello powershell"', 'Warning: overwrites existing contents — use Add-Content to append.'],
    ['Add-Content', 'Add-Content -Path FILE -Value TEXT', 'Append lines to the end of a file without erasing existing content (alias: ac).', [
      ['-Path FILE', 'File to append to.'],
      ['-Value TEXT', 'Text to append.']
    ], 'Add-Content notes.txt "new line"', 'Safe alternative to Set-Content when keeping existing lines.'],
    ['Clear-Content', 'Clear-Content -Path FILE', 'Erase all text inside a file while keeping the empty file itself (alias: clc).', [
      ['-Path FILE', 'File to empty.']
    ], 'Clear-Content temp.txt', 'Unlike Remove-Item, the file remains on disk with 0 bytes.'],
    ['New-Item', 'New-Item -Path PATH [-ItemType File|Directory] [-Value TEXT] [-Force]', 'Create a new file or folder (alias: ni; mkdir creates folders).', [
      ['-ItemType TYPE', 'File (default) or Directory.'],
      ['-Value TEXT', 'Initial content for a new file.'],
      ['-Force', 'Create missing parent folders or overwrite existing item.']
    ], 'New-Item -ItemType Directory logs', 'mkdir logs is a quick shortcut for New-Item -ItemType Directory.'],
    ['Remove-Item', 'Remove-Item -Path PATH [-Recurse] [-Force] [-WhatIf]', 'Delete files or folders (aliases: rm, del, ri, erase, rd, rmdir).', [
      ['-Recurse', 'Delete a folder and everything inside it.'],
      ['-Force', 'Include hidden or read-only items.'],
      ['-WhatIf', 'Preview what would be deleted without deleting anything.']
    ], 'Remove-Item temp.txt', 'Use -WhatIf first when deleting recursively on your real PC.'],
    ['Copy-Item', 'Copy-Item -Path SRC -Destination DST [-Recurse] [-Force]', 'Copy files or directory trees (aliases: cp, copy, cpi).', [
      ['-Recurse', 'Copy subdirectories and their contents.'],
      ['-Force', 'Overwrite existing destination files.']
    ], 'Copy-Item notes.txt notes.bak', 'Add -Recurse when copying folders.'],
    ['Move-Item', 'Move-Item -Path SRC -Destination DST [-Force]', 'Move or rename a file or folder (aliases: mv, move, mi).', [
      ['-Force', 'Overwrite destination if it already exists.']
    ], 'Move-Item notes.bak notes-old.txt', 'Moves across folders or renames in place.'],
    ['Rename-Item', 'Rename-Item -Path PATH -NewName NAME', 'Rename an item in its current folder (aliases: ren, rni).', [
      ['-NewName NAME', 'New filename (name only, not a folder path).']
    ], 'Rename-Item notes-old.txt archive.txt', 'Use Move-Item if you also want to move to a different folder.'],
    ['Test-Path', 'Test-Path -Path PATH [-PathType Leaf|Container]', 'Return True if a file or folder exists, False otherwise.', [
      ['-PathType Leaf', 'Return True only if PATH is a file.'],
      ['-PathType Container', 'Return True only if PATH is a folder.']
    ], 'Test-Path notes.txt', 'Ideal for `if (Test-Path file) { ... }` guards.'],
    ['Split-Path', 'Split-Path PATH [-Leaf | -Parent | -Extension]', 'Extract the filename (-Leaf), parent folder (-Parent), or extension from a path.', [
      ['-Leaf', 'Return only the final file or folder name.'],
      ['-Parent', 'Return the parent folder (default).'],
      ['-Extension', 'Return the file extension.']
    ], 'Split-Path -Leaf C:\\Users\\notes.txt', 'Pair with Join-Path for clean cross-platform path math.'],
    ['Join-Path', 'Join-Path -Path BASE -ChildPath CHILD', 'Combine path segments with the proper separator.', [
      ['-Path BASE', 'Parent path.'],
      ['-ChildPath CHILD', 'Child segment to append.']
    ], 'Join-Path web js', 'Avoids doubled or missing slashes.'],
    ['Select-Object', 'Select-Object [-Property NAME,...] [-ExpandProperty NAME] [-First N] [-Last N] [-Skip N] [-Unique]', 'Choose columns, extract raw property values, or slice rows in an object pipeline (alias: select).', [
      ['-Property LIST', 'Keep only the named columns (comma-separated).'],
      ['-ExpandProperty NAME', 'Unwrap one property into plain strings/values.'],
      ['-First N', 'Take only the first N objects.'],
      ['-Last N', 'Take only the last N objects.'],
      ['-Skip N', 'Skip the first N objects.'],
      ['-Unique', 'Remove duplicate objects.']
    ], 'Get-ChildItem | Select-Object -First 3', 'Use -ExpandProperty when you want plain strings instead of a table.'],
    ['Sort-Object', 'Sort-Object [-Property NAME] [-Descending] [-Unique]', 'Sort pipeline objects by one or more properties (alias: sort).', [
      ['-Property NAME', 'Property to sort on (e.g. CPU, Length, Name).'],
      ['-Descending', 'Largest or Z-to-A first.'],
      ['-Unique', 'Drop duplicate values while sorting.']
    ], 'Get-Process | Sort-Object CPU -Descending', 'Always sort before Select-Object -First N to get top-N results.'],
    ['Where-Object', 'Where-Object { $_.PROP -OP VALUE }  |  Where-Object PROP -OP VALUE', 'Filter pipeline objects, keeping only those matching a condition (aliases: where, ?).', [
      ['-eq / -ne', 'Equal / not equal (case-insensitive by default; -ceq is case-sensitive).'],
      ['-gt / -lt / -ge / -le', 'Greater than, less than, greater/equal, less/equal.'],
      ['-like / -notlike', 'Wildcard pattern match (* and ?).'],
      ['-match / -notmatch', 'Regular expression match.'],
      ['-contains / -in', 'Check collection membership.'],
      ['$_', 'Current object inside a { ... } script block.']
    ], 'Get-Service | Where-Object Status -eq Running', 'Filter with Where-Object BEFORE Format-Table (Format-Table turns objects into text).'],
    ['ForEach-Object', 'ForEach-Object { $_.PROP }', 'Run a script block once for every object in the pipeline (aliases: foreach, %).', [
      ['$_', 'The current object flowing through the pipe.'],
      ['-Begin / -Process / -End', 'Run setup, per-item, and teardown blocks.']
    ], 'Get-Process | ForEach-Object { $_.ProcessName }', 'Shorthand % { $_.Name } is very common in one-liners.'],
    ['Group-Object', 'Group-Object [-Property] NAME [-NoElement]', 'Group pipeline objects sharing a property value and count each group (alias: group).', [
      ['-Property NAME', 'Property to group by (e.g. Status, Extension).'],
      ['-NoElement', 'Show only counts and names, omitting the member list.']
    ], 'Get-Service | Group-Object Status', 'Great for quick frequency tables without writing loops.'],
    ['Measure-Object', 'Measure-Object [-Line] [-Word] [-Character] [-Sum] [-Average] [-Maximum] [-Minimum]', 'Count rows/lines/words/characters or compute numeric stats on a property (alias: measure).', [
      ['-Line', 'Count lines of text.'],
      ['-Word', 'Count words.'],
      ['-Character', 'Count characters.'],
      ['-Sum / -Average / -Maximum / -Minimum', 'Numeric statistics on a -Property.']
    ], 'Get-Content notes.txt | Measure-Object -Line', 'The PowerShell counterpart to Unix wc.'],
    ['Format-Table', 'Format-Table [PROP,...] [-AutoSize] [-Wrap]', 'Render pipeline objects as aligned columns (alias: ft).', [
      ['-AutoSize', 'Size columns to fit content cleanly.'],
      ['-Wrap', 'Wrap long cells instead of truncating with ….']
    ], 'Get-Process | Format-Table -AutoSize', 'Always place Format-Table at the very END of a pipeline.'],
    ['Format-List', 'Format-List [PROP,...]', 'Render every object as vertical Key : Value pairs (alias: fl).', [
      ['*', 'Show every property on the object (Format-List *).']
    ], 'Get-Service Dhcp | Format-List', 'Best way to inspect all fields of a single object.'],
    ['Get-Member', 'Get-Member [-MemberType Property|Method]', 'Inspect the type, properties, and methods of objects in a pipeline (alias: gm).', [
      ['-MemberType TYPE', 'Filter to Property, NoteProperty, or Method.']
    ], 'Get-Process | Get-Member', 'Run | gm whenever you wonder what properties Where-Object can filter on.'],
    ['ConvertTo-Json', 'ConvertTo-Json [-Depth N] [-Compress]', 'Serialize pipeline objects into JSON text.', [
      ['-Depth N', 'Nesting depth to serialize (default 2; raise to 5+ for nested objects).'],
      ['-Compress', 'Emit compact single-line JSON without whitespace.']
    ], 'Get-Service | Select-Object -First 2 | ConvertTo-Json', 'Pair with ConvertFrom-Json to parse JSON back into objects.'],
    ['ConvertFrom-Json', 'ConvertFrom-Json', 'Parse JSON text into live PowerShell objects.', [], '\'{"a":1}\' | ConvertFrom-Json', 'Lets you access JSON fields directly with dot notation (.a).'],
    ['Out-File', 'Out-File -FilePath FILE [-Append] [-Encoding ENC]', 'Save formatted pipeline output to a file.', [
      ['-Append', 'Add to the end of FILE instead of overwriting.'],
      ['-Encoding ENC', 'Character encoding (UTF8, ASCII, etc.).']
    ], 'Get-Process | Out-File procs.txt', 'Use Tee-Object if you want to both save and keep seeing the output.'],
    ['Tee-Object', 'Tee-Object -FilePath FILE [-Append]', 'Save pipeline output to a file AND pass it along the pipeline (alias: tee).', [
      ['-Append', 'Append instead of overwriting.']
    ], 'Get-Process | Tee-Object procs.txt | Measure-Object', 'Same idea as Unix tee.'],
    ['Get-FileHash', 'Get-FileHash -Path FILE [-Algorithm SHA256|SHA1|SHA512|MD5]', 'Compute a cryptographic digest of a file’s bytes.', [
      ['-Algorithm ALG', 'SHA256 (default), SHA1, SHA384, SHA512, or MD5.']
    ], 'Get-FileHash notes.txt', 'Use to verify file integrity before and after transfers.'],
    ['Compress-Archive', 'Compress-Archive -Path SRC -DestinationPath OUT.zip [-Force]', 'Create a .zip archive from files or folders.', [
      ['-DestinationPath ZIP', 'Path of the output zip file.'],
      ['-Force', 'Overwrite an existing zip file.'],
      ['-Update', 'Add or refresh files inside an existing zip.']
    ], 'Compress-Archive notes.txt notes.zip', 'Pair with Expand-Archive to unzip.'],
    ['Expand-Archive', 'Expand-Archive -Path FILE.zip [-DestinationPath DIR] [-Force]', 'Extract a .zip archive into a directory.', [
      ['-DestinationPath DIR', 'Folder to extract into.'],
      ['-Force', 'Overwrite existing extracted files.']
    ], 'Expand-Archive notes.zip', 'PowerShell’s built-in unzip.'],
    ['Get-Process', 'Get-Process [[-Name] PATTERN] [-Id PID]', 'List running processes with Id, ProcessName, CPU, and memory (aliases: ps, gps).', [
      ['-Name PAT', 'Filter by process name (wildcards allowed).'],
      ['-Id PID', 'Look up one process by numeric PID.']
    ], 'Get-Process | Sort-Object CPU -Descending | Select-Object -First 5', 'Pipe directly into Stop-Process to terminate matching processes.'],
    ['Stop-Process', 'Stop-Process [-Id PID | -Name NAME] [-Force] [-WhatIf]', 'Terminate running processes (aliases: kill, spps).', [
      ['-Id PID', 'Stop by process ID.'],
      ['-Name NAME', 'Stop by process name.'],
      ['-Force', 'Stop without prompting for confirmation.']
    ], 'Stop-Process -Id 2210', 'Check PID with Get-Process first.'],
    ['Get-Service', 'Get-Service [[-Name] PATTERN]', 'List Windows services and whether each is Running or Stopped (alias: gsv).', [
      ['-Name PAT', 'Filter by service name wildcard.']
    ], 'Get-Service | Where-Object Status -eq Running', 'Pair with Start-Service, Stop-Service, and Restart-Service.'],
    ['Get-Command', 'Get-Command [PATTERN] [-CommandType Cmdlet|Alias|Function]', 'Discover available cmdlets, aliases, functions, and executables (alias: gcm).', [
      ['-CommandType TYPE', 'Filter to Cmdlet, Alias, Function, or Application.'],
      ['-Module NAME', 'Show commands belonging to one module.']
    ], 'Get-Command Get-Net*', 'Fastest way to discover cmdlets when you only remember part of the name.'],
    ['Get-Alias', 'Get-Alias [NAME] [-Definition CMDLET]', 'Show what a short alias (like ls, gc, sls) maps to (alias: gal).', [
      ['-Definition CMD', 'Find every alias that points to CMD.']
    ], 'Get-Alias gci', 'Use Get-Alias -Definition Get-ChildItem to see all shortcuts for one cmdlet.'],
    ['Invoke-WebRequest', 'Invoke-WebRequest -Uri URL [-Method GET|POST] [-Headers HASH] [-Body STR] [-OutFile FILE]', 'Send an HTTP/HTTPS request and return a response object with StatusCode, Headers, and Content (aliases: iwr, curl, wget).', [
      ['-Uri URL', 'Target HTTP/HTTPS URL.'],
      ['-Method VERB', 'GET, POST, PUT, PATCH, DELETE, HEAD.'],
      ['-Headers HASH', 'Hashtable of request headers.'],
      ['-Body DATA', 'Request payload string or hashtable.'],
      ['-OutFile FILE', 'Download response directly to a file.'],
      ['-UseBasicParsing', 'Avoid legacy IE HTML parser in Windows PowerShell 5.1.']
    ], 'Invoke-WebRequest https://api.internal/health', 'Use Invoke-RestMethod (irm) when calling JSON APIs to auto-parse JSON.'],
    ['Invoke-RestMethod', 'Invoke-RestMethod -Uri URL [-Method VERB] [-Body JSON]', 'Call a REST/JSON endpoint and automatically parse the JSON response into PowerShell objects (alias: irm).', [
      ['-Method VERB', 'HTTP method (GET, POST, PUT, DELETE).'],
      ['-ContentType TYPE', 'Often "application/json".']
    ], 'Invoke-RestMethod https://api.internal/health', 'Returns live objects ready for | Select-Object or dot access.'],
    ['Test-NetConnection', 'Test-NetConnection -ComputerName HOST [-Port N] [-InformationLevel Detailed]', 'Test DNS resolution, ICMP reachability, and whether a specific TCP port is open (alias: tnc).', [
      ['-Port N', 'TCP port number to probe (e.g. 443, 22, 8080).'],
      ['-InformationLevel Detailed', 'Include latency, route, and source address.']
    ], 'Test-NetConnection api.internal -Port 443', 'The PowerShell superpower replacing ping + telnet/nc.'],
    ['Resolve-DnsName', 'Resolve-DnsName -Name DOMAIN [-Type A|AAAA|MX|TXT|NS] [-Server DNS]', 'Perform DNS lookups and return structured DNS record objects.', [
      ['-Type TYPE', 'Record type: A, AAAA, CNAME, MX, TXT, NS, SOA.'],
      ['-Server IP', 'Query a specific DNS server.']
    ], 'Resolve-DnsName api.internal', 'Returns objects so you can pipe into Select-Object IPAddress.'],
    ['Get-NetTCPConnection', 'Get-NetTCPConnection [-State Listen|Established] [-LocalPort N]', 'Inspect active TCP sockets, listening ports, and owning process IDs.', [
      ['-State STATE', 'Filter to Listen, Established, TimeWait, etc.'],
      ['-LocalPort N', 'Filter to a specific local port.']
    ], 'Get-NetTCPConnection | Where-Object State -eq Listen', 'Structured PowerShell replacement for netstat -ano.'],
    ['Get-NetIPAddress', 'Get-NetIPAddress [-AddressFamily IPv4|IPv6]', 'List IP addresses assigned to every network interface.', [
      ['-AddressFamily FAM', 'IPv4 or IPv6.'],
      ['-InterfaceAlias NAME', 'Filter to one adapter (e.g. Wi-Fi, Ethernet).']
    ], 'Get-NetIPAddress', 'Pipe into Format-Table InterfaceAlias,IPAddress for a clean summary.'],
    ['tree', 'tree [PATH] [/f] [/a] [-L N] [-d]', 'Draw the folder hierarchy as a clean indented tree. Works in both App-only and Whole-PC modes.', [
      ['/f', 'Include files inside every folder.'],
      ['/a', 'Use plain ASCII branch lines.'],
      ['-L N', 'Limit recursion depth to N levels.'],
      ['-d', 'Show directories only.']
    ], 'tree -L 2', 'In Whole-PC mode MoundShell uses a fast UTF-8 tree that never hangs on large home folders.']
  ]) add('powershell', name, syntax, description, labels, [example(sample, 'Try this PowerShell command.')], note, ps);

  /* ---- Comprehensive Command Prompt (CMD) Reference Pages (all /switches) ---- */
  for (const [name, syntax, description, labels, sample, note] of [
    ['cd', 'cd [/d] [PATH]', 'Print the current directory (with no arguments) or change to PATH. Also spelled chdir.', [
      ['/d', 'Change both the drive letter (e.g. D:\\) and directory at the same time.'],
      ['..', 'Move up one parent directory.'],
      ['\\', 'Jump to the root of the current drive.']
    ], 'cd', 'Without /d, switching drives in CMD requires typing the drive letter (e.g. D:).'],
    ['type', 'type FILE', 'Display the contents of a text file (CMD’s equivalent of cat).', [], 'type notes.txt', 'Pipe into find, findstr, or sort: type notes.txt | find /i "patch".'],
    ['more', 'more [FILE]  |  COMMAND | more', 'Display text output one screen at a time.', [
      ['/c', 'Clear screen before displaying each page.'],
      ['/s', 'Squeeze multiple blank lines into one.'],
      ['+N', 'Start displaying at line N.']
    ], 'more notes.txt', 'Works either with a filename or at the end of a pipe.'],
    ['copy', 'copy [/y] [/v] [/b] SRC DST', 'Copy one or more files to another location.', [
      ['/y', 'Suppress prompt before overwriting an existing destination file.'],
      ['/v', 'Verify that new files are written accurately.'],
      ['/b', 'Binary copy mode (useful when concatenating files with +).']
    ], 'copy notes.txt notes.bak', 'Use xcopy or robocopy for whole directory trees.'],
    ['xcopy', 'xcopy SRC DST [/s] [/e] [/i] [/y] [/h]', 'Copy files and directory trees.', [
      ['/s', 'Copy non-empty subdirectories.'],
      ['/e', 'Copy all subdirectories including empty ones.'],
      ['/i', 'Assume destination is a directory when copying multiple files.'],
      ['/y', 'Overwrite without prompting.'],
      ['/h', 'Include hidden and system files.']
    ], 'xcopy notes.txt backup.txt', 'Robocopy is the modern replacement for mirroring folders.'],
    ['robocopy', 'robocopy SRC DST [FILES] [/e] [/mir] [/mt] [/z]', 'Robust folder copy and mirror tool built into Windows.', [
      ['/e', 'Copy subdirectories including empty ones.'],
      ['/mir', 'Mirror a directory tree (warning: deletes extra files in DST).'],
      ['/mt[:N]', 'Multi-threaded copy (default 8 threads).'],
      ['/z', 'Restartable mode for unstable network links.'],
      ['/r:N /w:N', 'Retry count and wait seconds between retries.']
    ], 'robocopy src dst', 'Test mirrors carefully before using /mir on real folders.'],
    ['move', 'move [/y] SRC DST', 'Move files or rename a directory.', [
      ['/y', 'Overwrite destination without prompting.']
    ], 'move notes.bak archive.txt', 'Use ren to rename in place.'],
    ['ren', 'ren OLDNAME NEWNAME', 'Rename a file or directory in place (also spelled rename).', [], 'ren archive.txt notes-old.txt', 'NEWNAME must be a name only, not a different drive or folder.'],
    ['del', 'del [/f] [/s] [/q] [/p] FILE', 'Delete one or more files (also spelled erase).', [
      ['/f', 'Force deletion of read-only files.'],
      ['/s', 'Delete matching files from all subdirectories.'],
      ['/q', 'Quiet mode: no confirmation prompt on wildcards.'],
      ['/p', 'Prompt before deleting each file.']
    ], 'del notes-old.txt', 'Use rd /s /q to delete a non-empty folder.'],
    ['mkdir', 'mkdir PATH', 'Create a directory (and any missing parent directories). Shortcut: md.', [], 'mkdir logs', 'Quote paths with spaces: mkdir "my folder".'],
    ['rmdir', 'rmdir [/s] [/q] PATH', 'Remove a directory. Shortcut: rd.', [
      ['/s', 'Remove the directory and all files and subfolders inside it.'],
      ['/q', 'Quiet mode: do not ask confirmation with /s.']
    ], 'rmdir logs', 'Without /s, rmdir only removes empty folders.'],
    ['tree', 'tree [PATH] [/f] [/a]', 'Display a visual tree of folders (and files with /f).', [
      ['/f', 'Display filenames inside each folder as well as folder names.'],
      ['/a', 'Use ASCII characters (+---, \\---) instead of extended box-drawing lines.']
    ], 'tree /f', 'In Whole-PC mode MoundShell renders crisp UTF-8 trees and also supports -L N depth limits.'],
    ['fc', 'fc [/b] [/l] [/n] [/c] [/w] FILE1 FILE2', 'Compare two files and show line or byte differences.', [
      ['/n', 'Show line numbers during ASCII comparison.'],
      ['/c', 'Ignore letter case.'],
      ['/w', 'Compress whitespace (tabs/spaces) for comparison.'],
      ['/b', 'Perform a binary byte-by-byte comparison.']
    ], 'fc notes.txt notes.txt', 'CMD’s built-in counterpart to Unix diff.'],
    ['attrib', 'attrib [+r|-r] [+h|-h] [+s|-s] [+a|-a] [FILE] [/s] [/d]', 'Display or modify Windows file attributes (Read-only, Hidden, System, Archive).', [
      ['+h / -h', 'Set or clear the Hidden attribute.'],
      ['+r / -r', 'Set or clear the Read-only attribute.'],
      ['+s / -s', 'Set or clear the System attribute.'],
      ['/s', 'Apply to matching files in all subdirectories.'],
      ['/d', 'Process folders as well as files.']
    ], 'attrib notes.txt', 'Run attrib with no flags to inspect current attributes.'],
    ['icacls', 'icacls PATH [/grant USER:PERM] [/remove USER] [/t] [/c]', 'Display or modify NTFS access control permissions.', [
      ['/grant USER:(F|M|RX|R|W)', 'Grant Full, Modify, Read+Execute, Read, or Write rights.'],
      ['/remove USER', 'Remove access rules for USER.'],
      ['/inheritance:r', 'Remove inherited permissions.'],
      ['/t', 'Apply recursively to all matching files and subfolders.'],
      ['/c', 'Continue on errors.']
    ], 'icacls notes.txt', 'Windows counterpart to chmod/setfacl.'],
    ['set', 'set [NAME[=VALUE]]  |  set /a NAME=EXPR', 'List environment variables, view variables starting with a prefix, or assign a variable.', [
      ['/a', 'Evaluate a numeric arithmetic expression (e.g. set /a total=6*7).'],
      ['/p', 'Prompt the user for input (interactive batch scripts).']
    ], 'set', 'Read a variable back with percent signs: echo %PATH%.'],
    ['echo', 'echo TEXT  |  echo %VAR%  |  echo.', 'Print text or expanded %VAR% values, or redirect text into a file.', [
      ['echo.', 'Print a blank line.'],
      ['@echo off', 'Hide command echoing inside .bat/.cmd scripts.']
    ], 'echo hello world', 'Redirect with > file (overwrite) or >> file (append).'],
    ['where', 'where [/r DIR] [/q] [/t] PATTERN', 'Locate executable files on PATH (or recursively under DIR).', [
      ['/r DIR', 'Search recursively starting at DIR.'],
      ['/t', 'Display file size, date, and time alongside each match.'],
      ['/q', 'Quiet mode: return exit code only.']
    ], 'where ping', 'CMD’s equivalent of Unix which.'],
    ['whoami', 'whoami [/all | /groups | /priv | /user]', 'Print current domain\\user, group memberships, and Windows privileges.', [
      ['/all', 'Show user SID, groups, and security privileges.'],
      ['/groups', 'List group memberships.'],
      ['/priv', 'List enabled/disabled Windows security privileges.']
    ], 'whoami', 'whoami /priv is essential when auditing Windows permissions.'],
    ['systeminfo', 'systeminfo [/fo TABLE|LIST|CSV]', 'Display detailed OS build, hardware, RAM, boot time, hotfixes, and NIC info.', [
      ['/fo FORMAT', 'Output as LIST (default), TABLE, or CSV.']
    ], 'systeminfo', 'Pipe into findstr (systeminfo | findstr /i "OS Boot") for quick summaries.'],
    ['tasklist', 'tasklist [/v] [/svc] [/fi FILTER] [/fo TABLE|CSV|LIST]', 'List running processes with image name, PID, session, and memory usage.', [
      ['/v', 'Verbose output including status, user, CPU time, and window title.'],
      ['/svc', 'Display services hosted inside each process.'],
      ['/fi FILTER', 'Filter rows (e.g. /fi "memusage gt 50000").'],
      ['/fo FORMAT', 'TABLE, LIST, or CSV output.']
    ], 'tasklist', 'Pipe into findstr to locate a specific PID for taskkill.'],
    ['sc', 'sc <query|start|stop|qc|config> [SERVICE]', 'Inspect and control Windows services via the Service Control Manager.', [
      ['query [NAME]', 'Show service status and state.'],
      ['qc NAME', 'Query service configuration and binary path.'],
      ['start / stop NAME', 'Start or stop a Windows service.']
    ], 'sc query WinDefend', 'In PowerShell, use sc.exe (because sc is an alias for Set-Content).'],
    ['schtasks', 'schtasks /query [/fo LIST|TABLE|CSV] [/v]', 'View or manage Windows Scheduled Tasks.', [
      ['/query', 'List scheduled tasks.'],
      ['/fo FORMAT', 'Format output as TABLE, LIST, or CSV.'],
      ['/v', 'Verbose details including command run and author.']
    ], 'schtasks', 'Windows counterpart to crontab.'],
    ['reg', 'reg <query|add|delete|export> KEY [/s] [/v VALUE]', 'Read or edit Windows Registry keys from the command line.', [
      ['query KEY', 'List subkeys and values under KEY (HKLM, HKCU, etc.).'],
      ['/s', 'Recurse into all subkeys.'],
      ['/v NAME', 'Query one specific value name.']
    ], 'reg query HKLM\\Software', 'Always export a key with reg export before modifying real Registry keys.'],
    ['net', 'net <user|localgroup|share|start|stop|use> [ARGS]', 'Manage local accounts, groups, network shares, and services.', [
      ['user [NAME]', 'List user accounts or inspect one account.'],
      ['localgroup [NAME]', 'List local groups or members of one group.'],
      ['share', 'List shared folders on this PC.'],
      ['start / stop SVC', 'List running services or start/stop one.']
    ], 'net user', 'net localgroup Administrators shows every admin account.'],
    ['ipconfig', 'ipconfig [/all | /flushdns | /release | /renew | /displaydns]', 'Inspect IPv4/IPv6 network adapter settings and manage DHCP/DNS cache.', [
      ['/all', 'Full details: MAC address, DHCP server, DNS servers, lease times.'],
      ['/flushdns', 'Clear the Windows DNS resolver cache.'],
      ['/displaydns', 'Show cached DNS records.'],
      ['/release / /renew', 'Release or renew DHCP leases.']
    ], 'ipconfig /all', 'ipconfig /flushdns fixes stale DNS entries immediately.'],
    ['ping', 'ping [-n COUNT] [-t] [-l BYTES] [-4|-6] HOST', 'Send ICMP echo requests to test host reachability and round-trip latency.', [
      ['-n COUNT', 'Number of echo requests to send (default 4).'],
      ['-t', 'Ping continuously until stopped with Ctrl+C.'],
      ['-l BYTES', 'Set send buffer size.'],
      ['-4 / -6', 'Force IPv4 or IPv6.']
    ], 'ping -n 2 10.0.0.5', 'Note CMD uses -n for count while Unix ping uses -c.'],
    ['tracert', 'tracert [-d] [-h MAXHOPS] [-w MS] HOST', 'Trace the network router hops to a destination host.', [
      ['-d', 'Do not resolve IP addresses to hostnames (much faster).'],
      ['-h N', 'Maximum number of hops (default 30).'],
      ['-w MS', 'Timeout per reply in milliseconds.']
    ], 'tracert -d 10.0.0.5', 'Use -d to skip slow reverse-DNS lookups.'],
    ['netstat', 'netstat [-a] [-n] [-o] [-b] [-p PROTO] [-r]', 'Display active network connections, listening ports, PIDs, and routing table.', [
      ['-a', 'Show all connections and listening ports.'],
      ['-n', 'Display numerical addresses and ports (skip DNS).'],
      ['-o', 'Show owning process ID (PID) for each connection.'],
      ['-r', 'Display the routing table.'],
      ['-p TCP|UDP', 'Filter by protocol.']
    ], 'netstat -ano', 'netstat -ano | findstr LISTENING shows every listening port and PID.'],
    ['nslookup', 'nslookup [-type=TYPE] DOMAIN [SERVER]', 'Query DNS records for a domain name or reverse-lookup an IP.', [
      ['-type=TXT|MX|NS|AAAA', 'Query a specific DNS record type.']
    ], 'nslookup api.internal', 'Pass a DNS server IP at the end (e.g. nslookup example.com 1.1.1.1).'],
    ['arp', 'arp -a', 'Display or modify the IP-to-MAC address neighbor cache.', [
      ['-a', 'List all current ARP table entries.']
    ], 'arp -a', 'Useful for seeing hosts on your local LAN segment.'],
    ['route', 'route print', 'Inspect or modify the Windows IPv4/IPv6 routing table.', [
      ['print', 'Display the current routing table and default gateway.']
    ], 'route print', 'Check the 0.0.0.0 route to find your default gateway.'],
    ['winget', 'winget <list|search|install|upgrade|uninstall> [PKG]', 'Windows Package Manager CLI for searching and managing installed software.', [
      ['list', 'List installed applications.'],
      ['search TERM', 'Search the winget catalog.'],
      ['install ID', 'Install a package.'],
      ['upgrade --all', 'Upgrade installed packages.']
    ], 'winget list', 'Works natively in Whole-PC mode on Windows 10/11.'],
    ['timeout', 'timeout /t SECONDS [/nobreak]', 'Pause script execution for a specified number of seconds.', [
      ['/t SECONDS', 'Number of seconds to wait.'],
      ['/nobreak', 'Ignore key presses while waiting (Ctrl+C still stops).']
    ], 'timeout /t 2', 'Useful for waiting between retries in batch scripts.'],
    ['call', 'call COMMAND', 'Invoke another batch file or command and return control cleanly.', [], 'call echo ok', 'Prevents a nested batch file from terminating the caller.'],
    ['rem', 'rem COMMENT TEXT', 'Write a non-executing comment line in a batch file or command.', [], 'rem step 1', 'Ignored by CMD; use to document scripts.']
  ]) add('cmd', name, syntax, description, labels, [example(sample, 'Try this Command Prompt command.')], note, ms + name.toLowerCase());

  /* ---- Comprehensive Zsh / macOS Reference Pages (all flags & examples) ---- */
  const zshDoc = 'https://zsh.sourceforge.io/Doc/Release/';
  pages.zsh = Object.assign(Object.create(null), pages.bash || {});
  for (const [name, syntax, description, labels, sample, note] of [
    ['brew', 'brew <list|install|uninstall|search|info|update|upgrade|doctor|services|--version|--prefix> [FORMULA]', 'Homebrew package manager for macOS formulae, casks, and background services.', [
      ['list', 'List every installed Homebrew formula.'],
      ['search TERM', 'Search available macOS formulae.'],
      ['install FORMULA', 'Download and install a formula into /opt/homebrew.'],
      ['uninstall FORMULA', 'Remove an installed formula.'],
      ['info FORMULA', 'Show version, dependencies, and install status.'],
      ['update / upgrade', 'Fetch newest formula definitions or upgrade installed packages.'],
      ['services list', 'Inspect background launchd services managed by Homebrew.'],
      ['doctor', 'Diagnose common Homebrew configuration issues.'],
      ['--prefix', 'Print Homebrew installation root (/opt/homebrew on Apple Silicon).']
    ], 'brew list', 'In Whole-PC mode on Windows, `brew list` and `brew search` delegate to winget automatically.'],
    ['sw_vers', 'sw_vers [-productName | -productVersion | -buildVersion]', 'Print the macOS product name, release version, and Darwin build identifier.', [
      ['-productName', 'Print only the product name (e.g. macOS).'],
      ['-productVersion', 'Print only the release version (e.g. 15.2).'],
      ['-buildVersion', 'Print only the build identifier (e.g. 24C101).']
    ], 'sw_vers', 'The macOS counterpart to /etc/os-release or winver.'],
    ['pbcopy', 'COMMAND | pbcopy', 'Copy piped standard input directly into the system clipboard.', [], 'echo "hello macOS" | pbcopy', 'In Whole-PC mode this writes to your real PC clipboard! Pair with pbpaste.'],
    ['pbpaste', 'pbpaste', 'Write the current system clipboard contents to standard output.', [], 'pbpaste', 'Pipe into wc, grep, or > clip.txt to process clipboard text.'],
    ['open', 'open [-a APP] [-R] [-e] TARGET', 'Open a file, directory, or URL with macOS’s default app, a specific app (-a), or reveal it in Finder/Explorer (-R).', [
      ['-a APP', 'Open target with the named application (e.g. -a Safari).'],
      ['-R', 'Reveal the file in Finder (or Explorer in Whole-PC Windows mode).'],
      ['-e', 'Open the file in TextEdit.']
    ], 'open notes.txt', 'Works on local files, folders (`open .`), and https:// URLs.'],
    ['mdfind', 'mdfind [-name] [-onlyin DIR] QUERY', 'Search files across folders by filename or text content using Spotlight.', [
      ['-name QUERY', 'Match filenames only (faster than full-text search).'],
      ['-onlyin DIR', 'Restrict the search to one directory tree.']
    ], 'mdfind todo', 'Fast macOS Spotlight search directly from the terminal.'],
    ['mdls', 'mdls FILE', 'Display Spotlight metadata attributes (kMDItemFSName, size, kind, timestamps) for a file.', [], 'mdls notes.txt', 'Shows richer Spotlight metadata than plain ls -l.'],
    ['defaults', 'defaults <domains|read|write|delete> [DOMAIN] [KEY] [VALUE]', 'Read, modify, or delete macOS user preference plists (Finder, Dock, NSGlobalDomain).', [
      ['domains', 'List all preference domains.'],
      ['read DOMAIN [KEY]', 'Show all preferences in a domain, or one key.'],
      ['write DOMAIN KEY VAL', 'Set a preference key (supports -bool, -int, -string).'],
      ['delete DOMAIN KEY', 'Remove a custom preference key.']
    ], 'defaults read com.apple.finder', 'Classic way to toggle hidden macOS settings like AppleShowAllFiles.'],
    ['launchctl', 'launchctl <list|print|start|stop|bootstrap|bootout> [LABEL]', 'Inspect and control macOS launchd background daemons and user agents.', [
      ['list', 'List loaded launchd services with PID and exit status.'],
      ['print TARGET', 'Show detailed service status and binary path.'],
      ['start / stop LABEL', 'Start or stop a launchd job.']
    ], 'launchctl list', 'The macOS counterpart to Linux systemctl.'],
    ['diskutil', 'diskutil <list|info|apfs> [DISK]', 'Inspect physical disks, partitions, and APFS containers/volumes on macOS.', [
      ['list', 'List all attached disks and partitions.'],
      ['info DISK', 'Show detailed capacity, mount point, and filesystem for a volume.'],
      ['apfs list', 'Show APFS containers and synthesized volumes.']
    ], 'diskutil list', 'Use diskutil info disk3s1 to check free space and APFS details.'],
    ['sysctl', 'sysctl [-a] [-n] [KEY]', 'Query Darwin kernel, CPU, memory, and hardware variables.', [
      ['-a', 'List all available sysctl parameters.'],
      ['-n', 'Print values only without key names (ideal for scripts).']
    ], 'sysctl hw.ncpu', 'Try sysctl -n machdep.cpu.brand_string for the CPU model.'],
    ['system_profiler', 'system_profiler [SPHardwareDataType|SPSoftwareDataType|SPMemoryDataType|SPNetworkDataType]', 'Print detailed Mac hardware, macOS software, memory, or network reports.', [
      ['SPHardwareDataType', 'Model, Apple Silicon chip, cores, and RAM.'],
      ['SPSoftwareDataType', 'macOS version, kernel, host, and user.'],
      ['SPMemoryDataType', 'Memory capacity and type.'],
      ['SPNetworkDataType', 'Interfaces and IP configuration.']
    ], 'system_profiler SPHardwareDataType', 'macOS’s complete system inventory CLI.'],
    ['scutil', 'scutil [--get ComputerName|LocalHostName|HostName | --dns | --nwi]', 'Inspect macOS system names, DNS resolver configuration, and network state.', [
      ['--get KEY', 'Read ComputerName, LocalHostName, or HostName.'],
      ['--dns', 'Display active DNS resolvers and search domains.'],
      ['--nwi', 'Display network interface reachability summary.']
    ], 'scutil --get ComputerName', 'scutil --dns shows the real resolver order macOS uses.'],
    ['networksetup', 'networksetup <-listallhardwareports|-listallnetworkservices|-getinfo SVC|-getdnsservers SVC>', 'Inspect macOS network hardware ports, Wi-Fi IP settings, and DNS servers.', [
      ['-listallhardwareports', 'List hardware ports, device names (en0), and MAC addresses.'],
      ['-listallnetworkservices', 'List enabled/disabled network services.'],
      ['-getinfo Wi-Fi', 'Show DHCP IP address, mask, and router.'],
      ['-getdnsservers Wi-Fi', 'Show configured DNS servers.']
    ], 'networksetup -listallhardwareports', 'Handy for scripting Wi-Fi and DNS inspection on macOS.'],
    ['pmset', 'pmset [-g [batt|therm|assertions]]', 'Check macOS battery charge, power source, sleep timers, and thermal state.', [
      ['-g batt', 'Battery percentage, charging state, and remaining time.'],
      ['-g therm', 'Thermal throttling status.'],
      ['-g assertions', 'Active processes preventing sleep.']
    ], 'pmset -g batt', 'Pair with caffeinate to keep a Mac awake during long jobs.'],
    ['shasum', 'shasum [-a 1|256|512] [FILE]', 'Compute SHA-1, SHA-256, or SHA-512 checksums on macOS (files or piped stdin).', [
      ['-a 256', 'Use SHA-256 (recommended).'],
      ['-a 512', 'Use SHA-512.'],
      ['-a 1', 'Use SHA-1 (default if -a omitted).']
    ], 'shasum -a 256 notes.txt', 'macOS ships shasum by default instead of GNU sha256sum.'],
    ['md5', 'md5 [-q] [-s STRING] [FILE]', 'Compute BSD/macOS MD5 digests of files, literal strings (-s), or stdin.', [
      ['-q', 'Quiet mode: print only the hex digest without the filename label.'],
      ['-s STRING', 'Hash a literal string directly from the command line.']
    ], 'md5 -q -s abc', 'Notice macOS uses `md5 -s "text"` whereas Linux uses `md5sum`.'],
    ['vm_stat', 'vm_stat', 'Display Mach virtual memory page counters (free, active, inactive, wired, compressed).', [], 'vm_stat', 'macOS’s native memory breakdown (multiply pages by page size).'],
    ['say', 'say [-v VOICE] TEXT', 'Speak text aloud using macOS speech synthesis (or Windows SAPI in Whole-PC mode).', [
      ['-v VOICE', 'Choose voice (e.g. Samantha, Alex, Daniel; -v ? lists voices).']
    ], 'say "Build finished"', 'Great at the end of a long command: make && say "Done".'],
    ['ditto', 'ditto SRC DST', 'Copy files and folder trees preserving macOS attributes and permissions.', [], 'ditto notes.txt /tmp/notes-copy.txt', 'Popular macOS alternative to cp -r.'],
    ['xattr', 'xattr [-l] [-w ATTR VAL] [-d ATTR] [-c] FILE', 'View, write, delete, or clear macOS extended file attributes (such as com.apple.quarantine).', [
      ['-l', 'List both attribute names and values.'],
      ['-w ATTR VAL', 'Write an extended attribute.'],
      ['-d ATTR', 'Delete one named attribute.'],
      ['-c', 'Clear all extended attributes from FILE.']
    ], 'xattr -l notes.txt', 'Use xattr -d com.apple.quarantine app to inspect/clear download quarantine flags.'],
    ['chflags', 'chflags <hidden|nohidden|uchg|nouchg> FILE', 'Set or clear BSD/macOS filesystem flags such as hidden or immutable (uchg).', [
      ['hidden / nohidden', 'Hide or unhide a file/folder in Finder.'],
      ['uchg / nouchg', 'Lock or unlock a file against modification.']
    ], 'chflags hidden notes.txt', 'macOS counterpart to Windows attrib +h / -h.'],
    ['plutil', 'plutil [-lint | -p | -convert json|xml1] FILE', 'Validate syntax or inspect macOS .plist property list files.', [
      ['-lint', 'Verify plist syntax (prints OK or error).'],
      ['-p', 'Pretty-print the property list.']
    ], 'plutil -lint /System/Library/CoreServices/SystemVersion.plist', 'Run plutil -lint after editing any launchd or preference plist.'],
    ['codesign', 'codesign [-dv | -v | --verify] TARGET', 'Inspect or verify macOS app bundle and binary code signatures.', [
      ['-dv', 'Display signing identifier, format, and certificate authority.'],
      ['-v, --verify', 'Verify that the signature and sealed resources are valid.']
    ], 'codesign -dv /Applications/Moundshroud.app', 'Pair with spctl --status and csrutil status for macOS security checks.'],
    ['setopt', 'setopt [OPTION ...]', 'List currently enabled Zsh shell options, or turn on Zsh options (case/underscore-insensitive).', [
      ['autocd', 'Type a folder name alone to cd into it.'],
      ['extendedglob', 'Enable advanced Zsh globbing operators (#, ~, ^).'],
      ['sharehistory', 'Share command history live across Zsh tabs.'],
      ['histignoredups', 'Skip consecutive duplicate commands in history.'],
      ['nomatch', 'Report an error if a glob matches no files.']
    ], 'setopt', 'Use unsetopt OPTION (or setopt NO_OPTION) to turn an option off.'],
    ['unsetopt', 'unsetopt OPTION ...', 'Turn off one or more Zsh shell options for the current session.', [], 'unsetopt nomatch', 'Disabling nomatch stops Zsh from complaining about unquoted URLs with ? or *.'],
    ['print', 'print [-r] [-n] [-l] [-P] [ARGS ...]', 'Zsh’s native output builtin — cleaner and more predictable than echo.', [
      ['-l', 'Print each argument on its own line.'],
      ['-n', 'Omit the trailing newline.'],
      ['-r', 'Raw mode: do not interpret backslash escapes.'],
      ['-P', 'Expand Zsh prompt sequences (%n user, %m host, %~ cwd).']
    ], 'print -l one two three', 'Preferred over echo inside Zsh scripts and functions.'],
    ['whence', 'whence [-v | -a | -w | -p] NAME ...', 'Show how Zsh resolves a command name: alias, shell builtin, function, or filesystem binary.', [
      ['-v', 'Verbose sentence describing what NAME resolves to.'],
      ['-w', 'Print the category (alias, builtin, function, command).'],
      ['-a', 'Show every matching definition, not just the first.'],
      ['-p', 'Force a PATH search, ignoring aliases and builtins.']
    ], 'whence -v ls', 'Zsh’s built-in upgrade over both type and which.'],
    ['autoload', 'autoload [-U] [-z] [FUNC ...]', 'Mark Zsh functions (such as compinit, colors, vcs_info) for lazy loading on first call.', [
      ['-U', 'Do not expand aliases when loading the function.'],
      ['-z', 'Load using Zsh-style autoloading.']
    ], 'autoload -Uz compinit', 'Standard line in ~/.zshrc right before compinit.'],
    ['zstyle', 'zstyle [PATTERN STYLE VALUES ...]', 'View or set Zsh completion and module style rules.', [], 'zstyle', 'Controls completion menu behavior, case-insensitive matching, and vcs_info.'],
    ['zmodload', 'zmodload [MODULE ...]', 'List currently loaded Zsh binary modules or load a new module.', [], 'zmodload', 'Modules like zsh/zle and zsh/complete power Zsh’s interactive features.'],
    ['dirs', 'dirs [-v | -p]', 'Print the Zsh directory stack populated by pushd.', [
      ['-v', 'Numbered vertical stack list.'],
      ['-p', 'One directory per line.']
    ], 'dirs -v', 'Pair with pushd and popd to bounce between folders effortlessly.'],
    ['pushd', 'pushd [DIR]', 'Push the current directory onto the Zsh directory stack and move into DIR.', [], 'pushd projects', 'Run popd to return immediately.'],
    ['popd', 'popd', 'Pop the top directory off the Zsh directory stack and jump back to it.', [], 'popd', 'Works together with pushd and dirs -v.'],
    ['bindkey', 'bindkey [-l | -e | -v]', 'Inspect Zsh Line Editor (ZLE) keymaps or switch between Emacs (-e) and Vi (-v) editing modes.', [
      ['-l', 'List available ZLE keymaps.'],
      ['-e', 'Select Emacs-style keybindings (Ctrl+A, Ctrl+E, Ctrl+R).'],
      ['-v', 'Select Vi-style keybindings.']
    ], 'bindkey -l', 'Ctrl+R searches history interactively in both Bash and Zsh.'],
    ['zsh', 'zsh [--version | -c COMMAND]', 'Check the Zsh version or run a one-liner in a subshell.', [
      ['--version', 'Print Zsh version and target architecture.'],
      ['-c COMMAND', 'Run COMMAND string and exit.']
    ], 'zsh --version', 'macOS ships Zsh as the default login shell since macOS Catalina.']
  ]) add('zsh', name, syntax, description, labels, [example(sample, 'Try this Zsh / macOS command.')], note, zshDoc);

  TP.manualContent = { pages, references: { bash, zsh: zshDoc, powershell: ps, cmd: ms + 'windows-commands', python: py, node, sql, git: git + 'git', docker, crypto: core } };
})();
