
// move distribution for p2
// board -> [frequency]
let humanMoves = {};

// is the progress type set to human?
let humanProg = false;

// dictionary of nodes
// board -> node
// node = {
//	pos,				// an arbitrary sequence of moves that reaches this position (used for saving and loading)
//	preferredMoves,		// user's preferred moves in this position (list of booleans)
//	isLeaf,				// can the user play perfectly from this point forward?
//	comment,			// the comment written by the user
//	isCommentCanonical,	// was the comment written for the canonical version of this position or for its mirrored version?
//	progress,			// null -> this value has not been computed, [0;1] -> fraction of games that reach a leaf from this position, 2 -> this node has been fully explored
//	depth				// null -> this value has not been computed or the node has not been fully explored, [0;oo) -> number of P1 moves until a leaf is reached
// }
let nodes = {};

// current state variables
let pos = "";
let player = 1;
let board = emptyBoard();

// current node data
let preferredMoves = noMoves();
let isLeaf = false;
let comment = "";
let isCommentMirrored = false; // here "mirrored" is comparing the current board and the board that is described in the comment



const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");
canvas.onclick = event => {
	// identify which column was clicked
	const rect = canvas.getBoundingClientRect();
	const mouseX = event.clientX - rect.left;
	const columnClicked = Math.floor(7 * mouseX / rect.width);
	const column = Math.min(6, Math.max(0, columnClicked));

	play(column);
};
drawBoard();

// list of elements for the percentages below the board
const progressPercentages = [];
for (let x = 1; x <= 7; x++) {
	progressPercentages.push(document.getElementById(`prog${x}`));
}

// buttons for P1's preferred moves
const moveButtons = [];
for (let x = 1; x <= 7; x++) {
	moveButtons.push(document.getElementById(`move${x}`));
}
moveButtons.forEach((moveButton, k) => {
	moveButton.onclick = event => {
		if (event.shiftKey) {
			preferredMoves[k] = !preferredMoves[k];
		} else {
			if (preferredMoves[k]) {
				preferredMoves[k] = false;
			} else {
				preferredMoves = noMoves();
				preferredMoves[k] = true;
			}
		}
		saveNode();
		updateAllNodeInfo();
		recomputeProgress();
		updateAllTreeInfo();
	};
});

const undoButton = document.getElementById("undo");
undoButton.onclick = undo;

document.getElementById("restart").onclick = restartGame;

const nodeInfo = document.getElementById("info");
const bookSize = document.getElementById("book-size");

const commentBox = document.getElementById("comment");
commentBox.addEventListener("input", event => {
	comment = commentBox.value;
	if (comment == "") {
		isCommentMirrored = false;
	}
	saveNode();
	updateInfo();
	updateButtons();
	updateBookSize();
});

const leafButton = document.getElementById("leaf");
leafButton.onclick = () => {
	isLeaf = !isLeaf;
	saveNode();
	updateAllNodeInfo();
	recomputeProgress();
	updateAllTreeInfo();
};

const mirrorButton = document.getElementById("mirror");
mirrorButton.onclick = () => {
	pos = mirrorPos(pos);
	if (isSymmetric(board)) {
		return;
	}
	board = board.toReversed();
	preferredMoves = preferredMoves.toReversed();
	if (comment == "") {
		isCommentMirrored = false;
	} else {
		isCommentMirrored = !isCommentMirrored;
	}
	updateAllNodeInfo();
};

// this button assigns the comment to the mirrored versions of the position it was previously assigned to
const mirrorCommentButton = document.getElementById("mirror-comment");
mirrorCommentButton.onclick = () => {
	if (comment == "" || isSymmetric(board)) {
		isCommentMirrored = false;
	} else {
		isCommentMirrored = !isCommentMirrored;
	}
	saveNode();
	updateInfo();
}

const progTypeButton = document.getElementById("prog-type");
progTypeButton.onclick = () => {
	humanProg = !humanProg;
	const progressEmoji = humanProg ? String.fromCodePoint(0x1f464) : String.fromCodePoint(0x1f3b2);
	progTypeButton.textContent = `${progressEmoji} Progress`;
	saveNode();
	recomputeProgress();
	updateMoveAndDistrib();
	updateAllTreeInfo();
}

// saves the positions that can be reached from the current position
document.getElementById("save-branch").onclick = () => {
	saveNode();
	const branch = new Set();
	getBranchNodes(branch, player, board);
	const nodeList = Array.from(branch);
	download(`branch_${pos}.txt`, createFile(nodeList));
}

// saves all positions
document.getElementById("save").onclick = () => {
	saveNode();
	const nodeList = Object.keys(nodes).map(key => nodes[key]);
	download("book.txt", createFile(nodeList));
}

