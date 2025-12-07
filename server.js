const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

const PORT = process.env.PORT || 3000;

// Serve static files
app.use(express.static('public'));

// Game state
const gameState = {
  players: {},
  ships: {},
  currentTurn: null,
  turnOrder: [],
  phase: 'setup', // setup, movement, combat, end
  gridSize: { width: 20, height: 15 }
};

// Ship templates
const shipTemplates = {
  constitution: {
    name: 'Constitution Class',
    hull: 20,
    shields: { forward: 10, aft: 8, port: 8, starboard: 8 },
    speed: 8,
    weapons: {
      phasers: { range: 5, damage: 3 },
      photonTorpedoes: { range: 8, damage: 6, count: 4 }
    }
  },
  klingon: {
    name: 'D7 Battle Cruiser',
    hull: 18,
    shields: { forward: 9, aft: 7, port: 7, starboard: 7 },
    speed: 9,
    weapons: {
      disruptors: { range: 4, damage: 3 },
      photonTorpedoes: { range: 8, damage: 5, count: 3 }
    }
  },
  romulan: {
    name: 'Bird of Prey',
    hull: 15,
    shields: { forward: 8, aft: 6, port: 6, starboard: 6 },
    speed: 10,
    weapons: {
      plasmaWeapon: { range: 6, damage: 8, count: 2 },
      disruptors: { range: 4, damage: 2 }
    }
  }
};

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log('New player connected:', socket.id);

  // Player joins game
  socket.on('joinGame', (data) => {
    const { playerName, shipType } = data;

    if (!gameState.players[socket.id]) {
      // Create player
      gameState.players[socket.id] = {
        id: socket.id,
        name: playerName,
        ready: false
      };

      // Create ship
      const template = shipTemplates[shipType] || shipTemplates.constitution;
      gameState.ships[socket.id] = {
        id: socket.id,
        playerId: socket.id,
        playerName: playerName,
        type: shipType,
        ...JSON.parse(JSON.stringify(template)), // Deep copy
        position: { x: Math.floor(Math.random() * 10), y: Math.floor(Math.random() * 10) },
        heading: 0, // 0 = North, 1 = NE, 2 = SE, 3 = S, 4 = SW, 5 = NW
        currentHull: template.hull,
        currentShields: { ...template.shields },
        movementPoints: template.speed,
        torpedoesRemaining: template.weapons.photonTorpedoes?.count || template.weapons.plasmaWeapon?.count || 0
      };

      console.log(`${playerName} joined as ${template.name}`);
    }

    // Send current game state to the new player
    socket.emit('gameState', gameState);

    // Notify all players
    io.emit('playerJoined', {
      playerId: socket.id,
      playerName: playerName,
      shipType: shipType
    });

    // Broadcast updated game state
    io.emit('gameState', gameState);
  });

  // Player ready
  socket.on('playerReady', () => {
    if (gameState.players[socket.id]) {
      gameState.players[socket.id].ready = true;
      io.emit('gameState', gameState);

      // Check if all players are ready
      const allReady = Object.values(gameState.players).every(p => p.ready);
      if (allReady && Object.keys(gameState.players).length >= 1) {
        startGame();
      }
    }
  });

  // Move ship
  socket.on('moveShip', (data) => {
    const { x, y, heading } = data;
    const ship = gameState.ships[socket.id];

    if (ship && gameState.currentTurn === socket.id) {
      const distance = Math.abs(ship.position.x - x) + Math.abs(ship.position.y - y);

      if (distance <= ship.movementPoints) {
        ship.position = { x, y };
        if (heading !== undefined) {
          ship.heading = heading;
        }
        ship.movementPoints -= distance;

        io.emit('gameState', gameState);
        io.emit('shipMoved', {
          shipId: socket.id,
          position: ship.position,
          heading: ship.heading
        });
      }
    }
  });

  // Fire weapon
  socket.on('fireWeapon', (data) => {
    const { targetId, weaponType } = data;
    const attacker = gameState.ships[socket.id];
    const target = gameState.ships[targetId];

    if (attacker && target && gameState.currentTurn === socket.id) {
      const result = resolveAttack(attacker, target, weaponType);

      io.emit('weaponFired', {
        attackerId: socket.id,
        targetId: targetId,
        weaponType: weaponType,
        result: result
      });

      io.emit('gameState', gameState);
    }
  });

  // End turn
  socket.on('endTurn', () => {
    if (gameState.currentTurn === socket.id) {
      nextTurn();
    }
  });

  // Player disconnects
  socket.on('disconnect', () => {
    console.log('Player disconnected:', socket.id);

    if (gameState.players[socket.id]) {
      const playerName = gameState.players[socket.id].name;
      delete gameState.players[socket.id];
      delete gameState.ships[socket.id];

      io.emit('playerLeft', {
        playerId: socket.id,
        playerName: playerName
      });

      io.emit('gameState', gameState);
    }
  });
});

