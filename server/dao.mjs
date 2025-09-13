import sqlite from 'sqlite3';
import crypto from 'crypto';

//apertura connessione al database
const db = new sqlite.Database('db.sqlite', (err) => {
  if (err) throw err;
});

export const getUser = (email, password) => {
  return new Promise((resolve, reject) => {
    const sql = 'SELECT * FROM users WHERE email = ?';
    db.get(sql, [email], (err, row) => {
      if (err) { 
        reject(err); 
      }
      else if (row === undefined) { 
        resolve(false); 
      }
      else {
        const user = {id: row.id, email: row.email, name: row.name, coins: row.coins};
        
        // Verifica della password usando hash e salt
        crypto.scrypt(password, row.salt, 32, function(err, hashedPassword) {
          if (err) reject(err);
          
          try {
            if(!crypto.timingSafeEqual(Buffer.from(row.hash, 'hex'), hashedPassword))
              resolve(false);
            else
              resolve(user);
          } catch (error) {
            resolve(false);
          }
        });
      }
    });
  });
};

export const getUserById = (id) => {
  return new Promise((resolve, reject) => {
    const sql = 'SELECT * FROM users WHERE id = ?';
    db.get(sql, [id], (err, row) => {
      if (err) { 
        reject(err); 
      }
      else if (row === undefined) { 
        resolve(false);     //resolve({error: 'User not found!'}); 
      }
      else {
        const user = {id: row.id, email: row.email, name: row.name, coins: row.coins};
        resolve(user);
      }
    });
  });
};

export const getUserCoinsByEmail = (email) => {
  return new Promise((resolve, reject) => {
    const sql = 'SELECT coins FROM users WHERE email = ?';
    db.get(sql, [email], (err, row) => {
      if (err) { 
        reject(err); 
      }
      else if (row === undefined) { 
        resolve(false);     //resolve({error: 'User not found!'}); 
      }
      else {
        const coins = row.coins;
        resolve(coins);
      }
    });
  });
};

export const updateUserCoins = (email, newCoins) => {
  return new Promise((resolve, reject) => {
    const sql = 'UPDATE users SET coins = ? WHERE email = ?'
    db.run(sql, [newCoins, email], function (err) {
      if (err) { 
        reject(err); 
      }
      else {
        resolve(true);
      }
    });
  });
};


export const getPhrase = (id) => {
  return new Promise((resolve, reject) => {
    const sql = 'SELECT * FROM phrases WHERE id = ?';
    db.get(sql, [id], (err, row) => {
      if (err) {
        reject(err);
      }
      else if (row === undefined) {
        resolve(false);
      }
      else {
        const phrase = {id: row.id, text: row.text};
        resolve(phrase);
      }
    });
  });
};

export const incrementGamePlayed = (email) => {
  return new Promise((resolve, reject) => {
    // Create a unique session ID for this update to avoid duplicate increments
    const updateSessionId = `game_${email}_${Date.now()}`;
    
    // Check if we've recently incremented this user's game count (within the last 2 seconds)
    // This prevents double increments from React's StrictMode
    if (global.recentGameIncrements && global.recentGameIncrements[email]) {
      const lastIncrement = global.recentGameIncrements[email];
      const now = Date.now();
      if (now - lastIncrement < 2000) { // 2 seconds
        // Skip this increment as it's likely a duplicate
        resolve(true);
        return;
      }
    }
    
    // First get the current value
    const sqlGet = 'SELECT gamePlayed FROM users WHERE email = ?';
    db.get(sqlGet, [email], (err, row) => {
      if (err) {
        reject(err);
        return;
      }
      if (row === undefined) {
        resolve(false);
        return;
      }
      
      // Increment the current value
      const currentGamesPlayed = row.gamePlayed || 0;
      const newGamesPlayed = currentGamesPlayed + 1;
      
      // Update with the new value
      const sqlUpdate = 'UPDATE users SET gamePlayed = ? WHERE email = ?';
      db.run(sqlUpdate, [newGamesPlayed, email], function(err) {
        if (err) {
          reject(err);
        } else {
          // Store the fact that we've just incremented this user's game count
          if (!global.recentGameIncrements) global.recentGameIncrements = {};
          global.recentGameIncrements[email] = Date.now();
          
          resolve(true);
        }
      });
    });
  });
};