// if a position appears multiple times in the file only the last version is used
const loadFile = document.getElementById("load-file");
document.getElementById("load").onclick = () => {
	loadFile.value = "";
	loadFile.click();
};
loadFile.addEventListener("change", async () => {
	const file = loadFile.files[0];
	if (file == null) {
		return;
	}
	const text = await file.text();
	const newNodes = extractNodes(text);
	if (newNodes == null) {
		// cancel, some error occurred
		return;
	}
	nodes = newNodes;
	recomputeProgress();
	updateAllTreeInfo();
	pos = "";
	player = 1;
	board = emptyBoard();
	getCurrentNodeData();
	updateAllNodeInfo();
});

// saves the nodes as puzzles and redirects the user to the opening trainer
document.getElementById("puzzles").onclick = () => {
	saveNode();
	const puzzles = createPuzzles();
	const file = puzzles.map(puzzle => {
		return `1,[${puzzle.pos}],${puzzle.solution},${puzzle.pos},${puzzle.mirrorable ? "m" : ""}`;
	}).join("\n");
	download("puzzles.txt", file);
	window.open("https://c4.ml.family/train.html", "_blank");
	// if the alert came before the redirection, then the user could take too long to click "ok",
	// this would make redirection not work and the user would get a "pop-up blocked" message
	alert("Copy the contents of the puzzle file to c4.ml.family/train.html");
}

const recommendationList = document.getElementById("recommendation-list");
// canonical board -> recommendation element
let recommendationElements = {};

// "Changes you made may not be saved." warning
window.addEventListener("beforeunload", event => {
	event.preventDefault();
	event.returnValue = "";
});

// shortcuts
// 1-7 => play
// u => undo
// r => restart
// m => mirror
// only navigation commands have shortcuts to avoid messing up the tree by accident
window.addEventListener("keydown", event => {
	if (["INPUT", "TEXTAREA"].includes(event.target.tagName.toUpperCase())) {
		// ignore key presses if the user is typing a comment
		return;
	}
	if ("1" <= event.key && event.key <= "7") {
		play(event.key - 1);
	}
	if (event.key == "u" || event.key == "U") {
		undo();
	}
	if (event.key == "r" || event.key == "R") {
		restartGame();
	}
	if (event.key == "m" || event.key == "M") {
		mirrorButton.click();
	}
});

// sets up everything correctly on screen at the start
recomputeProgress();
restartGame();
updateBookSize();



// makes a move on the board
function play(column) {
	saveNode();
	for (let y = 0; y < 6; y++) {
		if (board[column][y] == 0) {
			board[column][y] = player;
			player = 3 - player;
			pos += column + 1;
			getCurrentNodeData();
			updateAllNodeInfo();
			return;
		}
	}
}

// undoes a move
function undo() {
	saveNode();
	if (pos.length == 0) {
		return;
	}
	const lastColumn = pos[pos.length - 1] - 1;
	pos = pos.slice(0, -1);
	player = 3 - player;
	for (let y = 5; y >= 0; y--) {
		if (board[lastColumn][y] != 0) {
			board[lastColumn][y] = 0;
			break;
		}
	}
	getCurrentNodeData();
	updateAllNodeInfo();
}

// restarts the game
function restartGame() {
	saveNode();
	pos = "";
	player = 1;
	board = emptyBoard();
	getCurrentNodeData();
	updateAllNodeInfo();
}

// sets `preferredMoves`, `isLeaf`, `comment` and `isCommentMirrored` to their correct values based on the current `board`
function getCurrentNodeData() {
	const isBoardCanonical = isCanonical(board);
	const key = isBoardCanonical ? board : board.toReversed();
	const node = nodes[key];
	if (node == null) {
		preferredMoves = noMoves();
		isLeaf = false;
		comment = "";
		isCommentMirrored = false;
	} else if (isBoardCanonical) {
		preferredMoves = node.preferredMoves;
		isLeaf = node.isLeaf;
		comment = node.comment;
		isCommentMirrored = comment != "" && !node.isCommentCanonical;
	} else {
		preferredMoves = node.preferredMoves.toReversed();
		isLeaf = node.isLeaf;
		comment = node.comment;
		isCommentMirrored = comment != "" && node.isCommentCanonical;
	}
	commentBox.value = comment;
}

