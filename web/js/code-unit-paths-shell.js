// Linked Bash, PowerShell, and SQL examples for the unit walkthroughs.
const CodeShellUnitPaths = {
  bash: [
    ['Keep a path containing a space together', 'folder="Reading Room"\nprintf "<%s>\\n" "$folder"', '<Reading Room>', [
      'The reading-room catalog will live in a folder whose name contains a space.',
      'folder names a piece of text. The dollar sign asks Bash to read its value.',
      'The double quotes keep the complete folder name together as one piece. printf uses %s as a place for that piece.'
    ], 'How many folder names does printf receive?', ['One', 'Two'], 'The quotes keep Reading Room together.'],
    ['Pass a list from one command to another', 'printf "%s\\n" Garden Island Garden | sort | uniq', 'Garden\nIsland', [
      'Unit 1 printed a folder name. Now print three book names, one on each line.',
      'The vertical bar is a pipe. It sends the text one command produces into the next command.',
      'sort puts matching names next to each other. uniq combines adjacent copies into one.'
    ], 'Why does sort run before uniq?', ['It puts duplicate lines next to each other.', 'It deletes all duplicate lines itself.'], 'uniq only combines adjacent matching lines. Sorting makes them adjacent.'],
    ['Print a label for every book', 'section="New books"\nfor title in Garden Island; do\n  printf "%s: %s\\n" "$section" "$title"\ndone', 'New books: Garden\nNew books: Island', [
      'Turn Unit 2’s titles into labels. section holds the same words for the whole run.',
      'The for loop gives title the first word, runs the body, then gives it the next word.',
      'Keep the quotes around both names. This is especially important for the section, which contains a space.'
    ], 'Which name changes between the two lines?', ['title', 'section'], 'The loop assigns title once per book. section was assigned before the loop.'],
    ['Give the label maker a reusable name', 'label() {\n  local section=${2:-Books}\n  printf "%s: %s\\n" "$section" "$1"\n}\nlabel "Secret Garden"', 'Books: Secret Garden', [
      'Unit 3 wrote the label rule inside a loop. A function lets you reuse that rule from other places.',
      '$1 is the first value passed to the function. $2 is the second.',
      'The default expression supplies Books when the second value is missing or empty. local keeps section inside the function.'
    ], 'What heading appears if you call label "Secret Garden" "New books"?', ['New books', 'Books'], 'The second value is present, so Bash uses it instead of the default.'],
    ['Write the next label only if preparation worked', 'mkdir -p "./reading-room" && printf "%s\\n" "Catalog folder ready"', 'Catalog folder ready, if the folder is available.', [
      'Before storing the labels from Unit 4, make sure the catalog folder exists.',
      'mkdir -p makes the folder if needed. A command reports success or failure with its exit status.',
      '&& runs the command on its right only when the command on its left succeeds.'
    ], 'Does the message print if mkdir fails?', ['No', 'Yes'], 'The second command is conditional on successful folder preparation.'],
    ['Keep a title as data from input to output', 'title="Secret Garden"\nprintf "%s\\n" "$title"', 'Secret Garden', [
      'The catalog now uses commands, functions and conditions. Keep a clear boundary between the fixed instruction and the book data.',
      'The format string is fixed. The title is a separate quoted value.',
      'Bash uses that value as data for the %s slot, even if a title contains spaces.'
    ], 'Which part should change when a user enters another title?', ['The value of title', 'The shell instruction itself'], 'Keep the instruction fixed. Pass changing text as a separate value.']
  ],
  powershell: [
    ['Find the command that describes a file', 'Get-Command Get-Item | Select-Object -ExpandProperty Name', 'Get-Item', [
      'A PowerShell command often has a Verb-Noun name. Get-Item starts with an action and ends with the thing it works on.',
      'Get-Command asks PowerShell about a command without running that command.',
      'The pipe sends the command information to Select-Object, which displays only its Name.'
    ], 'Which command is being inspected?', ['Get-Item', 'Select-Object'], 'Get-Item is given to Get-Command as the subject of the lookup.'],
    ['Store a book and its count as named values', '$book = @{ Title = "Garden"; Copies = 2 }\n$book.Copies -gt 0', 'True', [
      'Unit 1 looked at the Name property on a command. Now make a collection of your own named values.',
      'A hashtable pairs keys with values. Title and Copies are keys in this one.',
      'Read -gt as “greater than.” The comparison is true because 2 is greater than 0.'
    ], 'What would the comparison return if Copies were 0?', ['False', 'True'], 'Zero is equal to zero. It is not greater than zero.'],
    ['Keep only the books that have copies', '$books = @(\n    [pscustomobject]@{Title="Garden"; Copies=2}\n    [pscustomobject]@{Title="Island"; Copies=0}\n)\n$books | Where-Object { $_.Copies -gt 0 } | Select-Object -ExpandProperty Title', 'Garden', [
      'Turn each record from Unit 2 into an object. The pipeline can pass whole objects with their named properties.',
      'Inside Where-Object, $_ is the current book. The filter checks its Copies property.',
      'Select-Object gets the Title from each book that survives the filter.'
    ], 'Does Where-Object change Island’s copy count?', ['No', 'Yes'], 'Filtering decides which objects continue through the pipe. It does not rewrite their properties.'],
    ['Reuse the availability rule in a function', 'function Get-BookStatus {\n    param([int]$Copies)\n    if ($Copies -gt 0) { "Available" } else { "Waitlist" }\n}\nGet-BookStatus -Copies 0', 'Waitlist', [
      'Move Unit 3’s count comparison into a named command you can reuse.',
      'param declares an input. [int] says this input holds a whole number.',
      'The if block handles a positive count. The else block produces the other message.'
    ], 'What would Get-BookStatus -Copies 3 print?', ['Available', 'Waitlist'], 'Three is greater than zero, so the first block supplies the output.'],
    ['Inspect a catalog file without editing it', 'Get-Item -LiteralPath "./catalog.csv" | Select-Object Name, Length', 'If catalog.csv is in the current folder, PowerShell displays its name and size in bytes.', [
      'Use the Get-Item command from Unit 1 on a catalog file in the current folder.',
      'LiteralPath treats the supplied path as an exact name.',
      'The two selected properties come from the file object. This is the same pipeline pattern used with book objects.'
    ], 'Which property tells you the size of the file?', ['Length', 'Name'], 'The file’s Length measures bytes. Name is the filename.'],
    ['Check whether the catalog file still matches', 'Get-FileHash -LiteralPath "./catalog.csv" -Algorithm SHA256 | Select-Object -ExpandProperty Hash', 'If catalog.csv exists, PowerShell displays its SHA-256 fingerprint.', [
      'Unit 5 checked the file’s name and size. A hash is a fingerprint calculated from its contents.',
      'Get-FileHash calculates the fingerprint without editing the file.',
      'Compare the result with a hash saved when you knew the file was correct. A mismatch tells you to investigate the change.'
    ], 'Can two files of the same size have different hashes?', ['Yes', 'No'], 'Size measures length. The hash is calculated from the bytes themselves.']
  ],
  sql: [
    ['Read two columns from the library catalog', 'SELECT title, copies FROM books;', 'For the example rows, the result contains Garden with 2 copies and Island with 0.', [
      'Picture a table called books. Each row is one book, and each column describes a particular part of it.',
      'SELECT lists the columns you want back. Here they are title and copies.',
      'FROM tells the database which table contains those columns.'
    ], 'Which word would you add after the comma to also see the shelf?', ['shelf', 'WHERE'], 'shelf would be another column in the result.'],
    ['Keep available books in alphabetical order', 'SELECT title FROM books WHERE copies > 0 ORDER BY title;', 'With Garden at 2 copies and Island at 0, the result is Garden.', [
      'Keep the table from Unit 1. This time you only want books that are available.',
      'WHERE checks each row and keeps it only when copies is greater than zero.',
      'ORDER BY sorts the remaining rows by title. It does not decide which rows qualify.'
    ], 'Would a book with zero copies appear?', ['No', 'Yes'], 'The row does not pass the WHERE condition.'],
    ['Add up copies for each shelf', 'SELECT shelf, SUM(copies) AS total\nFROM books\nGROUP BY shelf\nHAVING SUM(copies) > 0;', 'If the Garden shelf has 2 and 1 copies and the Island shelf has 0, the result is Garden with 3.', [
      'Unit 2 filtered individual books. Here, GROUP BY gathers all the books from each shelf.',
      'SUM adds the copies inside each group. AS gives that new value a name in the result.',
      'HAVING checks the total after grouping. It removes shelves whose total is zero.'
    ], 'Which clause checks an already computed group total?', ['HAVING', 'WHERE'], 'HAVING filters groups. WHERE filters the rows that go into those groups.'],
    ['Attach a shelf label to each book', 'SELECT b.title, s.label\nFROM books AS b\nLEFT JOIN shelves AS s ON b.shelf_id = s.id;', 'Every book is listed. A book without a matching shelf has NULL for label.', [
      'The previous unit used shelf information on the book. This version keeps shelf labels in their own table.',
      'ON tells SQL how to match a book with a shelf. b and s are short names for the two tables.',
      'LEFT JOIN keeps every book on the left even when there is no matching shelf on the right.'
    ], 'Does a book with no matching shelf disappear?', ['No', 'Yes'], 'LEFT JOIN preserves the book. Its missing label is shown as NULL.'],
    ['Rank books without collapsing the rows', 'SELECT title, copies,\n       DENSE_RANK() OVER (ORDER BY copies DESC) AS position\nFROM books;', 'With copy counts of 4, 2 and 2, the positions are 1, 2 and 2.', [
      'GROUP BY combined rows into summaries. A window function can calculate across rows and still show each book.',
      'OVER describes which ordering the rank should use. DESC puts the largest copy count first.',
      'DENSE_RANK gives equal counts the same position. Use a final ORDER BY if you also want the displayed rows sorted.'
    ], 'Do two books with the same count share a position?', ['Yes', 'No'], 'DENSE_RANK gives equal values the same rank.'],
    ['Try a catalog correction before keeping it', 'BEGIN;\nUPDATE books SET copies = 3 WHERE id = 12;\nROLLBACK;', 'The test update is undone. Book 12 keeps its earlier count.', [
      'Unit 2 used WHERE to pick rows to read. An UPDATE uses it to limit which rows are changed.',
      'BEGIN starts a transaction, which groups a set of changes.',
      'ROLLBACK cancels the changes in this transaction. In a real update, COMMIT is what keeps them.'
    ], 'Which instruction cancels this change?', ['ROLLBACK', 'BEGIN'], 'BEGIN opens the transaction. ROLLBACK discards its changes.']
  ]
};

if (typeof module !== 'undefined' && module.exports) module.exports = CodeShellUnitPaths;
