
# Connect 4 Opening Book Generator

Click [here](https://Gustavo-Galle-de-Melo.github.io/C4Book/) to use this tool (desktop only).

The objective of this tool is to help [Connect 4](https://en.wikipedia.org/wiki/Connect_Four) players learn to play perfectly as player 1. This was inspired by [2swap's weak Connect 4 solution](https://github.com/2swap/WeakC4), which uses an opening tree where each leaf node uses a Steady State Diagram to encode a winning strategy for player 1. This tool replaces Steady States Diagrams for hand-written comments, this allows the player to use strategies as complex as they want, but at the cost of not being able to automatically verify the correctness of those strategies. This tool also requires the player to build their whole tree by themselves, this increases the flexibility of the weak solution, allowing the player to use their own preferred openings instead of only the smallest ones. These differences prevent us from reaching interesting theoretical results about Connect 4 itself, but they allow the player to solve the game in a more personal way that can end up being more appealing than memorizing a completely different (but more efficient) tree.

What this tool does:
- It lets you create your own Connect 4 weak solution.
- It lets you add notes to any position.
- It keeps track of your study progress towards playing perfectly.
- It helps you identify traps player 2 could use against you by forcing you to explore all possible player 2 moves.
- It recommends the most common positions you have not studied yet.
- It handles mirror positions and transpositions automatically.

What it doesn't do:
- It doesn't verify whether your strategy for leaf nodes actually works.
- It doesn't tell you what moves you should make or what strategies you should use.
- It doesn't help you get better as player 2.

## Navigation

To make a move click on the board, the 1-7 buttons do something else and will be explained later. To undo a move click `Undo` and to return to the initial position click `Restart`. You can mirror the board by clicking on `Mirror`. If the comment box is not selected, these actions can also be done through shortcuts:
- Numbers 1-7: Make the corresponding move
- "U": Undo
- "R": Restart
- "M": Mirror

## Comments

You can write comments for each position by typing in the comment box. The comment is automatically saved to the current position on the board and will be shown to you every time that position is visited.

If a comment is added to an asymmetric position and then later you visit the mirror version of this position, a "🔁" emoji will be shown on the top left corner of the comment box, indicating that the comment describes the mirror version of the position being shown on the board. The `Mirror comment` button moves the comment to the mirrored version of the position, this basically toggles which version of the position shows the "🔁" emoji and is only ever useful if you've made a mistake while writing the comment.

## Progress

In positions where it's player 1's turn to play, you will see buttons numbered from 1 to 7 below the board. These buttons are used to indicate what your preferred move is as player 1 in that position. You can still navigate to any position you like, but it will be assumed that during real games you will always play your preferred move whenever that position arises. By default, only one preferred move can be set, but if you want to play multiple moves as player 1 you can do that by clicking these buttons while holding shift. If multiple preferred moves are selected, it will be assumed that during real games you will choose one of them uniformly randomly.

Once you've gone deep enough into an opening and you know that you could play the remainder of the game perfectly, then instead of continuing setting you preferred moves while exploring deeper, you can click the `Leaf` button. This will mark the current position on the board as a "leaf node", indicating that you have solved that position and can play perfectly from there. There is nothing preventing you from clicking that button in positions you don't actually understand, so it's up to you to make sure that you really can play them perfectly. The correctness of the results of this tool depends on the correctness of these leaf nodes.

You can track your progress through the numbers immediately below the board. Each percentage represents how much of the possible games have been solved after the corresponding move. So if you see a "40.0 %" under column 6 in the position `43`, this means that you solved 40% of the games that go through the position `436`. To see your total progress go to the initial position and look at the percentage below column 4, this will tell you how often in your games your opening knowledge meets your endgame knowledge.

A progress of 100% does not mean that the position has been solved, these percentages are rounded. If the position is solved, you will instead see the word "Done" with a number below. This number represents how many moves player 1 still needs to make to reach a leaf node in the worst-case scenario.

## Progress Type

There are two ways that progress can be calculated:

- 🎲 Progress (default): Your progress is measured assuming that player 2 will make a random move. This tells you what percentage of all possible sequences of moves you have solved.

- 👤 Progress: Your progress is measured using move distribution probabilities from real games. This tells you what percentage of your games you should expect to be solved. The actual probabilities can change depending on where you are playing, but this should still give you a good idea of the results you will get in real games. I personally recommend using this type of progress the whole time. (In positions with lack of human data it is assumed that player 2 will play randomly)

In positions where it is player 2's turn, the probability of each move is shown where the 1-7 buttons used to be. The probabilities shown are the same probabilities that are used to compute the progress.

## Recommendations

On the right side of the screen there is a list of positions ranked by probability. These are positions that have not been marked as leaf nodes and where no preferred move has been selected. The probabilities represent the frequency that that position will be reached (based on the progress type currently selected), you can also interpret these percentages as how much your progress will increase if that position is solved.

If at any moment the board is in one of the recommended positions, the corresponding recommendation will be highlighted. You can click on any recommendation to jump to that position.

I think it's better to ignore these recommendations at first, focusing on solving positions you are very familiar with, leaving the recommendations for later when you don't know what to solve next. If you don't explore the positions until the leaf nodes, your progress will stay at 0%, the recommendations will only pile up and you might not notice certain patterns that would be more obvious if you had focused on one opening at a time.

Once you've solved all positions you understand, you will be left with a list of positions you need to study, ranked by how important each one is.

## Book Information

On the top right corner of the comment box, you can see the total number of nodes in your opening book. This counts how many positions have a comment, are marked as a leaf or have a preferred move set. By hovering your mouse over the node count you can see a few more details about the book.

## Saving and Loading

The `Save` button allows you to export all your nodes to a file on your computer. `Save branch` exports only the positions that can be reached from the current position on the board, this can be useful if you want to share a portion of your opening book or if you don't want to save positions that are not connected to the rest of your book (by going to the initial position and saving only the nodes that can be reached from there). The `Load` button allows you to import previously saved nodes, this overwrites the nodes that are currently loaded, so make sure to save anything important before clicking `Load`.

You can combine books by copying the contents of a save file to the end of another save file, the new file will contain the union of both books. If a position appears multiple times in the new file only the last version of that node will be used.

Like with anything else, make sure to save often.

## Puzzles

The `Create puzzles` button creates a file with puzzles generated from your book. Paste the contents of this file in [this opening trainer](https://c4.ml.family/train.html) to solve these puzzles.

These puzzles don't include leaf positions or positions where player 1 selected multiple preferred moves.
