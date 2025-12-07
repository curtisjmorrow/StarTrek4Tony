// Game client
const socket = io();

// DOM elements
const loginScreen = document.getElementById('loginScreen');
const gameScreen = document.getElementById('gameScreen');
const playerNameInput = document.getElementById('playerName');
const joinButton = document.getElementById('joinButton');
const shipOptions = document.querySelectorAll('.ship-option');
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Game state
let gameState = null;
let myPlayerId = null;
let selectedShipType = 'constitution';
let selectedTarget = null;

// Canvas setup
const GRID_SIZE = 40;
const GRID_WIDTH = 20;
const GRID_HEIGHT = 15;
canvas.width = GRID_WIDTH * GRID_SIZE;
canvas.height = GRID_HEIGHT * GRID_SIZE;

// Ship selection
shipOptions.forEach(option => {
    option.addEventListener('click', () => {
        shipOptions.forEach(opt => opt.classList.remove('selected'));
        option.classList.add('selected');
        selectedShipType = option.dataset.ship;
    });
});

// Set default selection
shipOptions[0].classList.add('selected');

// Join game
joinButton.addEventListener('click', () => {
    const playerName = playerNameInput.value.trim();

    if (playerName.length === 0) {
        alert('Please enter your commander name');
        return;
    }

    myPlayerId = socket.id;

    socket.emit('joinGame', {
        playerName: playerName,
        shipType: selectedShipType
    });

    loginScreen.classList.remove('active');
    gameScreen.classList.add('active');

    document.getElementById('currentPlayer').textContent = playerName;
});

// Ready button
document.getElementById('readyBtn').addEventListener('click', () => {
    socket.emit('playerReady');
    document.getElementById('readyBtn').style.display = 'none';
    document.getElementById('endTurnBtn').style.display = 'block';
    addCombatLog('You are ready for battle!');
});

// End turn button
document.getElementById('endTurnBtn').addEventListener('click', () => {
    socket.emit('endTurn');
    addCombatLog('Turn ended');
});

// Canvas click - movement or targeting
canvas.addEventListener('click', (e) => {
    if (!gameState || !gameState.ships[myPlayerId]) return;

    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - rect.left) / GRID_SIZE);
    const y = Math.floor((e.clientY - rect.top) / GRID_SIZE);

    // Check if clicking on a ship
    let clickedShip = null;
    for (const [id, ship] of Object.entries(gameState.ships)) {
        if (ship.position.x === x && ship.position.y === y) {
            clickedShip = { id, ship };
            break;
        }
    }

    if (clickedShip && clickedShip.id !== myPlayerId) {
        // Target enemy ship
        selectedTarget = clickedShip.id;
        document.getElementById('currentTarget').textContent = clickedShip.ship.playerName;
        addCombatLog(`Targeting ${clickedShip.ship.playerName}`);
    } else if (gameState.currentTurn === myPlayerId) {
        // Move own ship
        socket.emit('moveShip', { x, y });
    }
});

// Weapon buttons
document.getElementById('phasersBtn').addEventListener('click', () => {
    fireWeapon('phasers');
});

document.getElementById('torpedoesBtn').addEventListener('click', () => {
    const myShip = gameState?.ships[myPlayerId];
    const weaponType = myShip?.type === 'romulan' ? 'plasmaWeapon' : 'photonTorpedoes';
    fireWeapon(weaponType);
});

document.getElementById('disruptorsBtn').addEventListener('click', () => {
    fireWeapon('disruptors');
});

function fireWeapon(weaponType) {
    if (!selectedTarget) {
        addCombatLog('No target selected!');
        return;
    }

    if (gameState.currentTurn !== myPlayerId) {
        addCombatLog('Not your turn!');
        return;
    }

    socket.emit('fireWeapon', {
        targetId: selectedTarget,
        weaponType: weaponType
    });
}

// Socket event handlers
socket.on('gameState', (state) => {
    gameState = state;
    updateUI();
    drawGame();
});

socket.on('playerJoined', (data) => {
    addCombatLog(`${data.playerName} has entered the battle`);
});