// save the current node data to the dictionary of nodes
function saveNode() {
	const isBoardCanonical = isCanonical(board);
	const key = isBoardCanonical ? board : board.toReversed();
	if (areMovesCleared(preferredMoves) && !isLeaf && comment == "") {
		// nothing to be saved
		delete nodes[key];
		return;
	}
	const node = nodes[key];
	if (isBoardCanonical) {
		if (node == null) {
			nodes[key] = {
				pos: pos,
				preferredMoves: preferredMoves,
				isLeaf: isLeaf,
				comment: comment,
				isCommentCanonical: comment == "" || !isCommentMirrored,
				progress: null,
				depth: null
			};
		} else {
			node.preferredMoves = preferredMoves;
			node.isLeaf = isLeaf;
			node.comment = comment;
			node.isCommentCanonical = comment == "" || !isCommentMirrored;
		}
	} else {
		if (node == null) {
			nodes[key] = {
				pos: mirrorPos(pos),
				preferredMoves: preferredMoves.toReversed(),
				isLeaf: isLeaf,
				comment: comment,
				isCommentCanonical: comment == "" || isCommentMirrored,
				progress: null,
				depth: null
			};
		} else {
			node.preferredMoves = preferredMoves.toReversed();
			node.isLeaf = isLeaf;
			node.comment = comment;
			node.isCommentCanonical = comment == "" || isCommentMirrored;
		}
	}
}

// mirror a sequence of moves
// e.g. "436" -> "452"
function mirrorPos(pos) {
	return pos.split("").map(m => 8 - m).join("");
}

// tests if a board is symmetric
function isSymmetric(board) {
	for (let x = 0; x < 3; x++) {
		for (let y = 0; y < 6; y++) {
			if (board[x][y] != board[6 - x][y]) {
				return false;
			}
		}
	}
	return true;
}

// tests if a board comes before its mirrored version in lexicographic order
// returns true in symmetrical positions
function isCanonical(board) {
	for (let x = 0; x < 3; x++) {
		for (let y = 0; y < 6; y++) {
			if (board[x][y] < board[6 - x][y]) {
				return true;
			}
			if (board[x][y] > board[6 - x][y]) {
				return false;
			}
		}
	}
	return true;
}

function getCanonicalVersion(board) {
	return isCanonical(board) ? board : board.toReversed();
}

// updates everything on screen that is specific to the current node
function updateAllNodeInfo() {
	drawBoard();
	updateInfo();
	updateLeaf();
	updateButtons();
	updateMoveAndDistrib();
	updateProgress();
	updateRecommendations();
}

// update everything on screen that depends on the whole tree
function updateAllTreeInfo() {
	updateBookSize();
	updateProgress();
	updateRecommendations();
}

// updates the "current player" emoji and the "mirrored comment" emoji
function updateInfo() {
	const playerEmoji = String.fromCodePoint(player == 1 ? 0x1f534 : 0x1f7e1);
	const mirrorEmoji = isCommentMirrored ? String.fromCodePoint(0x1f501) : "";
	nodeInfo.textContent = playerEmoji + mirrorEmoji;
	const playerColor = ["Red", "Yellow"][player - 1];
	if (isCommentMirrored) {
		nodeInfo.title = `${playerColor}'s turn, this comment was written for the mirror version of this position`;
	} else {
		nodeInfo.title = `${playerColor}'s turn`;
	}
}

// disables/enables the buttons
function updateButtons() {
	undoButton.disabled = pos.length == 0;
	mirrorButton.disabled = isSymmetric(board);
	mirrorCommentButton.disabled = isSymmetric(board) || comment.length == 0;
}

// updates the "___ nodes" text
function updateBookSize() {
	const nodeList = Object.keys(nodes).map(key => nodes[key]);

	const size = nodeList.length;
	bookSize.textContent = `${size} nodes`;

	const redNodes = nodeList.filter(n => n.pos.length % 2 == 0).length;
	const yellowNodes = nodeList.filter(n => n.pos.length % 2 == 1).length;
	const leafNodes = nodeList.filter(n => n.isLeaf).length;
	const internalNodes = nodeList.filter(n => !n.isLeaf).length;
	const commentedNodes = nodeList.filter(n => n.comment.length > 0).length;

	let details = "";
	details += `Red:               ${redNodes}   ( ${percent(redNodes, size)} )\n`;
	details += `Yellow:           ${yellowNodes}   ( ${percent(yellowNodes, size)} )\n`;
	details += `Leaf:               ${leafNodes}   ( ${percent(leafNodes, size)} )\n`;
	details += `Internal:         ${internalNodes}   ( ${percent(internalNodes, size)} )\n`;
	details += `Commented: ${commentedNodes}   ( ${percent(commentedNodes, size)} )`;
	bookSize.title = details;
}

