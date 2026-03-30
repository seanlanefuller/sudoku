// ========================================
// Sudoku Game - Main Script
// ========================================

// ========================================
// Game State
// ========================================

const gameState = {
  board: Array(9).fill(null).map(() => Array(9).fill(0)),
  solution: Array(9).fill(null).map(() => Array(9).fill(0)),
  initialBoard: Array(9).fill(null).map(() => Array(9).fill(0)),
  selectedCell: null,
  difficulty: 'easy',
  mistakes: 0,
  startTime: null,
  timerInterval: null,
  soundEnabled: true,
  darkMode: true,
  notesMode: false,
  history: [],
  notes: Array(9).fill(null).map(() => Array(9).fill(null).map(() => new Set()))
};

// ========================================
// Sound Manager
// ========================================

class SoundManager {
  constructor() {
    this.audioContext = null;
    this.enabled = true;
  }

  init() {
    if (!this.audioContext) {
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
  }

  playTone(frequency, duration, type = 'sine') {
    if (!this.enabled || !this.audioContext) return;

    const oscillator = this.audioContext.createOscillator();
    const gainNode = this.audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(this.audioContext.destination);

    oscillator.frequency.value = frequency;
    oscillator.type = type;

    gainNode.gain.setValueAtTime(0.1, this.audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + duration);

    oscillator.start(this.audioContext.currentTime);
    oscillator.stop(this.audioContext.currentTime + duration);
  }

  cellSelect() {
    this.playTone(200, 0.05);
  }

  numberPlace() {
    this.playTone(400, 0.1);
  }

  error() {
    this.playTone(150, 0.2, 'sawtooth');
  }

  hint() {
    this.playTone(600, 0.1);
    setTimeout(() => this.playTone(800, 0.1), 100);
  }

  victory() {
    const notes = [523, 587, 659, 698, 784, 880];
    notes.forEach((note, i) => {
      setTimeout(() => this.playTone(note, 0.2), i * 100);
    });
  }

  clear() {
    this.playTone(300, 0.08, 'triangle');
  }
}

const soundManager = new SoundManager();

// ========================================
// Sudoku Generator & Solver
// ========================================

class SudokuGenerator {
  constructor() {
    this.board = Array(9).fill(null).map(() => Array(9).fill(0));
  }

  // Check if number is valid in position
  isValid(board, row, col, num) {
    // Check row
    for (let x = 0; x < 9; x++) {
      if (board[row][x] === num) return false;
    }

    // Check column
    for (let x = 0; x < 9; x++) {
      if (board[x][col] === num) return false;
    }

    // Check 3x3 box
    const startRow = row - (row % 3);
    const startCol = col - (col % 3);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        if (board[i + startRow][j + startCol] === num) return false;
      }
    }

    return true;
  }

  // Solve using backtracking
  solve(board) {
    for (let row = 0; row < 9; row++) {
      for (let col = 0; col < 9; col++) {
        if (board[row][col] === 0) {
          for (let num = 1; num <= 9; num++) {
            if (this.isValid(board, row, col, num)) {
              board[row][col] = num;
              if (this.solve(board)) {
                return true;
              }
              board[row][col] = 0;
            }
          }
          return false;
        }
      }
    }
    return true;
  }

  // Fill diagonal 3x3 boxes
  fillDiagonal() {
    for (let box = 0; box < 9; box += 3) {
      this.fillBox(box, box);
    }
  }

  // Fill a 3x3 box
  fillBox(row, col) {
    const nums = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    this.shuffle(nums);

    let idx = 0;
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        this.board[row + i][col + j] = nums[idx++];
      }
    }
  }

  // Shuffle array
  shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
  }

  // Generate complete valid board
  generateComplete() {
    this.board = Array(9).fill(null).map(() => Array(9).fill(0));
    this.fillDiagonal();
    this.solve(this.board);
    return this.board;
  }

  // Remove numbers based on difficulty
  removeNumbers(difficulty) {
    const cellsToRemove = {
      easy: 35,
      medium: 45,
      hard: 55,
      expert: 65
    };

    const count = cellsToRemove[difficulty] || 35;
    let removed = 0;

    while (removed < count) {
      const row = Math.floor(Math.random() * 9);
      const col = Math.floor(Math.random() * 9);

      if (this.board[row][col] !== 0) {
        this.board[row][col] = 0;
        removed++;
      }
    }
  }

  // Generate puzzle
  generate(difficulty) {
    this.generateComplete();
    const solution = this.board.map(row => [...row]);
    this.removeNumbers(difficulty);
    return {
      puzzle: this.board.map(row => [...row]),
      solution: solution
    };
  }
}

