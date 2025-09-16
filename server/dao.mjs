import sqlite from 'sqlite3';
import crypto from 'crypto';

//open the database
const db = new sqlite.Database('db.sqlite', (err) => {
  if (err) throw err;
});

//get user by email and password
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
        
        //verify password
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

//get user by id
export const getUserById = (id) => {
  return new Promise((resolve, reject) => {
    const sql = 'SELECT * FROM users WHERE id = ?';
    db.get(sql, [id], (err, row) => {
      if (err) { 
        reject(err); 
      }
      else if (row === undefined) { 
        resolve(false);
      }
      else {
        const user = {id: row.id, email: row.email, name: row.name, coins: row.coins};
        resolve(user);
      }
    });
  });
};

//get user coins by email
export const getUserCoinsByEmail = (email) => {
  return new Promise((resolve, reject) => {
    const sql = 'SELECT coins FROM users WHERE email = ?';
    db.get(sql, [email], (err, row) => {
      if (err) { 
        reject(err); 
      }
      else if (row === undefined) { 
        resolve(false);
      }
      else {
        const coins = row.coins;
        resolve(coins);
      }
    });
  });
};

//update user coins by email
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

//get phrase by id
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

//increment the number of games played by the logged-in user
export const incrementGamePlayed = (email) => {
  return new Promise((resolve, reject) => {
    const updateSessionId = `game_${email}_${Date.now()}`;
    
    //check if we have recently incremented the game number for this user, to handle re-rendering issues
    if (global.recentGameIncrements && global.recentGameIncrements[email]) {
      const lastIncrement = global.recentGameIncrements[email];
      const now = Date.now();
      if (now - lastIncrement < 2000) {
        resolve(true);
        return;
      }
    }
    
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
      
      const currentGamesPlayed = row.gamePlayed || 0;
      const newGamesPlayed = currentGamesPlayed + 1;
      
      const sqlUpdate = 'UPDATE users SET gamePlayed = ? WHERE email = ?';
      db.run(sqlUpdate, [newGamesPlayed, email], function(err) {
        if (err) {
          reject(err);
        } else {
          if (!global.recentGameIncrements) global.recentGameIncrements = {};
          global.recentGameIncrements[email] = Date.now();
          
          resolve(true);
        }
      });
    });
  });
};