// decides if the move buttons or the P2 distribution should be shown
// updates the color of the buttons for p1's preferred move
// updates the P2 move distribution
function updateMoveAndDistrib() {
	// move buttons
	moveButtons.forEach((button, x) => {
		button.style.background = preferredMoves[x] ? "darkSeaGreen" : "lightSlateGrey";
		button.disabled = board[x][5] != 0;
	});

	// P2 distrib
	const freqs = getMoveDistribution(board);
	for (let x = 0; x < 7; x++) {
		if (board[x][5] == 0) {
			document.getElementById(`distrib${x + 1}`).textContent = percent(freqs[x], 1);
		} else {
			document.getElementById(`distrib${x + 1}`).textContent = "";
		}
	}

	// move/distrib switch
	document.getElementById("moves").style.display = player == 1 ? "flex" : "none";
	document.getElementById("distribs").style.display = player == 1 ? "none" : "flex";
}

// updates the progress percentages for each move
function updateProgress() {
	progressPercentages.forEach((prog, x) => {
		for (let y = 0; y < 6; y++) {
			if (board[x][y] == 0) {
				board[x][y] = player;
				const progress = getProgress(board, 3 - player);
				if (progress.progress == 2) {
					prog.textContent = `Done\n${progress.depth + (2 - player)}`;
					prog.style.color = "lime";
				} else {
					prog.textContent = percent(progress.progress, 1);
					prog.style.color = `hsl(${10 + 80 * progress.progress}, 100%, 50%)`;
				}
				board[x][y] = 0;
				return;
			}
		}
		prog.textContent = "";
	});
}

// updates the emoji in the leaf button
function updateLeaf() {
	const leafEmoji = isLeaf ? "\u2705" : "\u274c";
	leafButton.textContent = `${leafEmoji} Leaf`;
}

// if the current position is one of the recommendations, highlight that recommendation
function updateRecommendations() {
	Object.keys(recommendationElements).forEach(key => {
		recommendationElements[key].style.background = "#2020c0";
	});
	const thisRecommendation = recommendationElements[getCanonicalVersion(board)];
	if (thisRecommendation != null) {
		thisRecommendation.style.background = "royalBlue";
	}
}

// recomputes the progress of every node, also setting the depth of completed nodes
// then generates the list of recommendations
function recomputeProgress() {
	Object.keys(nodes).forEach(key => {
		const node = nodes[key];
		node.progress = null;
		node.depth = null;
	});
	Object.keys(nodes).forEach(key => {
		const node = nodes[key];
		const board = getBoard(node.pos);
		getProgress(board, node.pos.length % 2 + 1);
	});

	const recommendations = recommendPositions();
	recommendations.sort((r1, r2) => r2.prob - r1.prob);
	// mirror the position if the user is likely to prefer the other version
	recommendations.map(r => r.pos = shouldMirrorPos(r.pos) ? mirrorPos(r.pos) : r.pos);

	recommendationList.innerHTML = "";
	recommendationElements = {};
	recommendations.forEach(recommendation => {
		const p = document.createElement("p");
		const percentage = 100 * recommendation.prob;
		const percentageStr = percentage >= 0.00001 ? percentage.toFixed(6) : percentage.toExponential(3);
		const posStr = recommendation.pos == "" ? "\u200b" : recommendation.pos;
		const text = `${percentageStr} %\n${posStr} `;
		p.textContent = text;
		p.onclick = () => {
			saveNode();
			pos = recommendation.pos;
			player = pos.length % 2 + 1;
			board = getBoard(pos);
			getCurrentNodeData();
			updateAllNodeInfo();
		};
		recommendationList.appendChild(p);
		recommendationElements[getCanonicalVersion(getBoard(recommendation.pos))] = p;
	});

	if (recommendations.length == 1) {
		recommendationList.title = "1 recommendation";
	} else {
		recommendationList.title = `${recommendations.length} recommendations`;
	}
}

// returns {progress, depth} of a position
// the first time this function is called it recursively computes the progress of all decendants
// <progress> is either in [0;1] or it's 2 if the position is solved
// <depth> is null if the position is not solved (i.e. <progress> != 2) and it's the number of red
// moves until a leaf node if the position is solved
function getProgress(board, player) {
	const canonicalBoard = getCanonicalVersion(board);
	const node = nodes[canonicalBoard];
	if (node != null) {
		if (node.progress == null) {
			if (node.isLeaf) {
				node.progress = 2;
				node.depth = 0;
				return {
					progress: 2,
					depth: 0
				};
			}
			if (player == 1) {
				const preferredMoves = isCanonical(board) ? node.preferredMoves : node.preferredMoves.toReversed();
				const totalMoves = preferredMoves.filter(m => m).length;
				node.progress = 0;
				node.depth = -1;
				for (let move = 0; move < 7; move++) {
					if (!preferredMoves[move]) {
						continue;
					}
					for (let y = 0; y < 6; y++) {
						if (board[move][y] == 0) {
							board[move][y] = player;
							const progress = getProgress(board, 3 - player);
							if (progress.depth == null) {
								node.progress += progress.progress;
								node.depth = null;
							} else {
								node.progress++;
								if (node.depth != null) {
									node.depth = Math.max(node.depth, progress.depth + 1);
								}
							}
							board[move][y] = 0;
							break;
						}
					}
				}
				if (areMovesCleared(preferredMoves)) {
					node.progress = 0;
					node.depth = null
				} else {
					node.progress = node.depth == null ? node.progress / totalMoves : 2;
				}
			} else {
				const progress = computeP2Progress(board);
				node.progress = progress.progress;
				node.depth = progress.depth;
			}
		}
		return {
			progress: node.progress,
			depth: node.depth
		};
	} else {
		if (player == 1) {
			return {
				progress: 0,
				depth: null
			};
		} else {
			return computeP2Progress(board);
		}
	}
}