function startGame() {
  gameState.phase = 'movement';
  gameState.turnOrder = Object.keys(gameState.players);
  gameState.currentTurn = gameState.turnOrder[0];

  // Reset movement points
  Object.values(gameState.ships).forEach(ship => {
    ship.movementPoints = ship.speed;
  });

  io.emit('gameStarted', gameState);
  io.emit('gameState', gameState);
}

function nextTurn() {
  const currentIndex = gameState.turnOrder.indexOf(gameState.currentTurn);
  const nextIndex = (currentIndex + 1) % gameState.turnOrder.length;

  if (nextIndex === 0) {
    // New round
    gameState.phase = 'movement';
    Object.values(gameState.ships).forEach(ship => {
      ship.movementPoints = ship.speed;
    });
  }

  gameState.currentTurn = gameState.turnOrder[nextIndex];

  io.emit('turnChanged', {
    currentTurn: gameState.currentTurn,
    playerName: gameState.players[gameState.currentTurn]?.name
  });

  io.emit('gameState', gameState);
}

function resolveAttack(attacker, target, weaponType) {
  const distance = Math.sqrt(
    Math.pow(attacker.position.x - target.position.x, 2) +
    Math.pow(attacker.position.y - target.position.y, 2)
  );

  let damage = 0;
  let weapon = null;

  switch (weaponType) {
    case 'phasers':
      weapon = attacker.weapons.phasers;
      if (distance <= weapon.range) {
        damage = weapon.damage;
      }
      break;
    case 'photonTorpedoes':
    case 'plasmaWeapon':
      weapon = attacker.weapons.photonTorpedoes || attacker.weapons.plasmaWeapon;
      if (weapon && attacker.torpedoesRemaining > 0 && distance <= weapon.range) {
        damage = weapon.damage;
        attacker.torpedoesRemaining--;
      }
      break;
    case 'disruptors':
      weapon = attacker.weapons.disruptors;
      if (distance <= weapon.range) {
        damage = weapon.damage;
      }
      break;
  }

  if (damage > 0) {
    // Simple shield/hull damage system
    const facing = calculateFacing(attacker, target);
    const shieldDamage = Math.min(damage, target.currentShields[facing]);
    target.currentShields[facing] -= shieldDamage;

    const hullDamage = damage - shieldDamage;
    target.currentHull -= hullDamage;

    return {
      hit: true,
      damage: damage,
      shieldDamage: shieldDamage,
      hullDamage: hullDamage,
      facing: facing
    };
  }

  return { hit: false, reason: 'Out of range or no ammunition' };
}

function calculateFacing(attacker, target) {
  const dx = attacker.position.x - target.position.x;
  const dy = attacker.position.y - target.position.y;
  const angle = Math.atan2(dy, dx) * 180 / Math.PI;

  // Simplified facing calculation
  if (angle >= -45 && angle < 45) return 'starboard';
  if (angle >= 45 && angle < 135) return 'forward';
  if (angle >= 135 || angle < -135) return 'port';
  return 'aft';
}

server.listen(PORT, () => {
  console.log(`Starfleet Battles server running on port ${PORT}`);
});