socket.on('playerLeft', (data) => {
    addCombatLog(`${data.playerName} has left the battle`);
});

socket.on('gameStarted', () => {
    addCombatLog('Battle has begun!');
});

socket.on('shipMoved', (data) => {
    if (data.shipId !== myPlayerId) {
        const ship = gameState.ships[data.shipId];
        addCombatLog(`${ship.playerName} moved to (${data.position.x}, ${data.position.y})`);
    }
});

socket.on('weaponFired', (data) => {
    const attacker = gameState.ships[data.attackerId];
    const target = gameState.ships[data.targetId];

    if (data.result.hit) {
        addCombatLog(
            `${attacker.playerName} hit ${target.playerName} with ${data.weaponType}! ` +
            `Damage: ${data.result.damage} (Shield: ${data.result.shieldDamage}, Hull: ${data.result.hullDamage})`,
            'hit'
        );
    } else {
        addCombatLog(
            `${attacker.playerName}'s ${data.weaponType} missed ${target.playerName}. ${data.result.reason}`,
            'miss'
        );
    }
});

socket.on('turnChanged', (data) => {
    addCombatLog(`${data.playerName}'s turn`);
});

// UI update functions
function updateUI() {
    if (!gameState) return;

    const myShip = gameState.ships[myPlayerId];
    if (!myShip) return;

    // Update ship status
    updateStatusBar('hull', myShip.currentHull, myShip.hull);
    updateStatusBar('shieldF', myShip.currentShields.forward, myShip.shields.forward);
    updateStatusBar('shieldA', myShip.currentShields.aft, myShip.shields.aft);

    // Update movement points
    document.getElementById('movementPoints').textContent = myShip.movementPoints || 0;

    // Update torpedo count
    document.getElementById('torpedoCount').textContent = `(${myShip.torpedoesRemaining || 0})`;

    // Show/hide weapon buttons based on ship type
    if (myShip.weapons.disruptors) {
        document.getElementById('disruptorsBtn').style.display = 'block';
    }

    // Update turn indicator
    const turnIndicator = document.getElementById('turnIndicator');
    if (gameState.currentTurn === myPlayerId) {
        turnIndicator.textContent = 'YOUR TURN';
        turnIndicator.classList.add('your-turn');
    } else if (gameState.currentTurn) {
        const currentPlayer = gameState.players[gameState.currentTurn];
        turnIndicator.textContent = `${currentPlayer?.name || 'Unknown'}'s Turn`;
        turnIndicator.classList.remove('your-turn');
    } else {
        turnIndicator.textContent = 'Waiting for players...';
        turnIndicator.classList.remove('your-turn');
    }

    // Update players list
    updatePlayersList();
}

function updateStatusBar(type, current, max) {
    const barFill = document.getElementById(`${type}Bar`);
    const text = document.getElementById(`${type}Text`);

    const percentage = (current / max) * 100;
    barFill.style.width = `${percentage}%`;
    text.textContent = `${current}/${max}`;

    // Color coding
    if (percentage > 66) {
        barFill.style.background = 'linear-gradient(90deg, #0f0, #0a0)';
    } else if (percentage > 33) {
        barFill.style.background = 'linear-gradient(90deg, #ff0, #cc0)';
    } else {
        barFill.style.background = 'linear-gradient(90deg, #f00, #a00)';
    }
}

function updatePlayersList() {
    const playersList = document.getElementById('playersList');
    playersList.innerHTML = '';

    for (const [id, player] of Object.entries(gameState.players)) {
        const chip = document.createElement('div');
        chip.className = 'player-chip';
        if (player.ready) chip.classList.add('ready');
        chip.textContent = player.name;
        playersList.appendChild(chip);
    }
}

function addCombatLog(message, type = '') {
    const log = document.getElementById('combatLog');
    const entry = document.createElement('div');
    entry.className = type;
    entry.textContent = `> ${message}`;
    log.appendChild(entry);
    log.scrollTop = log.scrollHeight;
}