// computes the progress of a P2 position regardless of whether it is in the tree or not
function computeP2Progress(board) {
	const freqs = getMoveDistribution(board);

	let solved = true;
	let progress = 0;
	let depth = -1;
	for (let x = 0; x < 7; x++) {
		for (let y = 0; y < 6; y++) {
			if (board[x][y] == 0) {
				board[x][y] = 2;
				const prog = getProgress(board, 1);
				if (prog.progress == 2) {
					progress += freqs[x];
					if (depth != null) {
						depth = Math.max(depth, prog.depth);
					}
				} else {
					solved = false;
					progress += freqs[x] * prog.progress;
					depth = null;
				}
				board[x][y] = 0;
				break;
			}
		}
	}
	if (solved) {
		return {
			progress: 2,
			depth: depth
		};
	} else {
		return {
			progress: progress,
			depth: null
		};
	}
}

function recommendPositions() {
	const recommendations = [];
	let positions = {};
	positions[emptyBoard()] = {
		pos: "",				// most common sequence of moves that reaches this position
		board: emptyBoard(),	// canonical board of this position
		probability: 1,			// probability of this position being reached
		mostCommon: 1			// probability of this sequence of moves being made (just <pos> and its mirror without any other transpositions)
	};
	for (let depth = 1; depth <= 42; depth += 2) {
		const nextPositions = {};
		Object.keys(positions).forEach(key => {
			const position = positions[key];
			const node = nodes[position.board];
			if (node == null) {
				recommendations.push({
					pos: position.pos,
					prob: position.probability
				});
				return;
			}
			if (node.isLeaf) {
				return;
			}
			if (areMovesCleared(node.preferredMoves)) {
				recommendations.push({
					pos: position.pos,
					prob: position.probability
				});
				return;
			}
			const totalMoves = node.preferredMoves.filter(m => m).length;
			for (let move = 0; move < 7; move++) {
				if (!node.preferredMoves[move]) {
					continue;
				}
				const board = cloneBoard(position.board);
				for (let y = 0; y < 6; y++) {
					if (board[move][y] == 0) {
						board[move][y] = 1;
						break;
					}
				}
				const p2Node = nodes[board] ?? nodes[board.toReversed()];
				if (p2Node != null && p2Node.isLeaf) {
					break;
				}
				const freqs = getMoveDistribution(board);
				for (let x = 0; x < 7; x++) {
					for (let y = 0; y < 6; y++) {
						if (board[x][y] == 0) {
							board[x][y] = 2;
							let newPos = `${position.pos}${move+1}${x+1}`;
							let newBoard = cloneBoard(board);
							const moveProb = position.probability * freqs[x] / totalMoves;
							if (!isCanonical(newBoard)) {
								newBoard = newBoard.toReversed();
								newPos = mirrorPos(newPos);
							}
							const nextPosition = nextPositions[newBoard];
							if (nextPosition == null) {
								nextPositions[newBoard] = {
									pos: newPos,
									board: newBoard,
									probability: moveProb,
									mostCommon: moveProb
								};
							} else {
								nextPosition.probability += moveProb;
								if (moveProb > nextPosition.mostCommon) {
									nextPosition.pos = newPos;
									nextPosition.mostCommon = moveProb;
								}
							}
							board[x][y] = 0;
							break;
						}
					}
				}
			}
		});
		positions = nextPositions;
	}
	return recommendations;
}

// if someone plays 4444443, then the recommendation could end up
// suggesting 44444456 instead of 44444432
// this function looks at where comments have been written and
// which moves were made in symmetric positions to find the
// best version of this sequence of moves to suggest
function shouldMirrorPos(pos) {
	for (let depth = pos.length; depth >= 0; depth --) {
		const posBefore = pos.slice(0, depth);
		const board = getBoard(posBefore);
		if (isSymmetric(board)) {
			if (depth % 2 == 1) {
				continue;
			}
			const node = nodes[board];
			if (node == null || areMovesCleared(node.preferredMoves)) {
				continue;
			}
			const moveMade = pos[depth];
			return !node.preferredMoves[moveMade - 1];
		} else {
			const isBoardCanonical = isCanonical(board);
			const canonicalBoard = isBoardCanonical ? board : board.toReversed();
			const node = nodes[canonicalBoard];
			if (node == null || node.comment == "") {
				continue;
			}
			return isBoardCanonical != node.isCommentCanonical;
		}
	}
	return false;
}