// ========================================
// Game Logic
// ========================================

function initGame() {
  createGrid();
  setupEventListeners();
  newGame();
}

function createGrid() {
  const grid = document.getElementById('sudokuGrid');
  grid.innerHTML = '';

  for (let i = 0; i < 81; i++) {
    const cell = document.createElement('div');
    cell.className = 'sudoku-cell';
    cell.dataset.index = i;
    cell.dataset.row = Math.floor(i / 9);
    cell.dataset.col = i % 9;

    cell.addEventListener('click', () => selectCell(i));

    grid.appendChild(cell);
  }
}

function newGame() {
  // Reset state
  gameState.mistakes = 0;
  gameState.selectedCell = null;
  gameState.history = [];
  gameState.notes = Array(9).fill(null).map(() => Array(9).fill(null).map(() => new Set()));

  // Stop timer
  if (gameState.timerInterval) {
    clearInterval(gameState.timerInterval);
  }

  // Generate puzzle
  const generator = new SudokuGenerator();
  const { puzzle, solution } = generator.generate(gameState.difficulty);

  gameState.board = puzzle.map(row => [...row]);
  gameState.solution = solution.map(row => [...row]);
  gameState.initialBoard = puzzle.map(row => [...row]);

  // Start timer
  gameState.startTime = Date.now();
  gameState.timerInterval = setInterval(updateTimer, 1000);

  // Render board
  renderBoard();
  updateStats();
}

function selectCell(index) {
  const row = Math.floor(index / 9);
  const col = index % 9;

  // Don't select given cells
  if (gameState.initialBoard[row][col] !== 0) {
    return;
  }

  gameState.selectedCell = { row, col, index };
  soundManager.cellSelect();
  renderBoard();
}

function placeNumber(num) {
  if (!gameState.selectedCell) return;

  const { row, col } = gameState.selectedCell;

  // Save to history for undo
  gameState.history.push({
    row,
    col,
    oldValue: gameState.board[row][col],
    oldNotes: new Set(gameState.notes[row][col])
  });

  if (gameState.notesMode) {
    // Toggle note
    if (gameState.notes[row][col].has(num)) {
      gameState.notes[row][col].delete(num);
    } else {
      gameState.notes[row][col].add(num);
    }
    soundManager.numberPlace();
  } else {
    // Place number
    gameState.board[row][col] = num;
    gameState.notes[row][col].clear();

    // Check if correct
    if (num === gameState.solution[row][col]) {
      soundManager.numberPlace();
      highlightCorrect(row, col);
    } else {
      gameState.mistakes++;
      soundManager.error();
      highlightError(row, col);
    }

    updateStats();

    // Check if puzzle is complete
    if (isPuzzleComplete()) {
      setTimeout(() => showVictory(), 500);
    }
  }

  renderBoard();
}

function clearCell() {
  if (!gameState.selectedCell) return;

  const { row, col } = gameState.selectedCell;

  if (gameState.board[row][col] !== 0 || gameState.notes[row][col].size > 0) {
    // Save to history
    gameState.history.push({
      row,
      col,
      oldValue: gameState.board[row][col],
      oldNotes: new Set(gameState.notes[row][col])
    });

    gameState.board[row][col] = 0;
    gameState.notes[row][col].clear();
    soundManager.clear();
    renderBoard();
  }
}

