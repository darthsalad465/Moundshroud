// Linked Java and C# programming examples for the unit walkthroughs.
const CodeApplicationUnitPaths = {
  java: [
    ['Print the first library count', 'class Library {\n    public static void main(String[] args) {\n        int copies = 2;\n        System.out.println(copies);\n    }\n}', '2', [
      'Java begins at the method named main. A method is a named group of instructions inside a class.',
      'int tells Java that copies is a whole number. The equals sign gives it the starting value 2.',
      'System.out.println prints the value. For now, focus on the two lines inside main.'
    ], 'Which line actually shows the count?', ['System.out.println(copies);', 'int copies = 2;'], 'The first line of main stores the value. The next line prints it.'],
    ['Find the first book that has copies', 'String[] titles = {"Garden", "Island"};\nint[] copies = {0, 2};\nfor (int i = 0; i < titles.length; i++) {\n    if (copies[i] > 0) {\n        System.out.println(titles[i]);\n        break;\n    }\n}', 'Island', [
      'Put this in main. Unit 1 used one count. Two arrays let the same position connect a title to its count.',
      'The loop starts at position 0 and tests each count in turn.',
      'Garden’s count is zero. Island has copies, so the program prints its title and stops the loop.'
    ], 'Which title would appear if copies became {1, 2}?', ['Garden', 'Island'], 'The first book would pass the test, and break would stop the loop there.'],
    ['Give a book its own title and count', 'class Book {\n    private final String title;\n    private final int copies;\n\n    Book(String title, int copies) {\n        this.title = title;\n        this.copies = copies;\n    }\n\n    boolean isAvailable() { return copies > 0; }\n}', 'new Book("Garden", 2).isAvailable() is true.', [
      'Unit 2 had to line up two arrays. A Book object keeps the title and count together.',
      'The constructor runs when a new Book is created. this.title is the field on that new object.',
      'Keep the fields private and ask the object whether it is available through a method.'
    ], 'Which method can a caller use to check for copies?', ['isAvailable()', 'Directly reading the private copies field'], 'The method is the way this class exposes that decision.'],
    ['Ask different items the same question', 'interface Borrowable { boolean isAvailable(); }\n\nclass Book implements Borrowable {\n    private final int copies;\n    Book(int copies) { this.copies = copies; }\n    public boolean isAvailable() { return copies > 0; }\n}\n\n// Inside main:\nBorrowable item = new Book(2);\nSystem.out.println(item.isAvailable());', 'true', [
      'Keep the method from Unit 3. An interface promises that a type provides certain methods.',
      'A Book implements Borrowable by supplying its own isAvailable method.',
      'Code that sees the interface can ask the question without knowing how the object answers it.'
    ], 'Could a DVD class also implement Borrowable?', ['Yes, if it provides isAvailable.', 'No, the interface belongs to Book.'], 'Several types can make the same promise by supplying the required method.'],
    ['Grow the catalog without choosing a fixed size', 'java.util.List<String> titles = new java.util.ArrayList<>();\ntitles.add("Garden");\ntitles.add("Island");\nSystem.out.println(titles.size());', '2', [
      'Unit 2 used an array with a fixed size. An ArrayList can grow as you add books.',
      'The angle brackets say what the list holds. This example uses String titles. A List<Book> could hold the objects from Unit 3.',
      'add puts an item at the end. size tells you how many entries are present.'
    ], 'What does size count here?', ['The number of titles in the list', 'The number of letters in the titles'], 'There are two list entries. The lengths of their strings are separate values.'],
    ['Handle a count that is not a number', 'String input = "two";\ntry {\n    int copies = Integer.parseInt(input);\n    System.out.println(copies);\n} catch (NumberFormatException error) {\n    System.out.println("Enter a whole number");\n}', 'Enter a whole number', [
      'The catalog uses an int count. Someone typing it into a form gives you text first.',
      'parseInt tries the conversion. The word two cannot be read as digits.',
      'catch handles the matching exception and displays a useful message.'
    ], 'What would the program print if input were "2"?', ['2', 'Enter a whole number'], 'The conversion would succeed, so the catch block would be skipped.'],
    ['Wait for a catalog check to finish', 'java.util.concurrent.FutureTask<Integer> check =\n    new java.util.concurrent.FutureTask<>(() -> 2);\nThread worker = new Thread(check);\nworker.start();\nSystem.out.println(check.get());', '2', [
      'Move a small count calculation to a worker. The task wraps the work and gives main a way to get its eventual answer.',
      'start begins the worker. get waits for its result if it is still working.',
      'In this small demo, put the snippet inside main and add throws Exception to its declaration. A larger program should handle the failure near the call.'
    ], 'Which call waits for the result?', ['check.get()', 'worker.start()'], 'start schedules the worker to run. get waits for the task’s answer.']
  ],
  csharp: [
    ['Display the count for a reading room', 'string room = "Reading room";\nint seats = 3;\nConsole.WriteLine($"{room}: {seats}");', 'Reading room: 3', [
      'The example uses top-level statements, so start with the first instruction. A string holds the room’s name and an int holds its count.',
      'The dollar sign starts an interpolated string. C# replaces each pair of braces with the value inside.',
      'Console.WriteLine sends the finished message to the console.'
    ], 'What would the line show if seats held 5?', ['Reading room: 5', 'Reading room: seats'], 'The braces fill in the value of seats.'],
    ['Turn a count into a reusable status', 'static string StatusFor(int seats) => seats > 0 ? "Open" : "Full";\n\nConsole.WriteLine(StatusFor(0));', 'Full', [
      'Reuse the count from Unit 1. Give the decision a name so several rooms can use it.',
      'The method accepts one int and returns a string. The arrow introduces the expression it returns.',
      'The question mark separates the condition from the two results. A count of zero chooses the second result.'
    ], 'What would StatusFor(2) return?', ['Open', 'Full'], 'Two is greater than zero, so the first result applies.'],
    ['Store a room name and count together', 'Room reading = new("Reading room", 3);\nConsole.WriteLine(reading.Name);\n\nrecord Room(string Name, int Seats);', 'Reading room', [
      'Unit 1 kept the name and count in separate variables. A record groups both pieces for one room.',
      'Place the record declaration after the top-level statements. It gives each piece a name and a type.',
      'Use a dot to read one property from the room you made.'
    ], 'Which property holds the value 3?', ['Seats', 'Name'], 'Seats is the int property in the record.'],
    ['Show only the rooms with seats', 'Room[] rooms = { new("Reading room", 3), new("Study hall", 0) };\nvar openRooms = rooms.Where(room => room.Seats > 0);\nforeach (var room in openRooms) Console.WriteLine(room.Name);', 'Reading room', [
      'Reuse Room from Unit 3 and import System.Linq if it is not already imported.',
      'Where describes the test a room must pass. Its arrow reads “given a room, check whether it has seats.”',
      'foreach asks for the results and prints each matching name. Study hall is full, so it does not appear.'
    ], 'Does Where update Study hall’s seat count?', ['No', 'Yes'], 'It filters which records are used. It does not change their values.'],
    ['Give a missing room a readable label', 'Room? room = null;\nstring label = room?.Name ?? "Unassigned";\nConsole.WriteLine(label);', 'Unassigned', [
      'A search might not find a matching room. The question mark in Room? says this reference can be missing.',
      'The question mark before the dot reads Name only if the room exists.',
      'The double question mark supplies a fallback if the result is null.'
    ], 'What would the label be for a room named Study hall?', ['Study hall', 'Unassigned'], 'The name is present, so the fallback is not needed.'],
    ['Wait for the count before displaying it', 'static Task<int> CountSeatsAsync() => Task.FromResult(3);\n\nint available = await CountSeatsAsync();\nConsole.WriteLine(available);', '3', [
      'The count may eventually come from a slower source. Start with a task whose answer is already available.',
      'Task<int> represents work that produces a whole number. Task.FromResult gives this example an already completed task.',
      'await gets the answer before the next line. Import System.Threading.Tasks if needed.'
    ], 'After await, what type is available?', ['int', 'Task<int>'], 'await gives the result stored in the task.'],
    ['Supply a seat counter to the report', 'ShowReport(() => 3);\n\nstatic void ShowReport(Func<int> countSeats) {\n    int available = countSeats();\n    Console.WriteLine($"Open seats: {available}");\n}', 'Open seats: 3', [
      'The report only needs a count. Give it a function that can supply one instead of making it figure out how to count seats.',
      'Func<int> means a function with no inputs that returns an int. Here the caller supplies a small function that returns 3.',
      'This separates counting from displaying. A caller can swap in a different counter without changing ShowReport.'
    ], 'How could you try the report with zero seats?', ['Call ShowReport(() => 0).', 'Change the report’s display line.'], 'The count is supplied by the caller. The report can stay the same.']
  ]
};

if (typeof module !== 'undefined' && module.exports) module.exports = CodeApplicationUnitPaths;
