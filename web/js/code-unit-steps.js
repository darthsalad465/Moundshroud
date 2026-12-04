// Selects the worked examples and guided practice for each programming unit.
const CodeUnitSteps = (() => {
  const F = typeof CodeFirstSteps === 'undefined' ? require('./code-first-steps.js') : CodeFirstSteps;
  const e = F.example;
  const paths = {
    ...(typeof CodeWebUnitPaths === 'undefined' ? require('./code-unit-paths-web.js') : CodeWebUnitPaths),
    ...(typeof CodeShellUnitPaths === 'undefined' ? require('./code-unit-paths-shell.js') : CodeShellUnitPaths),
    ...(typeof CodeSystemsUnitPaths === 'undefined' ? require('./code-unit-paths-systems.js') : CodeSystemsUnitPaths),
    ...(typeof CodeApplicationUnitPaths === 'undefined' ? require('./code-unit-paths-apps.js') : CodeApplicationUnitPaths)
  };
  const prepared = {
    'python-u2': [
      e('Find one letter in a word', 'word = "cat"\nprint(word[0])', 'c', [
        'Python calls a piece of text a string. Here the string contains three letters.',
        'An index is a position. Python starts counting at zero, so c is at position 0, a is at position 1 and t is at position 2.',
        'The square brackets tell Python which position to look up.'
      ], 'Which letter would word[1] give you?', ['c', 'a', 't'], 1, 'Position 1 is the second letter because the first position is 0.'),
      e('Take part of a word', 'word = "toast"\nprint(word[1:3])', 'oa', [
        'A slice takes a stretch of text. The colon separates the start from the stopping position.',
        'Start at position 1, where the o is. Take position 2, which is a.',
        'Stop before position 3. The t, o, a, s and t in toast are at positions 0 through 4.'
      ], 'What would word[0:2] show?', ['to', 'toa', 'oa'], 0, 'Take positions 0 and 1. Stop before position 2.')
    ],
    'python-u3': [
      e('Make a decision', 'tickets = 2\nif tickets > 0:\n    print("Come in")\nelse:\n    print("Sold out")', 'Come in', [
        'if asks a question. Here it asks whether the number of tickets is greater than zero.',
        'That is true for 2 tickets, so Python follows the indented line below if. Indented means it starts a little farther from the left.',
        'else provides the other path. Python uses it if the answer is false.'
      ], 'What would it show if tickets were 0?', ['Come in', 'Sold out'], 1, 'Zero is not greater than zero, so Python follows the else path.'),
      e('Check two things at once', 'open_today = True\nhas_ticket = False\nprint(open_today and has_ticket)', 'False', [
        'A yes-or-no value is called a Boolean. In Python it is written True or False.',
        'and says both things have to be true.',
        'The venue is open but the person has no ticket, so the two conditions do not both pass.'
      ], 'What would change if has_ticket were True?', ['The result would be True.', 'The result would stay False.'], 0, 'Both parts would be True, so and would give True.')
    ],
    'python-u4': [
      e('Repeat an instruction', 'for number in range(3):\n    print(number)', '0\n1\n2', [
        'A loop repeats instructions. The line underneath for is the instruction to repeat.',
        'range(3) supplies three numbers, starting at 0 and stopping before 3.',
        'On each repeat, number gets the next value. print shows that value.'
      ], 'Which numbers would range(2) supply?', ['1 and 2', '0 and 1', '0, 1 and 2'], 1, 'range(2) stops before 2. It supplies 0 and 1.'),
      e('Repeat until something changes', 'cups = 2\nwhile cups > 0:\n    print(cups)\n    cups = cups - 1', '2\n1', [
        'while checks its question before every repeat. Here it checks whether there are any cups left.',
        'First it shows 2 and subtracts one. Then it shows 1 and subtracts one again.',
        'After that, cups is 0 and the condition is false, so the loop ends.'
      ], 'Why does the loop stop?', ['print ends the loop.', 'cups eventually reaches 0.'], 1, 'The subtraction changes cups. Once it reaches zero the condition no longer passes.')
    ],
    'python-u5': [
      e('Keep several items in order', 'colors = ["red", "blue"]\ncolors.append("green")\nprint(colors[0])', 'red', [
        'A list keeps several items in order. Its items go between square brackets and are separated by commas.',
        'append adds one item at the end. The list is now red, blue, green.',
        'The first item is still at position 0.'
      ], 'What would colors[2] show?', ['red', 'blue', 'green'], 2, 'Position 2 is the third spot, where append placed green.'),
      e('Give each part its own name', 'point = (3, 5)\nx, y = point\nprint(y)', '5', [
        'A tuple keeps values in order. Here it holds the two numbers for a point.',
        'Unpacking assigns the first part to x and the second part to y.',
        'print(y) shows the value in the second part.'
      ], 'What is the value of x?', ['3', '5'], 0, 'x is the first name on the left, so it receives the first part.')
    ],
    'python-u6': [
      e('Look up a value by name', 'prices = {"tea": 2, "cake": 4}\nprint(prices["tea"])', '2', [
        'A dictionary pairs a key with a value. A key is like a label you can use to find something.',
        'The colon pairs tea with 2 and cake with 4.',
        'The brackets ask for the value that belongs to the key tea.'
      ], 'Which key would you use to look up 4?', ['tea', 'cake'], 1, 'cake is paired with 4 in this dictionary.'),
      e('Keep just one copy of each item', 'names = {"Milo", "Pip", "Milo"}\nprint(len(names))', '2', [
        'A set keeps distinct items. Adding the same item again leaves just one copy.',
        'Milo appears twice in the code but counts once in the set.',
        'len tells you how many items are in the resulting set.'
      ], 'How many items would a set with Pip repeated three times hold?', ['1', '3'], 0, 'A set holds one copy of Pip, regardless of how often you added it.')
    ],
    'python-u7': [
      e('Name a small job', 'def double(number):\n    return number * 2\n\nprint(double(3))', '6', [
        'A function is a named group of instructions. def teaches Python a new job called double.',
        'When double(3) is used, the name number takes the value 3 for that call.',
        'return hands the result back to the caller. print then shows that result.'
      ], 'What would double(4) return?', ['4', '6', '8'], 2, 'The function multiplies the value it receives by 2.'),
      e('Choose a value to use if none is provided', 'def greet(name="friend"):\n    return "Hello " + name\n\nprint(greet())', 'Hello friend', [
        'The name inside the parentheses is a place for information passed into the function.',
        'The value after the equals sign is the default. Python uses it when the caller leaves that place empty.',
        'greet() passes no name, so the function puts friend in the message.'
      ], 'What would greet("Ada") return?', ['Hello Ada', 'Hello friend'], 0, 'Ada was provided, so the default is no longer needed.')
    ],
    'python-u8': [
      e('Plan for a mistake', 'try:\n    age = int("cat")\nexcept ValueError:\n    print("Type a number")', 'Type a number', [
        'int tries to turn text into a whole number. Text like "8" can become 8.',
        'The word cat cannot become a number. Python reports this as a ValueError.',
        'except tells Python what to do when that particular error occurs.'
      ], 'Would the message appear if the text were "8"?', ['Yes', 'No'], 1, 'The conversion would work, so Python would skip the except block.'),
      e('Read text from a file', 'with open("note.txt", "r") as note:\n    print(note.read())', 'Hello', [
        'Imagine note.txt already contains the word Hello.',
        'The r tells Python to open it for reading. note is the name used while the file is open.',
        'read gets the text so print can show it. When the indented part ends, with closes the file.'
      ], 'If the file contained Hi instead, what would be shown?', ['note.txt', 'Hi', 'Hello'], 1, 'read returns the text stored inside the file.')
    ],
    'python-u9': [
      e('Make two things from the same pattern', 'class Pet:\n    def __init__(self, name):\n        self.name = name\n\npip = Pet("Pip")\nmilo = Pet("Milo")\nprint(pip.name)', 'Pip', [
        'A class describes a kind of thing. An object is one example of that kind.',
        'Pet("Pip") creates one pet. __init__ gives that new pet the name Pip, stored as self.name.',
        'The dot in pip.name asks for the name belonging to this particular pet.'
      ], 'What would milo.name give you?', ['Pip', 'Milo', 'Pet'], 1, 'Each pet holds its own name. milo was created with the name Milo.'),
      e('Give the object a job it can do', 'class Pet:\n    def speak(self):\n        return "Hi!"\n\npip = Pet()\nprint(pip.speak())', 'Hi!', [
        'A method is a function that belongs to a class. Here speak is a method for a pet.',
        'pip.speak() asks this pet to do that job.',
        'The method returns the words Hi!, and print displays them.'
      ], 'Which line asks the pet to speak?', ['pip = Pet()', 'print(pip.speak())'], 1, 'The parentheses after speak ask the pet to run the method.')
    ],
    'python-u10': [
      e('Build a new list from an old one', 'points = [1, 2, 3]\ndoubled = [p * 2 for p in points]\nprint(doubled)', '[2, 4, 6]', [
        'Read the for part first. It says to take each number in points and call it p for one step.',
        'The part to the left says to multiply each of those numbers by 2.',
        'The square brackets collect all the results into a new list. This short pattern is called a list comprehension.'
      ], 'What would [p + 1 for p in points] make?', ['[1, 2, 3]', '[2, 3, 4]', '[2, 4, 6]'], 1, 'Add one to each original number in order.'),
      e('Check an expectation', 'score = 2 + 3\nassert score == 5\nprint("Checked")', 'Checked', [
        'A test checks whether the program did what you expected.',
        'assert asks Python to stop and report a problem if its condition is false.',
        'Here score equals 5, so the check passes and the final line can run.'
      ], 'What if the condition were score == 6?', ['The check would pass.', 'Python would stop at the check.'], 1, 'The condition would be false, so assert would report a failed check.')
    ],
    'sql-u7': [
      e('Keep the query and the value separate', 'SELECT title FROM books WHERE title = ?;', 'Rows matching the title you supply.', [
        'The catalog used WHERE to find rows in Unit 2. Here the same pattern finds a title provided by the reader.',
        'Give the title to the database driver separately. The driver can then treat it as data while the query continues to mean the same thing.',
        'Different database drivers spell the placeholder differently. This example uses a question mark.'
      ], 'What should the app send separately?', ['The book’s title', 'The SELECT instruction'], 0, 'The book’s title is the value. SELECT belongs in the query template.'),
      e('Give a reading tool only the access it needs', '', 'The report can read the rows it needs.', [
        'Imagine a report whose only job is to show a list of books.',
        'Give its database account permission to read the tables needed for the report.',
        'Keeping permissions small makes it easier to understand what the report can change.'
      ], 'What permission does the report need for this task?', ['Read book records', 'Delete book records'], 0, 'The report only needs to display records, so reading is enough.')
    ],
    'asm-u6': [
      e('Follow one register while reading a program', 'mov eax, 4\nadd eax, 2', 'eax holds 6', [
        'A register is a small place where the processor keeps a number.',
        'mov puts 4 in eax. Write that down before continuing.',
        'add increases the value by 2, so eax ends at 6.'
      ], 'What would eax hold if the second line added 3 instead?', ['4', '6', '7'], 2, 'Begin with 4, then apply the change on the second line.'),
      e('Tell data apart from instructions', '', 'The value 4 is data. The instruction describes an action.', [
        'When looking at code, underline the action and circle the values it works with.',
        'In an instruction that copies 4 into eax, the copying is the action. The number 4 is a value being copied.',
        'Keeping the two separate makes a trace easier to follow.'
      ], 'Which is the value being copied?', ['4', 'The copy action'], 0, 'A number is data. The instruction tells the processor what to do with it.')
    ]
  };

  const omit = new Set(['ps27', 'vbs25', 'jsc27']);
  const guidance = {
    run: 'Read the finished code before you try to write any. Find the line that shows the result, then follow where its value came from.',
    html: 'Read the finished markup as parts of a page. Find what starts each part, what text it contains and how it ends.',
    predict: 'Follow the code from its starting values. When an instruction changes a value, keep the new value in mind for the next line.',
    choice: 'Read the idea below, then use the answer as a check on what the example means.',
    blank: 'Read the whole statement with the missing piece filled in. Look at the words or symbols on either side to see why that piece belongs there.',
    fix: 'Read the repaired line in context. Compare its meaning with what the program is trying to do.'
  };

  function examples(catalog, unit) {
    if (unit.id === 'python-u1') return F.lessons(catalog, 'python');
    if (unit.id === 'sql-u7' || unit.id === 'asm-u6') return prepared[unit.id];
    const candidates = catalog.unitLessons(unit).filter(item => !item.proj && !omit.has(item.id) && Object.hasOwn(guidance, item.ex.k));
    const original = candidates.filter(item => !item.source && !item.worked);
    const available = original.length >= 2 ? original : candidates;
    const pathEntry = Object.hasOwn(paths, unit.lang) ? paths[unit.lang][unit.n - 1] : null;
    let authored = prepared[unit.id] || [];
    if (pathEntry) {
      const [title, code, result, steps, prompt, [correct, other], why] = pathEntry;
      const answer = (unit.n + unit.lang.length) % 2;
      authored = [e(title, code, result, steps, prompt, answer ? [other, correct] : [correct, other], answer, why)];
    }
    const positions = pathEntry ? [Math.floor((available.length - 1) / 2), available.length - 1] :
      authored.length ? [available.length - 1] : [0, Math.floor((available.length - 1) / 2), available.length - 1];
    return authored.concat([...new Set(positions)].filter(i => i >= 0 && available[i]).map(i => {
      const item = available[i];
      return F.fromLesson(item, guidance[item.ex.k]);
    }));
  }

  return { examples, paths };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = CodeUnitSteps;