function undo() {
  if (gameState.history.length === 0) return;

  const lastMove = gameState.history.pop();
  gameState.board[lastMove.row][lastMove.col] = lastMove.oldValue;
  gameState.notes[lastMove.row][lastMove.col] = lastMove.oldNotes;

  soundManager.clear();
  renderBoard();
  updateStats();
}

function getHint() {
  // Find an empty cell
  const emptyCells = [];
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (gameState.board[row][col] === 0) {
        emptyCells.push({ row, col });
      }
    }
  }

  if (emptyCells.length === 0) return;

  // Pick random empty cell
  const cell = emptyCells[Math.floor(Math.random() * emptyCells.length)];

  // Fill with correct number
  gameState.board[cell.row][cell.col] = gameState.solution[cell.row][cell.col];
  gameState.notes[cell.row][cell.col].clear();

  soundManager.hint();
  highlightCorrect(cell.row, cell.col);
  renderBoard();

  if (isPuzzleComplete()) {
    setTimeout(() => showVictory(), 500);
  }
}

function checkSolution() {
  let allCorrect = true;

  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (gameState.board[row][col] !== 0 &&
        gameState.board[row][col] !== gameState.solution[row][col]) {
        allCorrect = false;
        highlightError(row, col);
      }
    }
  }

  if (allCorrect) {
    soundManager.numberPlace();
    alert('Looking good so far! Keep going! 🎯');
  } else {
    soundManager.error();
    setTimeout(() => renderBoard(), 1000);
  }
}

function isPuzzleComplete() {
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (gameState.board[row][col] !== gameState.solution[row][col]) {
        return false;
      }
    }
  }
  return true;
}

function highlightError(row, col) {
  const index = row * 9 + col;
  const cell = document.querySelector(`[data-index="${index}"]`);
  cell.classList.add('error');
  setTimeout(() => cell.classList.remove('error'), 400);
}

function highlightCorrect(row, col) {
  const index = row * 9 + col;
  const cell = document.querySelector(`[data-index="${index}"]`);
  cell.classList.add('correct');
  setTimeout(() => cell.classList.remove('correct'), 300);
}

// ========================================
// Save/Load Game
// ========================================

function saveGame() {
  // Calculate elapsed time
  const elapsedTime = gameState.startTime ? Math.floor((Date.now() - gameState.startTime) / 1000) : 0;

  // Convert notes Sets to arrays for JSON serialization
  const notesArray = gameState.notes.map(row =>
    row.map(noteSet => Array.from(noteSet))
  );

  const saveData = {
    board: gameState.board,
    solution: gameState.solution,
    initialBoard: gameState.initialBoard,
    difficulty: gameState.difficulty,
    mistakes: gameState.mistakes,
    elapsedTime: elapsedTime,
    notes: notesArray,
    savedAt: new Date().toISOString()
  };

  try {
    localStorage.setItem('sudokuSave', JSON.stringify(saveData));
    soundManager.numberPlace();
    alert('Game saved successfully! 💾');
  } catch (error) {
    soundManager.error();
    alert('Failed to save game. Please try again.');
    console.error('Save error:', error);
  }
}

function loadGame() {
  try {
    const saveData = localStorage.getItem('sudokuSave');

    if (!saveData) {
      soundManager.error();
      alert('No saved game found! 🔍');
      return;
    }

    const data = JSON.parse(saveData);

    // Stop current timer
    if (gameState.timerInterval) {
      clearInterval(gameState.timerInterval);
    }

    // Restore game state
    gameState.board = data.board;
    gameState.solution = data.solution;
    gameState.initialBoard = data.initialBoard;
    gameState.difficulty = data.difficulty;
    gameState.mistakes = data.mistakes;
    gameState.selectedCell = null;
    gameState.history = [];

    // Restore notes (convert arrays back to Sets)
    gameState.notes = data.notes.map(row =>
      row.map(noteArray => new Set(noteArray))
    );

    // Update difficulty button
    document.querySelectorAll('.difficulty-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.difficulty === data.difficulty);
    });

    // Restore timer with elapsed time
    gameState.startTime = Date.now() - (data.elapsedTime * 1000);
    gameState.timerInterval = setInterval(updateTimer, 1000);

    // Render board
    renderBoard();
    updateStats();
    updateTimer();

    soundManager.numberPlace();

    const savedDate = new Date(data.savedAt);
    const timeAgo = getTimeAgo(savedDate);
    alert(`Game loaded successfully! 📂\nSaved ${timeAgo}`);

  } catch (error) {
    soundManager.error();
    alert('Failed to load game. Save file may be corrupted.');
    console.error('Load error:', error);
  }
}

