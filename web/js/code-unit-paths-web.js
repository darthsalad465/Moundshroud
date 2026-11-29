/* One continuing example per unit. The regular lessons supply additional practice. */
const CodeWebUnitPaths = {
  html: [
    ['Give a library page its first heading',
      '<h1>Library</h1>\n<p>Find a book to read.</p>',
      'A Library heading above the words Find a book to read.', [
        'HTML describes the parts of a web page. This page begins with a heading and a paragraph.',
        '<h1> starts the main heading. The slash in </h1> marks where it ends.',
        'The p tags wrap a paragraph. The browser shows the text between each pair of tags.'
      ], 'Where would you change the heading to School Library?', ['Between <h1> and </h1>', 'Between <p> and </p>'], 'The h1 tags surround the heading. The p tags surround the paragraph.'],
    ['Give the library page a main section',
      '<header><h1>Library</h1></header>\n<main><h2>Available books</h2><p>Find a book to read.</p></main>',
      'A page heading and a clearly marked main section for the book list.', [
        'Keep the heading and paragraph from Unit 1. Now group related pieces inside larger tags.',
        'header marks introductory material. main marks the primary content of the page.',
        'These tags describe what a section means. A screen reader can help a reader jump directly to main.'
      ], 'Where should the list of available books go?', ['Inside main', 'Inside the page header'], 'The book list is what a visitor came to use. It belongs in the main content.'],
    ['Let a reader enter a search term',
      '<main>\n  <form action="/search">\n    <label for="book">Book title</label>\n    <input id="book" name="title" required>\n    <button type="submit">Search</button>\n  </form>\n</main>',
      'A labeled search field and a button. The browser asks for a value before submitting an empty field.', [
        'Put a form inside the main section from Unit 2. Think of a form as a group of fields the user can submit.',
        'The label points to the field because its for value matches the field’s id.',
        'The field’s name identifies its value in the submission. The form’s action is the address that receives it.'
      ], 'What must the label’s for value match?', ['The field’s id', 'The text on the Search button'], 'Matching for with id connects the label and the field for the user and assistive technology.'],
    ['Style the book list with a class',
      '<style>\n  .book { color: navy; }\n</style>\n<p class="book">The Secret Garden</p>',
      'The book title appears in navy.', [
        'HTML already marks the book title as a paragraph. CSS describes how that paragraph looks.',
        'The dot in .book tells CSS to select elements whose class contains book.',
        'Inside the braces, color is the property to change and navy is the value to use.'
      ], 'What would a second paragraph with class="book" look like?', ['It would also be navy.', 'The rule applies only to the first paragraph.'], 'A class can be reused. This rule applies to every element with the book class.'],
    ['Give a book card room to breathe',
      '<style>\n  .book { padding: 12px; border: 1px solid navy; margin: 8px; }\n</style>\n<p class="book">The Secret Garden</p>',
      'The title has space inside the border and some space outside it.', [
        'Reuse the class from Unit 4. Think of the border as the edge of a box around the title.',
        'Padding adds space between the text and that edge.',
        'Margin adds space outside the box. It helps separate the card from its neighbors.'
      ], 'Which property gives the text more room inside the border?', ['padding', 'margin'], 'Padding sits inside the border. Margin sits outside.'],
    ['Arrange the cards side by side',
      '<style>\n  .shelf { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }\n</style>\n<div class="shelf">\n  <p class="book">The Secret Garden</p>\n  <p class="book">Treasure Island</p>\n</div>',
      'Two equal-width columns with a gap between them.', [
        'The book cards from Unit 5 are the children of a shelf container.',
        'Put display: grid on the container. It is the container that arranges the cards.',
        'Each 1fr gets one share of the available space. The two shares here are equal.'
      ], 'Which element gets display: grid?', ['The shelf containing the cards', 'Each book title separately'], 'The shelf decides how to place its direct children.'],
    ['Fit a shelf onto a narrow screen',
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n<style>\n  .shelf { display: grid; grid-template-columns: 1fr; }\n  @media (min-width: 40rem) {\n    .shelf { grid-template-columns: 1fr 1fr; }\n  }\n</style>',
      'One column on a narrow screen and two when the screen is wide enough.', [
        'Keep the grid from Unit 6 and begin with one column, which fits a small screen.',
        'The viewport setting helps a mobile browser use the device width as the layout width.',
        'The media query adds a second column only when the width meets its condition.'
      ], 'How many columns appear below 40rem?', ['One', 'Two'], 'The two-column rule applies only when the media query matches.'],
    ['Make keyboard focus visible',
      '<style>\n  a:focus-visible { outline: 3px solid navy; outline-offset: 3px; }\n</style>\n<a href="/books">Browse books</a>',
      'When the link receives keyboard focus, a visible outline identifies it.', [
        'The shelf now fits different screens. Make it easy to navigate with the keyboard as well.',
        'Focus tells you which link or control receives a key press. Tab moves focus through the page.',
        ':focus-visible lets the browser show a focus style when a clear indicator is needed.'
      ], 'What should you look for when tabbing to Browse books?', ['An outline around the link', 'A change to the grid’s number of columns'], 'The outline marks the currently focused link so a keyboard user can see where they are.']
  ],
  javascript: [
    ['Keep and display a book count', 'const available = 2;\nconsole.log(`Available: ${available}`);', 'Available: 2', [
      'The library uses the name available to hold a count. const creates a name you cannot reassign.',
      'The backticks wrap a template string. The value inside the dollar sign and braces is inserted into the text.',
      'console.log shows the finished message in the console.'
    ], 'What would the message be if available started at 3?', ['Available: 3', 'Available: available'], 'The template inserts the current value of the name.'],
    ['Clean up a reader’s search text', 'const search = "  Garden ";\nconst clean = search.trim().toLowerCase();\nconsole.log(clean);', 'garden', [
      'Unit 1 used text in a message. Here the reader’s search text comes with spaces and a capital letter.',
      'trim removes spaces from the ends. toLowerCase then makes the letters lowercase.',
      'Each action returns new text. clean holds the result, and search still holds the original text.'
    ], 'Does search still contain the spaces?', ['Yes', 'No'], 'The string methods produce a new value. They do not change the original.'],
    ['Choose a message based on the count', 'const available = 0;\nif (available > 0) {\n  console.log("Available");\n} else {\n  console.log("Join the waitlist");\n}', 'Join the waitlist', [
      'Reuse the count from Unit 1. This time the program needs to decide what to say.',
      'if tests whether the count is greater than zero. The first block runs only if that is true.',
      'Here the count is zero, so the else block runs.'
    ], 'Which message would a count of 2 produce?', ['Available', 'Join the waitlist'], 'Two is greater than zero, so the first block runs.'],
    ['Show a list one title at a time', 'const titles = ["Garden", "Island"];\nfor (const title of titles) {\n  console.log(title);\n}', 'Garden\nIsland', [
      'An array holds values in order. This example stores two titles between square brackets.',
      'A for...of loop takes the next value and gives it the temporary name title.',
      'The block logs each title. It runs twice because the array has two entries.'
    ], 'How many lines would three titles produce?', ['Three', 'One'], 'The loop runs its block once per title.'],
    ['Keep only matching titles', 'const titles = ["Garden", "Island", "City Garden"];\nconst matches = titles.filter(title => title.includes("Garden"));\nconsole.log(matches.join(", "));', 'Garden, City Garden', [
      'Unit 4 read every title in a loop. filter also visits every title, but it keeps only the ones that pass a test.',
      'Read the arrow as “given a title, test whether it contains Garden.” includes answers true or false.',
      'The result is a new array. join turns that array into one line of text.'
    ], 'Would filtering by "Island" keep City Garden?', ['No', 'Yes'], 'City Garden does not contain the text Island.'],
    ['Keep a title and its count together', 'const book = { title: "Garden", available: 2 };\nconst { title, available } = book;\nconsole.log(`${title}: ${available}`);', 'Garden: 2', [
      'The previous array held just titles. An object groups related pieces of information under named properties.',
      'This book has two properties, title and available.',
      'The braces after const pull those properties into names you can use directly. This is called destructuring.'
    ], 'Which property holds the number 2?', ['available', 'title'], 'The property names tell you what each value describes.'],
    ['Put the availability rule in a function', 'function status(book) {\n  return book.available > 0 ? "Available" : "Waitlist";\n}\nconsole.log(status({ title: "Garden", available: 2 }));', 'Available', [
      'Unit 3 made a decision and Unit 6 grouped a book’s information. A function lets us reuse that decision for different books.',
      'book is the input name. The question mark separates the condition from the two possible results.',
      'return gives the result back to whoever called status. The caller decides whether to print it.'
    ], 'What would status return for a book with available set to 0?', ['Waitlist', 'Available'], 'The condition is false, so the value after the colon is returned.'],
    ['Give a book its own method', 'class Book {\n  constructor(title, available) {\n    this.title = title;\n    this.available = available;\n  }\n  status() {\n    return this.available > 0 ? "Available" : "Waitlist";\n  }\n}\nconst garden = new Book("Garden", 2);\nconsole.log(garden.status());', 'Available', [
      'Unit 7 passed a book into a function. A class can put a related function on each book.',
      'new Book calls the constructor. this refers to the particular book being created or used.',
      'status is a method. It reads the count on the book whose status you asked for.'
    ], 'If you create two books, which count does garden.status() use?', ['The count belonging to garden', 'The count from the last book created'], 'this is the object used to make the method call.'],
    ['Wait for a catalog result', 'async function getCount() {\n  return 2;\n}\nasync function showCount() {\n  const count = await getCount();\n  console.log(count);\n}\nshowCount();', '2', [
      'The catalog may eventually read from disk or a server. Practice waiting with a result that is already available.',
      'An async function returns a Promise. A Promise represents a result that will become available.',
      'await inside showCount unwraps that result before the next line prints it.'
    ], 'What does count contain after await finishes?', ['The number 2', 'A Promise object'], 'await gives you the resolved value of the Promise.'],
    ['Put a catalog result on the web page', '<p id="status"></p>\n<script>\n  async function getCount() { return 2; }\n  async function showCount() {\n    const count = await getCount();\n    document.querySelector("#status").textContent = `Available: ${count}`;\n  }\n  showCount();\n</script>', 'The paragraph on the page reads Available: 2.', [
      'Use the same wait from Unit 9. This time the result should appear on the page instead of in the console.',
      'The browser exposes the page through document. querySelector("#status") finds the element with id status.',
      'textContent replaces the element’s visible text. The template string supplies the message from Unit 1.'
    ], 'Which id should the paragraph have for this selector to find it?', ['status', 'count'], 'The # in the selector means to match an element’s id.']
  ],
  typescript: [
    ['Say what kind of value a name can hold', 'const title: string = "Garden";\nconst copies: number = 2;\nconsole.log(title, copies);', 'Garden 2', [
      'This book record begins with JavaScript values. TypeScript lets you describe what kind of value each name can hold.',
      'The colon after a name introduces its type. string means text, and number means a numeric value.',
      'The type information is checked before the code runs. The console still prints ordinary JavaScript values.'
    ], 'Would const copies: number = "two" pass the type check?', ['No', 'Yes'], 'Quotation marks make two a string. copies promises a number.'],
    ['Describe a whole book record', 'interface Book {\n  title: string;\n  copies: number;\n  shelf?: string;\n}\nconst book: Book = { title: "Garden", copies: 2 };', 'The record passes the type check.', [
      'Unit 1 typed the fields separately. An interface names a shape that groups those fields.',
      'title and copies are required. The question mark after shelf means the field is optional.',
      'This record supplies the required fields, so it is valid even though shelf is missing.'
    ], 'Can you leave copies out of a Book?', ['No', 'Yes'], 'Only shelf has the optional marker. copies is required.'],
    ['Check a value before using it', 'function copiesFrom(value: string | number): number {\n  if (typeof value === "number") return value;\n  return Number(value);\n}\nconsole.log(copiesFrom("2"));', '2', [
      'A copy count might arrive as text. The vertical bar says either string or number is accepted.',
      'typeof checks which kind arrived. Within the true branch, TypeScript knows value is a number.',
      'In the remaining branch, convert the text to a number. This example assumes the text is a numeric string.'
    ], 'What happens when the function receives the number 2 already?', ['It returns the value immediately.', 'It first converts the value into text.'], 'The number branch runs and returns before the conversion line.'],
    ['Keep the same type going in and coming out', 'function first<T>(items: T[]): T | undefined {\n  return items[0];\n}\nconst firstTitle = first(["Garden", "Island"]);', 'TypeScript sees firstTitle as string | undefined.', [
      'We could write one function for titles and another for counts. A generic can express both with one rule.',
      'T is a placeholder for the type of the array’s items. TypeScript works it out from the array you supply.',
      'An empty array has no first item, so the function also allows undefined as a result.'
    ], 'What is the result type if the array contains numbers?', ['number | undefined', 'string | undefined'], 'The array’s item type determines T. An empty array still has no first item.'],
    ['Describe a book card using only the fields it needs', 'interface Book { title: string; copies: number; shelf: string }\ntype BookCard = Pick<Book, "title" | "copies">;\nconst card: BookCard = { title: "Garden", copies: 2 };', 'The card passes the type check without a shelf field.', [
      'The Book shape from Unit 2 describes a complete record. A card only needs a title and copy count.',
      'Pick is a helper type. It builds a new shape from the named fields of an existing type.',
      'We selected title and copies. The Book shape itself still includes shelf.'
    ], 'Which type still requires shelf?', ['Book', 'BookCard'], 'Pick creates a narrower type. It does not edit Book.'],
    ['Put an asynchronous boundary around a book lookup', 'interface Book { title: string; copies: number }\nasync function loadBook(): Promise<Book> {\n  return { title: "Garden", copies: 2 };\n}\nasync function showBook() {\n  const book = await loadBook();\n  console.log(book.title);\n}\nshowBook();', 'Garden', [
      'Reuse the book shape. The function now promises to return one later, rather than return it directly.',
      'Promise<Book> says what successful completion will give you. This small example uses a fixed record.',
      'After await, book has the Book shape, so TypeScript knows that it has a title.'
    ], 'What is the type of book after await?', ['Book', 'Promise<Book>'], 'await unwraps the Promise and lets you work with the result.']
  ],
  nodejs: [
    ['Run the book log outside a browser', 'const title = "Garden";\nconsole.log(title);', 'Garden', [
      'Node.js runs JavaScript outside a browser. You can still use variables and console.log.',
      'There is no web page in this example. The message appears in the terminal.',
      'Later units give this program access to files and let it handle requests.'
    ], 'Where does this message appear?', ['In the terminal', 'In a web page paragraph'], 'Node writes console output to the terminal in this example.'],
    ['Find the same catalog path on different computers', 'const path = require("node:path");\nconst bookFile = path.join("library", "books.json");\nconsole.log(bookFile);', 'A path such as library/books.json, with the platform’s separator.', [
      'The Unit 1 program ran without a browser. Now it needs the location of a file.',
      'require loads Node’s path utilities. join puts the folder and file name together.',
      'The separator is chosen for the current system. This code builds a path without opening the file.'
    ], 'Does path.join read the file?', ['No', 'Yes'], 'It only constructs the location. Reading is a separate action.'],
    ['Announce when the catalog has loaded', 'const { EventEmitter } = require("node:events");\nconst catalog = new EventEmitter();\ncatalog.on("ready", count => console.log(count));\ncatalog.emit("ready", 2);', '2', [
      'Once the file is available, another part of the program may need to know about it.',
      'on registers a listener. It says what should happen when the ready event occurs.',
      'emit announces the event and passes along the count. The listener displays it.'
    ], 'Which call announces that the catalog is ready?', ['catalog.emit("ready", 2)', 'catalog.on("ready", ...)'], 'on sets up what to do. emit announces the event.'],
    ['Prepare a response for a catalog request', 'const book = { title: "Garden", copies: 2 };\nconst body = JSON.stringify(book);\nconsole.log(body);', '{"title":"Garden","copies":2}', [
      'An HTTP handler can send catalog information to another program. This example prepares the text of that response locally.',
      'The record is an object while Node works with it.',
      'JSON.stringify turns it into JSON text so the receiver can read the same fields.'
    ], 'Does JSON.stringify return an object or text?', ['Text', 'An object'], 'JSON is a text format for carrying structured values.'],
    ['See which scheduled message runs first', 'console.log("start");\nsetTimeout(() => console.log("catalog refresh"), 0);\nconsole.log("end");', 'start\nend\ncatalog refresh', [
      'A catalog refresh can be scheduled to happen later. It does not need to block the current work.',
      'setTimeout schedules a callback. Even with a delay of zero, the callback waits for the current code to finish.',
      'The end message is part of that current code, so it appears before the refresh.'
    ], 'Which message appears immediately after start?', ['end', 'catalog refresh'], 'The timer callback runs after the current statements complete.'],
    ['Turn a catalog rule into a test', 'const assert = require("node:assert/strict");\nconst available = count => count > 0;\nassert.equal(available(0), false);\nconsole.log("Checked");', 'Checked', [
      'The catalog needs a dependable answer when there are no copies. A test records what answer you expect.',
      'assert.equal compares the actual result with the expected one.',
      'Here the rule correctly returns false, so the program reaches the Checked message.'
    ], 'What if available(0) returned true?', ['The assertion would fail.', 'Checked would still print.'], 'The expected result is false. A different result stops the example at the assertion.']
  ]
};

if (typeof module !== 'undefined' && module.exports) module.exports = CodeWebUnitPaths;