// Drawing functions
function drawGame() {
    if (!gameState) return;

    // Clear canvas
    ctx.fillStyle = 'rgba(0, 0, 30, 0.3)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw grid
    drawGrid();

    // Draw ships
    for (const [id, ship] of Object.entries(gameState.ships)) {
        drawShip(ship, id === myPlayerId);
    }

    // Draw targeting line
    if (selectedTarget && gameState.ships[myPlayerId] && gameState.ships[selectedTarget]) {
        drawTargetingLine(
            gameState.ships[myPlayerId].position,
            gameState.ships[selectedTarget].position
        );
    }
}

function drawGrid() {
    ctx.strokeStyle = 'rgba(0, 255, 255, 0.2)';
    ctx.lineWidth = 1;

    // Vertical lines
    for (let x = 0; x <= GRID_WIDTH; x++) {
        ctx.beginPath();
        ctx.moveTo(x * GRID_SIZE, 0);
        ctx.lineTo(x * GRID_SIZE, canvas.height);
        ctx.stroke();
    }

    // Horizontal lines
    for (let y = 0; y <= GRID_HEIGHT; y++) {
        ctx.beginPath();
        ctx.moveTo(0, y * GRID_SIZE);
        ctx.lineTo(canvas.width, y * GRID_SIZE);
        ctx.stroke();
    }

    // Grid coordinates
    ctx.fillStyle = 'rgba(0, 255, 255, 0.4)';
    ctx.font = '10px Courier New';
    for (let x = 0; x < GRID_WIDTH; x++) {
        ctx.fillText(x, x * GRID_SIZE + 5, 12);
    }
    for (let y = 0; y < GRID_HEIGHT; y++) {
        ctx.fillText(y, 5, y * GRID_SIZE + 15);
    }
}

function drawShip(ship, isPlayer) {
    const x = ship.position.x * GRID_SIZE + GRID_SIZE / 2;
    const y = ship.position.y * GRID_SIZE + GRID_SIZE / 2;
    const size = 15;

    // Ship color based on type and ownership
    let color;
    if (isPlayer) {
        color = '#00ff00';
    } else if (ship.type === 'klingon') {
        color = '#ff0000';
    } else if (ship.type === 'romulan') {
        color = '#ffaa00';
    } else {
        color = '#0088ff';
    }

    // Draw ship hull
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((ship.heading * 60) * Math.PI / 180);

    // Ship shape (triangle pointing up)
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(-size * 0.7, size * 0.7);
    ctx.lineTo(size * 0.7, size * 0.7);
    ctx.closePath();

    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = isPlayer ? '#fff' : color;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();

    // Draw ship name
    ctx.fillStyle = color;
    ctx.font = '11px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText(ship.playerName, x, y + size + 15);

    // Draw health bar
    const barWidth = 30;
    const barHeight = 4;
    const barX = x - barWidth / 2;
    const barY = y + size + 20;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(barX, barY, barWidth, barHeight);

    const healthPercent = ship.currentHull / ship.hull;
    ctx.fillStyle = healthPercent > 0.5 ? '#0f0' : healthPercent > 0.25 ? '#ff0' : '#f00';
    ctx.fillRect(barX, barY, barWidth * healthPercent, barHeight);

    // Highlight if selected target
    if (selectedTarget === ship.id) {
        ctx.strokeStyle = '#ff0';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, y, size + 5, 0, Math.PI * 2);
        ctx.stroke();
    }
}

function drawTargetingLine(from, to) {
    const x1 = from.x * GRID_SIZE + GRID_SIZE / 2;
    const y1 = from.y * GRID_SIZE + GRID_SIZE / 2;
    const x2 = to.x * GRID_SIZE + GRID_SIZE / 2;
    const y2 = to.y * GRID_SIZE + GRID_SIZE / 2;

    ctx.strokeStyle = 'rgba(255, 0, 0, 0.5)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw distance
    const distance = Math.sqrt(Math.pow(to.x - from.x, 2) + Math.pow(to.y - from.y, 2));
    ctx.fillStyle = '#f00';
    ctx.font = '12px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText(`Range: ${distance.toFixed(1)}`, (x1 + x2) / 2, (y1 + y2) / 2 - 5);
}

// Animation loop
function animate() {
    drawGame();
    requestAnimationFrame(animate);
}

animate();