function drawBoard() {
	ctx.clearRect(0, 0, canvas.width, canvas.height);

	// board
	ctx.beginPath();
	ctx.roundRect(2, 2, canvas.width - 4, canvas.height - 4, [25]);
	ctx.fillStyle = "navy";
	ctx.fill();
	ctx.strokeStyle = "darkBlue";
	ctx.lineWidth = 5;
	ctx.stroke();

	// pieces
	ctx.lineWidth = 3;
	const colors = ["royalBlue", "darkRed", "goldenrod"];
	for (let x = 0; x < 7; x++) {
		for (let y = 0; y < 6; y++) {
			ctx.beginPath();
			ctx.arc(30 + 60 * x, canvas.height - 30 - 60 * y, 22, 0, 2 * Math.PI);
			ctx.fillStyle = colors[board[x][y]];
			ctx.fill();
			ctx.stroke();
		}
	}
}

async function loadHumanMoves() {
	humanMoves = {};
	humanMovesData.forEach(values => {
		const pos = values[0];
		const freq = values.slice(1);
		const board = getBoard(pos);
		if (isCanonical(board)) {
			humanMoves[board] = freq;
		} else {
			humanMoves[board.toReversed()] = freq.toReversed();
		}
	});
	document.getElementById("prog-type").disabled = false;
	// console.log(Object.keys(humanMoves).length);
}

// returns a list of frequencies of the moves made in this position
function getMoveDistribution(board) {
	const isBoardCanonical = isCanonical(board);
	const key = isBoardCanonical ? board : board.toReversed();
	let freqs = humanMoves[key] ?? [0, 0, 0, 0, 0, 0, 0];
	if (!humanProg) {
		freqs = [0, 0, 0, 0, 0, 0, 0];
	}
	if (!isBoardCanonical) {
		freqs = freqs.toReversed();
	}
	// add 1 to all legal moves to account for lack of data
	freqs = freqs.map((f, x) => board[x][5] == 0 ? f + 1 : 0);
	const total = sum(freqs);
	return freqs.map(f => f / total);
}

// find all nodes that belong to the branch starting in this position
function getBranchNodes(branch, player, board) {
	const canonicalBoard = getCanonicalVersion(board);
	const node = nodes[canonicalBoard];
	if (node != null && branch.has(node)) {
		return;
	}
	if (node != null) {
		branch.add(node);
	}
	if (node != null && node.isLeaf) {
		return;
	}
	if (player == 1) {
		if (node != null) {
			for (let x = 0; x < 7; x++) {
				if (!node.preferredMoves[x]) {
					continue;
				}
				for (let y = 0; y < 6; y++) {
					if (canonicalBoard[x][y] == 0) {
						canonicalBoard[x][y] = player;
						getBranchNodes(branch, 3 - player, canonicalBoard);
						canonicalBoard[x][y] = 0;
						break;
					}
				}
			}
		}
	} else {
		for (let x = 0; x < 7; x++) {
			for (let y = 0; y < 6; y++) {
				if (board[x][y] == 0) {
					board[x][y] = player;
					getBranchNodes(branch, 3 - player, board);
					board[x][y] = 0;
					break;
				}
			}
		}
	}
}