function getTimeAgo(date) {
  const seconds = Math.floor((new Date() - date) / 1000);

  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)} minutes ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hours ago`;
  return `${Math.floor(seconds / 86400)} days ago`;
}


// ========================================
// Rendering
// ========================================

function renderBoard() {
  const cells = document.querySelectorAll('.sudoku-cell');

  cells.forEach((cell, index) => {
    const row = Math.floor(index / 9);
    const col = index % 9;
    const value = gameState.board[row][col];
    const isGiven = gameState.initialBoard[row][col] !== 0;
    const isSelected = gameState.selectedCell &&
      gameState.selectedCell.row === row &&
      gameState.selectedCell.col === col;

    // Clear classes
    cell.className = 'sudoku-cell';

    // Add classes
    if (isGiven) cell.classList.add('given');
    if (isSelected) cell.classList.add('selected');

    // Highlight related cells
    if (gameState.selectedCell) {
      const { row: selRow, col: selCol } = gameState.selectedCell;
      const boxRow = Math.floor(selRow / 3);
      const boxCol = Math.floor(selCol / 3);
      const cellBoxRow = Math.floor(row / 3);
      const cellBoxCol = Math.floor(col / 3);

      if (row === selRow || col === selCol ||
        (boxRow === cellBoxRow && boxCol === cellBoxCol)) {
        cell.classList.add('related');
      }
    }

    // Set content
    if (value !== 0) {
      cell.textContent = value;
      cell.innerHTML = value;
    } else if (gameState.notes[row][col].size > 0) {
      // Show notes
      const notesDiv = document.createElement('div');
      notesDiv.className = 'notes';
      for (let i = 1; i <= 9; i++) {
        const span = document.createElement('span');
        span.textContent = gameState.notes[row][col].has(i) ? i : '';
        notesDiv.appendChild(span);
      }
      cell.textContent = '';
      cell.appendChild(notesDiv);
    } else {
      cell.textContent = '';
      cell.innerHTML = '';
    }
  });

  // Highlight selected number
  updateNumberPad();
}

function updateNumberPad() {
  const buttons = document.querySelectorAll('.number-btn');
  buttons.forEach(btn => {
    btn.classList.remove('highlighted');

    if (gameState.selectedCell) {
      const { row, col } = gameState.selectedCell;
      const value = gameState.board[row][col];

      if (value !== 0 && parseInt(btn.dataset.number) === value) {
        btn.classList.add('highlighted');
      }
    }
  });
}

function updateStats() {
  document.getElementById('mistakes').textContent = gameState.mistakes;
}

function updateTimer() {
  const elapsed = Math.floor((Date.now() - gameState.startTime) / 1000);
  const minutes = Math.floor(elapsed / 60);
  const seconds = elapsed % 60;
  document.getElementById('timer').textContent =
    `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

// ========================================
// Victory
// ========================================

