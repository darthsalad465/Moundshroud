// Linked C, C++, Rust, and Go examples for the unit walkthroughs.
const CodeSystemsUnitPaths = {
  c: [
    ['Print the number of items in a kit', '#include <stdio.h>\n\nint main(void) {\n    int parts = 3;\n    printf("Parts: %d\\n", parts);\n    return 0;\n}', 'Parts: 3', [
      'main is where this program starts. Read the lines inside its braces from top to bottom.',
      'int says that parts holds a whole number. Its starting value is 3.',
      'printf fills the %d slot with parts. The backslash and n start a new output line.'
    ], 'Which piece prints the value of parts?', ['%d', 'return 0'], '%d is a slot for an int. return 0 reports successful completion.'],
    ['Choose a message when the kit is empty', 'int parts = 0;\nif (parts > 0) {\n    printf("Ready\\n");\n} else {\n    printf("Restock\\n");\n}', 'Restock', [
      'Put this in main with the same stdio.h include from Unit 1. Reuse the kit count.',
      'if asks whether parts is greater than zero. If so, it runs the first block.',
      'The count here is zero, so the else block prints the restock message.'
    ], 'What changes if parts starts at 3?', ['The program prints Ready.', 'It prints both messages.'], 'The condition is true, so only the first block runs.'],
    ['Calculate the total in a function', 'int total_parts(int kits, int per_kit) {\n    return kits * per_kit;\n}\n\n/* Inside main: */\nprintf("%d\\n", total_parts(2, 3));', '6', [
      'The earlier units put each action directly inside main. Put the total_parts definition above main so you can call it from there.',
      'The function receives copies of two numbers. The names kits and per_kit stand for those values during the call.',
      'return hands the multiplication result back. printf prints the returned value.'
    ], 'What does total_parts(4, 3) return?', ['12', '7'], 'The function multiplies the number of kits by the number of parts in one kit.'],
    ['Store counts for multiple kits', 'int counts[] = {3, 5, 2};\nint total = 0;\nfor (int i = 0; i < 3; i++) {\n    total += counts[i];\n}\nprintf("%d\\n", total);', '10', [
      'A single int held one kit count. An array puts multiple ints in order.',
      'The positions are 0, 1 and 2. The loop visits those positions and stops before 3.',
      'Each pass adds one count. Starting at zero, the total becomes 3, then 8, then 10.'
    ], 'Which position holds the value 5?', ['1', '2'], 'The first item is at position 0, so the second is at position 1.'],
    ['Let a function update the original count', 'void add_part(int *count) {\n    *count += 1;\n}\n\n/* Inside main: */\nint parts = 3;\nadd_part(&parts);\nprintf("%d\\n", parts);', '4', [
      'Unit 3 passed copies of values. To change the original count, pass its address using &parts.',
      'A pointer holds an address. int *count says the address points to an int.',
      'Inside the function, *count means the value at that address, so the addition updates parts.'
    ], 'Does add_part(&parts) update the parts variable in main?', ['Yes', 'No'], 'The function gets the address of the original variable and changes the value there.'],
    ['Give each kit a label and a count', 'struct Kit { const char *label; int parts; };\nstruct Kit kit = {"Spare", 3};\nprintf("%s has %d parts\\n", kit.label, kit.parts);', 'Spare has 3 parts', [
      'The array in Unit 4 held several numbers. A struct groups named fields that can have different types.',
      'This kit needs both a text label and a number. The starting values appear in field order.',
      'Use a dot to read a field. %s prints the text label and %d prints the count.'
    ], 'Which expression gives you the number 3?', ['kit.parts', 'kit.label'], 'The parts field holds the count. The label field holds the text.'],
    ['Keep enough room for a kit label', 'char label[8];\nint needed = snprintf(label, sizeof label, "%s", "Tool kit");\nif (needed >= 0 && (size_t)needed >= sizeof label) {\n    puts("Label did not fit");\n}', 'Label did not fit', [
      'Unit 6 stored a label alongside a count. Here you are copying a label into a fixed-size array.',
      'A C string needs one extra byte for its end marker. Tool kit uses eight characters, so it needs nine bytes in all.',
      'snprintf receives the array size and limits what it writes. It returns how many characters the complete text would need, without counting the end marker.'
    ], 'How many bytes would fit this complete label?', ['9', '8'], 'Allow eight bytes for the characters and one for the end marker.']
  ],
  cpp: [
    ['Display a kit label and count', '#include <iostream>\n#include <string>\n\nint main() {\n    std::string label = "Spare";\n    int count = 3;\n    std::cout << label << ": " << count << "\\n";\n}', 'Spare: 3', [
      'The kit has a text label and a whole-number count. std::string and int describe those two kinds of values.',
      'std::cout is the output stream. Read << as sending the next piece to that stream.',
      'The pieces appear in order, followed by a new line.'
    ], 'What would the line show if count were 5?', ['Spare: 5', 'count: 5'], 'The stream combines the value of label, the punctuation, and the value of count.'],
    ['Read a label without copying it', 'void show_label(const std::string& label) {\n    std::cout << label << "\\n";\n}\n\n// Inside main:\nstd::string kit = "Spare";\nshow_label(kit);', 'Spare', [
      'Place this function above main and keep the headers from Unit 1. It reuses the output pattern for any kit label.',
      'The & in the parameter makes label a reference to the caller’s string.',
      'const makes that reference read-only. The function can see the original label without changing or copying it.'
    ], 'Could show_label assign a different value to label?', ['No', 'Yes'], 'The const reference allows reading the string, but it does not allow changing it.'],
    ['Store several labels in a vector', 'std::vector<std::string> labels{"Spare", "Starter"};\nlabels.push_back("Workshop");\nfor (const auto& label : labels) {\n    show_label(label);\n}', 'Spare\nStarter\nWorkshop', [
      'Add the vector header and reuse show_label from Unit 2. A vector holds a list that can grow.',
      'push_back adds Workshop at the end of the list.',
      'The range-based loop reads each label in order. const auto& lets it read the current string without copying it.'
    ], 'Where does push_back place Workshop?', ['At the end', 'At the beginning'], 'push_back appends a new item after the existing items.'],
    ['Keep a kit’s data and its behavior together', 'class Kit {\n    std::string label;\npublic:\n    Kit(const std::string& text) : label(text) {}\n    void display() const { std::cout << label << "\\n"; }\n};\n\n// Inside main:\nKit spare("Spare");\nspare.display();', 'Spare', [
      'Before, a separate function received the label. A class can keep the label and the display operation together.',
      'The constructor sets label when you create a kit. The member before public is private.',
      'display reads the kit’s own label. The const after the parentheses says the method does not change the kit.'
    ], 'What sets the label when spare is created?', ['The constructor', 'The display method'], 'The constructor runs during creation. display reads the label afterward.'],
    ['Let a kit clean itself up automatically', 'auto kit = std::make_unique<Kit>("Workshop");\nkit->display();', 'Workshop', [
      'Reuse Kit from Unit 4 and add the memory header. make_unique creates a kit and gives it one owner.',
      'The arrow calls a method on the object the smart pointer owns.',
      'When that owner goes out of scope, it destroys the kit automatically. This ties cleanup to the owner’s lifetime.'
    ], 'Do you need to write delete for this kit?', ['No', 'Yes'], 'The unique pointer handles cleanup when its lifetime ends.'],
    ['Ask a vector to check an index', 'std::vector<std::string> labels{"Spare"};\ntry {\n    std::cout << labels.at(1) << "\\n";\n} catch (const std::out_of_range&) {\n    std::cout << "No label at that position\\n";\n}', 'No label at that position', [
      'Return to the label vector from Unit 3. With one item, position 0 is valid but position 1 is not.',
      'at checks the position and signals an out_of_range error if it cannot find the item.',
      'catch handles that particular error. Include stdexcept for the exception type.'
    ], 'Which position would print Spare?', ['0', '1'], 'Vector positions start at zero.']
  ],
  rust: [
    ['Name and update a kit count', 'fn main() {\n    let mut parts = 3;\n    parts += 1;\n    println!("{}", parts);\n}', '4', [
      'let gives the number a name. mut says you plan to change the value later.',
      'The second line adds one to the current count.',
      'println! fills the braces in its display pattern with the final value.'
    ], 'What would happen if you removed mut?', ['Rust would report an error at the update.', 'The update would work unchanged.'], 'Names introduced with let are immutable unless you add mut.'],
    ['Use a condition to produce a status', 'fn status(parts: u32) -> &\'static str {\n    if parts > 0 { "Ready" } else { "Restock" }\n}\n\nfn main() {\n    println!("{}", status(0));\n}', 'Restock', [
      'Give the kit count to a function this time. u32 is a whole number type with no negative values.',
      'The if expression produces one of two fixed pieces of text. Both come from string literals that are available for the program’s lifetime.',
      'The final expression has no semicolon. Its value is returned by the function.'
    ], 'Which result would status(3) give?', ['Ready', 'Restock'], 'Three passes the condition, so the first branch supplies the return value.'],
    ['Lend a label to a function', 'fn describe(label: &str) {\n    println!("{}", label);\n}\n\nfn main() {\n    let label = String::from("Spare");\n    describe(&label);\n    println!("{}", label);\n}', 'Spare\nSpare', [
      'The earlier status function worked with fixed text. Now main owns a String made at runtime.',
      '&label lets describe borrow the text to read it. The function accepts a view of the string as &str.',
      'main still owns the string after the call, so it can print the label again.'
    ], 'Who owns the String after describe returns?', ['main still owns it.', 'describe owns it.'], 'A shared borrow gives temporary access without transferring ownership.'],
    ['Handle two kinds of catalog item', 'enum Item {\n    Kit(u32),\n    EmptyShelf,\n}\n\nfn main() {\n    let item = Item::Kit(3);\n    let _empty = Item::EmptyShelf;\n    match item {\n        Item::Kit(parts) => println!("{} parts", parts),\n        Item::EmptyShelf => println!("Empty"),\n    }\n}', '3 parts', [
      'Unit 2 chose between two messages. An enum gives those alternatives names and can attach data to one of them.',
      'Kit carries a count. EmptyShelf has no count at all.',
      'match checks which form you have. In the Kit branch, parts is the count it carried.'
    ], 'Which branch would Item::EmptyShelf use?', ['The branch that prints Empty', 'The branch that prints a count'], 'The match follows the item’s exact variant.'],
    ['Keep the counts that have stock', 'fn main() {\n    let counts = vec![3_u32, 0, 2];\n    let stocked: Vec<_> = counts.into_iter().filter(|&n| n > 0).collect();\n    println!("{:?}", stocked);\n}', '[3, 2]', [
      'One kit had one count. A vector can hold several counts in order.',
      'filter keeps a count only when the small test says it is positive.',
      'collect makes a new vector of those results. into_iter consumes the original vector here.'
    ], 'How many entries are in stocked?', ['2', '3'], 'The zero failed the test, leaving the other two entries.'],
    ['Represent a missing count explicitly', 'fn main() {\n    let counts = vec![3_u32, 2];\n    match counts.get(2) {\n        Some(count) => println!("{}", count),\n        None => println!("No kit here"),\n    }\n}', 'No kit here', [
      'Unit 5 stored the counts in a vector. Check a position without assuming it exists.',
      'get returns an Option. Some contains a value, and None represents no value.',
      'There is no position 2 in this two-item vector. The match shows a message for None.'
    ], 'What would counts.get(0) contain?', ['Some with a reference to 3', 'None'], 'Position 0 is the first slot. get returns a reference to its value inside Some.'],
    ['Send one count from a worker to the main program', 'use std::{sync::mpsc, thread};\n\nfn main() {\n    let (send, receive) = mpsc::channel();\n    let worker = thread::spawn(move || send.send(3_u32).unwrap());\n    println!("{}", receive.recv().unwrap());\n    worker.join().unwrap();\n}', '3', [
      'Unit 6 handled missing data with a type. This example passes an available count between two pieces of running code.',
      'A channel gives you a sending end and a receiving end. move takes the sending end into the worker.',
      'recv waits for the message. join waits for the worker to finish. This small example uses unwrap because both ends are set up together.'
    ], 'Which end does the worker own?', ['The sending end', 'The receiving end'], 'The worker sends the count. main keeps the receiving end.']
  ],
  go: [
    ['Display the count from a Go program', 'package main\n\nimport "fmt"\n\nfunc main() {\n    parts := 3\n    fmt.Println(parts)\n}', '3', [
      'main is the entry point. import makes the fmt formatting package available.',
      ':= gives a new name its starting value. Go works out the type from the value you assign.',
      'Println shows the count and adds a new line.'
    ], 'Which name holds the value 3?', ['parts', 'fmt'], 'parts is the variable declared inside main.'],
    ['Give the ready-or-restock rule a name', 'func status(parts int) string {\n    if parts > 0 {\n        return "Ready"\n    }\n    return "Restock"\n}\n\n// Inside main:\nfmt.Println(status(0))', 'Restock', [
      'The count in Unit 1 went straight to the screen. Put the decision about that count in a function alongside main.',
      'parts int declares the input. string after the parentheses declares the result type.',
      'A positive count returns early. Otherwise the last return supplies Restock.'
    ], 'What is the result type of status?', ['string', 'int'], 'The input is an int, but the function returns words.'],
    ['Grow the list of kits', 'counts := []int{3, 2}\ncounts = append(counts, 5)\nfmt.Println(len(counts))', '3', [
      'One count served one kit. A slice keeps values in order and can grow.',
      'append adds 5 at the end and returns the resulting slice. Save that returned slice.',
      'len counts the entries, so the result is 3.'
    ], 'What is the last value in counts?', ['5', '2'], 'append adds the new item after the existing two.'],
    ['Connect a name and count in a struct', 'type Kit struct {\n    Label string\n    Parts int\n}\n\n// Inside main:\nspare := Kit{Label: "Spare", Parts: 3}\nfmt.Println(spare.Label, status(spare.Parts))', 'Spare Ready', [
      'Unit 3 had separate counts. A struct gathers named fields for one kit.',
      'Use the field names when you build spare, then use dots to read those fields.',
      'The field Parts goes to the status function from Unit 2.'
    ], 'Which expression supplies the count?', ['spare.Parts', 'spare.Label'], 'The Parts field is the whole-number count.'],
    ['Report an invalid count clearly', 'func checkCount(parts int) error {\n    if parts < 0 {\n        return fmt.Errorf("parts cannot be negative")\n    }\n    return nil\n}\n\n// Inside main:\nif err := checkCount(-1); err != nil {\n    fmt.Println(err)\n}', 'parts cannot be negative', [
      'Before using a count to make a kit, check whether it could represent real stock.',
      'Go functions often return an error value to explain a failure. nil means no error.',
      'The if saves the error as err, then prints it only if there is a failure.'
    ], 'What would checkCount(3) return?', ['nil', 'The same error'], 'A count of 3 passes the rule and returns no error.'],
    ['Receive the count from another task', 'counts := make(chan int)\ngo func() {\n    counts <- 3\n}()\nfmt.Println(<-counts)', '3', [
      'Now let another task supply the count. A goroutine is a function running concurrently with your current code.',
      'The channel carries ints. The worker sends 3 with an arrow pointing toward counts.',
      'The arrow before counts receives the value and waits if the send has not happened yet.'
    ], 'Which expression receives the value?', ['<-counts', 'counts <- 3'], 'The arrow before the channel takes a value out. The arrow after it sends a value in.'],
    ['Write down what a correct result looks like', 'func TestStatus(t *testing.T) {\n    got := status(0)\n    if got != "Restock" {\n        t.Errorf("status(0) = %q, want Restock", got)\n    }\n}', 'The test passes when Unit 2’s status function returns Restock for zero.', [
      'Place the test in a file ending in _test.go alongside the status function, and import testing.',
      'The test knows the expected result before it calls the function.',
      'If the result changes by mistake, t.Errorf reports what it got and what it expected.'
    ], 'Which input does this test check?', ['A count of zero', 'Every possible count'], 'This is one deliberate case. You can add cases for other counts separately.']
  ]
};

if (typeof module !== 'undefined' && module.exports) module.exports = CodeSystemsUnitPaths;