// creates puzzles for all nodes connected to the initial position
// leaf position or positions with multiple player 1 moves are ignored
// player 2 moves that lead to a leaf node are ignored
// if only one player 2 move remains, that move is considered forced and its continuation is included in the same puzzle
function createPuzzles() {
	const puzzles = [];
	const alreadyDone = {};
	let positions = {};
	positions[emptyBoard()] = {
		pos: "",					// most common sequence of moves that reaches this position
		board: emptyBoard(),		// canonical board of this position
		isReachable: true,			// can the     canonical version of this position be reached?
		isMirrorReachable: false,	// can the non canonical version of this position be reached?
		probability: 1,				// probability of this position being reached
		mostCommon: 1				// probability of this sequence of moves being made (just <pos> and its mirror without any other transpositions)
	};
	for (let depth = 1; depth <= 42; depth += 2) {
		const nextPositions = {};
		Object.keys(positions).forEach(key => {
			const position = positions[key];
			const node = nodes[position.board];
			if (node == null || node.isLeaf) {
				return;
			}
			if (isSymmetric(position.board)) {
				position.isReachable = true;
				position.isMirrorReachable = false;
			}
			const totalMoves = node.preferredMoves.filter(m => m).length;
			if (totalMoves == 1 && !alreadyDone[position.board]) {
				puzzles.push(createPuzzle(alreadyDone, position));
			}
			if (totalMoves == 0) {
				return;
			}
			for (let move = 0; move < 7; move++) {
				if (!node.preferredMoves[move]) {
					continue;
				}
				const board = cloneBoard(position.board);
				for (let y = 0; y < 6; y++) {
					if (board[move][y] == 0) {
						board[move][y] = 1;
						break;
					}
				}
				const p2Node = nodes[board] ?? nodes[board.toReversed()];
				if (p2Node != null && p2Node.isLeaf) {
					break;
				}
				const freqs = getMoveDistribution(board);
				for (let x = 0; x < 7; x++) {
					for (let y = 0; y < 6; y++) {
						if (board[x][y] == 0) {
							board[x][y] = 2;
							let newPos = `${position.pos}${move+1}${x+1}`;
							let newBoard = cloneBoard(board);
							const moveProb = position.probability * freqs[x] / totalMoves;
							const wasCanonical = isCanonical(newBoard);
							if (!wasCanonical) {
								newBoard = newBoard.toReversed();
								newPos = mirrorPos(newPos);
							}
							let nextPosition = nextPositions[newBoard];
							if (nextPosition == null) {
								nextPosition = {
									pos: newPos,
									board: newBoard,
									isReachable: false,
									isMirrorReachable: false,
									probability: moveProb,
									mostCommon: moveProb
								};
								nextPositions[newBoard] = nextPosition;
							} else {
								nextPosition.probability += moveProb;
								if (moveProb > nextPosition.mostCommon) {
									nextPosition.pos = newPos;
									nextPosition.mostCommon = moveProb;
								}
							}
							if (wasCanonical) {
								nextPosition.isReachable ||= position.isReachable;
								nextPosition.isMirrorReachable ||= position.isMirrorReachable;
							} else {
								nextPosition.isReachable ||= position.isMirrorReachable;
								nextPosition.isMirrorReachable ||= position.isReachable;
							}
							board[x][y] = 0;
							break;
						}
					}
				}
			}
		});
		positions = nextPositions;
	}
	return puzzles;
}

// finds a sequence of forced moves from this position and creates the puzzle
function createPuzzle(alreadyDone, position) {
	let board = cloneBoard(position.board);
	let solution = "";
	while (true) {
		alreadyDone[getCanonicalVersion(board)] = true;

		// add player 1's move to the solution
		const isCanonicalBoard = isCanonical(board);
		const canonicalBoard = isCanonicalBoard ? board : board.toReversed();
		const node = nodes[canonicalBoard];
		const moves = isCanonicalBoard ? node.preferredMoves : node.preferredMoves.toReversed();
		const move = [1, 2, 3, 4, 5, 6, 7].filter(m => moves[m - 1])[0];
		solution += move;
		for (let y = 0; y < 6; y++) {
			if (board[move - 1][y] == 0) {
				board[move - 1][y] = 1;
				break;
			}
		}
		
		// add player 2's move to the solution if it's forced
		const node2 = nodes[getCanonicalVersion(board)];
		if (node2 != null && node2.isLeaf) {
			break;
		}
		let nonLosingMoves = 0;
		let forcedMove = null;
		for (let x = 0; x < 7; x++) {
			for (let y = 0; y < 6; y++) {
				if (board[x][y] == 0) {
					board[x][y] = 2;
					const node1 = nodes[getCanonicalVersion(board)];
					if (!(node1 != null && node1.isLeaf)) {
						nonLosingMoves++;
						forcedMove = nonLosingMoves == 1 ? x + 1 : null;
					}
					board[x][y] = 0;
					break;
				}
			}
		}
		if (forcedMove == null) {
			break;
		}
		for (let y = 0; y < 6; y++) {
			if (board[forcedMove - 1][y] == 0) {
				board[forcedMove - 1][y] = 2;
				break;
			}
		}
		const newNode = nodes[getCanonicalVersion(board)];
		if (newNode == null || newNode.preferredMoves.filter(m => m).length != 1) {
			break;
		}
		solution += forcedMove;
	}

	if (position.isReachable) {
		return {
			pos: position.pos,
			solution: solution,
			mirrorable: position.isMirrorReachable,
		};
	} else {
		return {
			pos: mirrorPos(position.pos),
			solution: mirrorPos(solution),
			mirrorable: false,
		}
	}
}

function cloneBoard(board) {
	const clone = emptyBoard();
	for (let x = 0; x < 7; x++) {
		for (let y = 0; y < 6; y++) {
			clone[x][y] = board[x][y];
		}
	}
	return clone;
}