function showVictory() {
  clearInterval(gameState.timerInterval);
  soundManager.victory();

  const elapsed = Math.floor((Date.now() - gameState.startTime) / 1000);
  const minutes = Math.floor(elapsed / 60);
  const seconds = elapsed % 60;

  document.getElementById('victoryTime').textContent =
    `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  document.getElementById('victoryMistakes').textContent = gameState.mistakes;

  document.getElementById('victoryModal').classList.add('active');

  // Confetti
  createConfetti();
}

function createConfetti() {
  const colors = ['#667eea', '#764ba2', '#f5576c', '#4facfe', '#00f2fe'];

  for (let i = 0; i < 50; i++) {
    setTimeout(() => {
      const confetti = document.createElement('div');
      confetti.className = 'confetti';
      confetti.style.left = Math.random() * 100 + 'vw';
      confetti.style.background = colors[Math.floor(Math.random() * colors.length)];
      confetti.style.animationDuration = (Math.random() * 2 + 2) + 's';
      document.body.appendChild(confetti);

      setTimeout(() => confetti.remove(), 3000);
    }, i * 30);
  }
}

// ========================================
// Event Listeners
// ========================================

function setupEventListeners() {
  // Difficulty buttons
  document.querySelectorAll('.difficulty-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.difficulty-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      gameState.difficulty = btn.dataset.difficulty;
      newGame();
    });
  });

  // Number pad
  document.querySelectorAll('.number-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const num = parseInt(btn.dataset.number);
      placeNumber(num);
    });
  });

  // Control buttons
  document.getElementById('newGameBtn').addEventListener('click', newGame);
  document.getElementById('checkBtn').addEventListener('click', checkSolution);
  document.getElementById('hintBtn').addEventListener('click', getHint);
  document.getElementById('undoBtn').addEventListener('click', undo);
  document.getElementById('saveBtn').addEventListener('click', saveGame);
  document.getElementById('loadBtn').addEventListener('click', loadGame);
  document.getElementById('clearBtn').addEventListener('click', clearCell);

  // Help modal
  document.getElementById('helpBtn').addEventListener('click', () => {
    document.getElementById('helpModal').classList.add('active');
  });

  document.getElementById('closeHelpBtn').addEventListener('click', () => {
    document.getElementById('helpModal').classList.remove('active');
  });

  document.getElementById('helpModal').addEventListener('click', (e) => {
    if (e.target.id === 'helpModal') {
      document.getElementById('helpModal').classList.remove('active');
    }
  });

  // Victory modal
  document.getElementById('playAgainBtn').addEventListener('click', () => {
    document.getElementById('victoryModal').classList.remove('active');
    newGame();
  });

  // Settings toggles
  document.getElementById('soundToggle').addEventListener('click', function () {
    this.classList.toggle('active');
    gameState.soundEnabled = this.classList.contains('active');
    soundManager.enabled = gameState.soundEnabled;

    if (gameState.soundEnabled) {
      soundManager.init();
      soundManager.numberPlace();
    }
  });

  document.getElementById('themeToggle').addEventListener('click', function () {
    this.classList.toggle('active');
    gameState.darkMode = this.classList.contains('active');
    document.body.classList.toggle('light-mode', !gameState.darkMode);
  });

  document.getElementById('notesToggle').addEventListener('click', function () {
    this.classList.toggle('active');
    gameState.notesMode = this.classList.contains('active');
  });

  // Keyboard controls
  document.addEventListener('keydown', (e) => {
    if (!gameState.selectedCell) return;

    const key = e.key;

    // Numbers
    if (key >= '1' && key <= '9') {
      placeNumber(parseInt(key));
    }

    // Delete/Backspace
    if (key === 'Delete' || key === 'Backspace') {
      e.preventDefault();
      clearCell();
    }

    // Arrow keys
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key)) {
      e.preventDefault();
      navigateCell(key);
    }

    // Notes mode toggle
    if (key.toLowerCase() === 'n') {
      document.getElementById('notesToggle').click();
    }
  });
}

function navigateCell(direction) {
  if (!gameState.selectedCell) return;

  let { row, col } = gameState.selectedCell;

  switch (direction) {
    case 'ArrowUp':
      row = Math.max(0, row - 1);
      break;
    case 'ArrowDown':
      row = Math.min(8, row + 1);
      break;
    case 'ArrowLeft':
      col = Math.max(0, col - 1);
      break;
    case 'ArrowRight':
      col = Math.min(8, col + 1);
      break;
  }

  const index = row * 9 + col;
  selectCell(index);
}

// ========================================
// Initialize on load
// ========================================

document.addEventListener('DOMContentLoaded', () => {
  initGame();

  // Initialize sound on first user interaction
  document.addEventListener('click', () => {
    soundManager.init();
  }, { once: true });
});
