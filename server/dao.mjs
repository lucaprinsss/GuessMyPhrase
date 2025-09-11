import sqlite from 'sqlite3';
//import crypto from 'crypto';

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
        
        //crypto.scrypt(password, row.salt, 32, function(err, hashedPassword) {
        //  if (err) reject(err);
        //  if(!crypto.timingSafeEqual(Buffer.from(row.password, 'hex'), hashedPassword))
        //    resolve(false);
        //  else
            resolve(user);
        //});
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