// reads the nodes that were saved to this file
// returns null if something goes wrong
function extractNodes(text) {
	const nodes = {};
	const lines = text.split("\n");
	for (let k = 0; k < lines.length; k++) {
		try {
			const line = lines[k];
			if (line == "") {
				continue;
			}
			const values = line.split("\t");
			if (values.length != 4) {
				alert(`Error: line ${k+1} has ${values.length} values instead of 4`);
				return null;
			}
			const pos = values[0];
			if (pos.length > 42 || pos.split("").filter(c => c < "1" || "7" < c).length > 0) {
				alert(`Error: invalid position on line ${k+1}`);
				return null;
			}
			for (let m = 1; m <= 7; m++) {
				if (pos.split("").filter(c => c == m).length > 6) {
					alert(`Error: illegal position on line ${k+1}`);
					return null;
				}
			}
			const movesStr = values[1];
			const preferredMoves = [1, 2, 3, 4, 5, 6, 7].map(m => movesStr.includes(m));
			if (!areMovesCleared(preferredMoves) && pos.length % 2 == 1) {
				alert(`Error: moves are not allowed in the position from line ${k+1}`);
				return null;
			}
			const isLeaf = JSON.parse(values[2]);
			if (isLeaf !== true && isLeaf !== false) {
				alert(`Error: leaf should be either 'true' or 'false' on line ${k+1}`);
				return null;
			}
			const comment = JSON.parse(values[3]);
			const board = getBoard(pos);
			for (let move = 0; move < 7; move++) {
				if (preferredMoves[move] && board[move][5] != 0) {
					alert(`Error: illegal move on line ${k+1}`);
					return null;
				}
			}
			if (isCanonical(board)) {
				nodes[board] = {
					pos: pos,
					preferredMoves: preferredMoves,
					isLeaf: isLeaf,
					comment: comment,
					isCommentCanonical: true,
					progress: null,
					depth: null
				};
			} else {
				nodes[board.toReversed()] = {
					pos: mirrorPos(pos),
					preferredMoves: preferredMoves.toReversed(),
					isLeaf: isLeaf,
					comment: comment,
					isCommentCanonical: false,
					progress: null,
					depth: null
				};
			}
		} catch (error) {
			alert(`Error: something went wrong on line ${k+1}`);
			console.log(error);
			return null;
		}
	}
	return nodes;
}

// takes a list of nodes and writes them to a file
function createFile(nodes) {
	const file = nodes.map(node => {
		if (node.isCommentCanonical) {
			const movesStr = areMovesCleared(node.preferredMoves) ? "0" : [1, 2, 3, 4, 5, 6, 7].filter(m => node.preferredMoves[m - 1]).join("");
			return `${node.pos}\t${movesStr}\t${node.isLeaf}\t${JSON.stringify(node.comment)}`;
		} else {
			const movesStr = areMovesCleared(node.preferredMoves) ? "0" : [1, 2, 3, 4, 5, 6, 7].filter(m => node.preferredMoves[7 - m]).join("");
			return `${mirrorPos(node.pos)}\t${movesStr}\t${node.isLeaf}\t${JSON.stringify(node.comment)}`;
		}
	}).join("\n");
	return file;
}

// downloads a file
function download(name, file) {
	const blob = new Blob([file], {type: "text/plain"});
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = name;
	a.click();
	URL.revokeObjectURL(url);
}

// turns a sequence of moves into the resulting board
function getBoard(pos) {
	const board = emptyBoard();
	let player = 1;
	for (const move of pos.split("")) {
		const m = move - 1;
		for (let y = 0; y < 6; y++) {
			if (board[m][y] == 0) {
				board[m][y] = player;
				player = 3 - player;
				break;
			}
		}
	}
	return board;
}

// board[column][row]
function emptyBoard() {
	return [
		[0, 0, 0, 0, 0, 0],
		[0, 0, 0, 0, 0, 0],
		[0, 0, 0, 0, 0, 0],
		[0, 0, 0, 0, 0, 0],
		[0, 0, 0, 0, 0, 0],
		[0, 0, 0, 0, 0, 0],
		[0, 0, 0, 0, 0, 0],
	];
}

function noMoves() {
	return [false, false, false, false, false, false, false];
}

function areMovesCleared(moves) {
	return !moves.reduce((x, y) => x || y, false);
}

// why is this not a js function already?
function sum(list) {
	return list.reduce((x, y) => x + y, 0);
}

// writes a fraction as a percentage
function percent(part, total) {
	if (total == 0) {
		return "--- %";
	}
	const percentage = 100 * part / total;
	if (percentage < 10) {
		return `${percentage.toFixed(2)} %`;
	}
	if (percentage < 100) {
		return `${percentage.toFixed(1)} %`;
	}
	return `${percentage.toFixed(0)} %`;
}
