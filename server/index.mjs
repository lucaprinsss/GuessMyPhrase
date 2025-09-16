import express from 'express';
import morgan from 'morgan';
import cors from 'cors';
import dayjs from 'dayjs';
import passport from 'passport';
import LocalStrategy from 'passport-local';
import session from 'express-session';
import { getUser, getUserCoinsByEmail, updateUserCoins, getPhrase, incrementGamePlayed } from './dao.mjs';
import { letterCosts } from './costForLetters.mjs';


// init express
const app = new express();
const port = 3001;

// middleware
app.use(express.json());
app.use(morgan('dev'));
// set up and enable CORS
const corsOptions = {
  origin: 'http://localhost:5173',
  optionsSuccessStatus: 200,
  credentials: true
};
app.use(cors(corsOptions));

// Session configuration
app.use(session({
  secret: 'Your secret key',
  resave: true,  // Save session on each request
  saveUninitialized: true,  // Save empty sessions too
  cookie: {
    sameSite: 'lax',  // Important for security and consistency
    secure: false,    // In production with HTTPS should be true
    maxAge: 1000 * 60 * 60 * 24  // 24 hours
  }
}));

// Passport initialization
app.use(passport.initialize());
app.use(passport.session());

passport.use(new LocalStrategy(
  {
    usernameField: 'email',
    passwordField: 'password'
  },
  async function verify(email, password, cb) {
    try {
      const user = await getUser(email, password);
      if(!user)
        return cb(null, false, 'Wrong email or password');
        
      return cb(null, user);
    } catch (err) {
      return cb(err);
    }
}));

passport.serializeUser(function (user, cb) {
  cb(null, user);
});

passport.deserializeUser(function (user, cb) { // this user is id + email + name
  return cb(null, user);
  // if needed, we can do extra check here (e.g., double check that the user is still in the database, etc.)
});

//const isLoggedIn = (req, res, next) => {
//  if(req.isAuthenticated()) {
//    return next();
//  }
//  return res.status(401).json({error: 'Not authorized'});
//}

// function to create the phrase with guessed letters and underscores
const emptyPhrase = (phrase, guessedLetters) => {
  let result = '';
  phrase = phrase.toUpperCase();
  for (let char of phrase) {
    if (guessedLetters.includes(char)) {
      result += char;
    } else {
      if (char === ' ') {
        result += ' ';
      } else {
        result += '_';
      }
    }
  }
  return result;
};

// Funzione per controllare se il gioco precedente è terminato per un utente loggato
const isGameEndedForEmail = async (email) => {
  if (!activeGames.has(email)) return true;

  const game = activeGames.get(email);
  if (game.startingTime.isBefore(dayjs().subtract(1, 'minute'))) {
    // Deduct 20 coins for game expiration from in-memory tracking
    game.coins -= 20;
    if (game.coins < 0) game.coins = 0;
    
    // Update the database with final coin count
    await updateUserCoins(email, game.coins);
    
    activeGames.delete(email);
    return true;
  }
  return false;
};

// Funzione per controllare se il gioco precedente è terminato
const isGameEndedForSession = (sessionID) => {
  if (!activeGames.has(sessionID)) return true;

  const game = activeGames.get(sessionID);
  if (game.startingTime.isBefore(dayjs().subtract(1, 'minute'))) {
    activeGames.delete(sessionID);
    return true;
  }
  return false;
};

//Funzione per terminare una partita, aggiornando i coins per gli utenti loggati
const abandonGame = async (key) => {
  if (!activeGames.has(key)) return true;
  
  // Update the database with final coin count for authenticated users
  // The key will be an email for authenticated users
  const game = activeGames.get(key);
  if (game && game.coins !== undefined) {
    await updateUserCoins(key, game.coins);
  }
  
  activeGames.delete(key);
  return true;
};

let activeGames = new Map();


/* ROUTES */

//GET /api/game/new
app.get('/api/game/new', async (req, res) => {
  try {
    let phraseId;
    let gameKey;
    
    if (req.isAuthenticated()) {
      // Utente autenticato: frasi con ID 4 e 5 (in futuro da 4 a 23)
      await isGameEndedForEmail(req.user.email);
      const currentCoins = await getUserCoinsByEmail(req.user.email);
      if (currentCoins <= 0) {
        res.status(403).json({ error: 'Not enough coins to start a new game' });
        return;
      }
      phraseId = Math.floor(Math.random() * 2) + 4; // Genera 4 o 5
      gameKey = req.user.email; // Usa l'email come chiave
      
      // Increment the games played counter for authenticated users
      await incrementGamePlayed(req.user.email);
    } else {
      // Utente non autenticato: frasi con ID da 1 a 3
      phraseId = Math.floor(Math.random() * 3) + 1; // Genera 1, 2 o 3
      gameKey = req.sessionID; // Usa l'ID di sessione come chiave
    }
    
    const phrase = await getPhrase(phraseId);
    if (phrase.error || phrase === false) {
      res.status(500).json({ error: 'Internal server error' });
      return;
    } else {
      // Prima di aggiungere una nuova partita, rimuoviamo eventuali partite esistenti per la stessa chiave
      if (activeGames.has(gameKey)) {
        activeGames.delete(gameKey);
      }
      
      // Create new game object with initial state
      const gameObj = {
        solution: phrase.text,
        startingTime: dayjs(),
        guessedLetters: [],
        vowelsGuessed: false
      };
      
      // Add coins tracking for authenticated users
      if (req.isAuthenticated()) {
        const currentCoins = await getUserCoinsByEmail(req.user.email);
        gameObj.coins = currentCoins;
        gameObj.initialCoins = currentCoins; // Keep track of starting coins for comparison
      }
      
      activeGames.set(gameKey, gameObj);
      
      const text = emptyPhrase(phrase.text, []);
      res.json({ text });
    }
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

//POST /api/game/guess-letter
app.post('/api/game/guess-letter', async (req, res) => {
  try {  
    // Determina la chiave del gioco in base allo stato di autenticazione
    const gameKey = req.isAuthenticated() ? req.user.email : req.sessionID;
    
    const game = activeGames.get(gameKey);
    
    if (!game) {
      res.status(404).json({ error: 'Game not found. Start a new game.' });
      return;
    }

    if (req.isAuthenticated()) {
      if(await isGameEndedForEmail(req.user.email)) {
        res.status(400).json({ error: 'Game expired' });
        return;
      }
    } else {
      if(await isGameEndedForSession(req.sessionID)) {
        res.status(400).json({ error: 'Game expired' });
        return;
      }
    }

    const { letter } = req.body;

    if (!letter || letter.length !== 1 || !/[a-zA-Z]/.test(letter) || /[aeiouAEIOU]/.test(letter)) {
      res.status(400).json({ error: 'Invalid letter' });
      return;
    }

    // Define upperLetter before using it
    const upperLetter = letter.toUpperCase();

    // Handle authenticated users with in-memory coin tracking
    if (req.isAuthenticated()) {
      // Check if the letter is in the solution
      const letterInSolution = game.solution.includes(upperLetter);
      const letterCost = letterCosts.get(upperLetter) || 0;
      
      // Calculate cost (double if incorrect)
      const costToDeduct = letterInSolution ? letterCost : (2 * letterCost);
      
      // Check if user has enough coins
      if (game.coins < letterCost) {
        res.status(403).json({ error: 'Not enough coins' });
        return;
      }
      
      // Update coins in game state
      game.coins -= costToDeduct;
      if (game.coins < 0) game.coins = 0;
      
      // Update game state
      game.guessedLetters.push(upperLetter);
      const text = emptyPhrase(game.solution, game.guessedLetters);
      
      // Return updated state to client
      res.json({ 
        text, 
        coins: game.coins, 
        correct: letterInSolution 
      });
      return;
    }

    // If user is not authenticated
    game.guessedLetters.push(upperLetter);
    const text = emptyPhrase(game.solution, game.guessedLetters);
    // Include the correct flag for non-authenticated users too
    const correct = game.solution.includes(upperLetter);
    res.json({ text, correct });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

//POST /api/game/guess-vowel
app.post('/api/game/guess-vowel', async (req, res) => {
  try {
    // Determina la chiave del gioco in base allo stato di autenticazione
    const gameKey = req.isAuthenticated() ? req.user.email : req.sessionID;
    
    const game = activeGames.get(gameKey);
    
    if (!game) {
      res.status(404).json({ error: 'Game not found. Start a new game.' });
      return;
    }    if (req.isAuthenticated()) {
      if(await isGameEndedForEmail(req.user.email)) {
        res.status(400).json({ error: 'Game expired' });
        return;
      }
    } else {
      if(await isGameEndedForSession(req.sessionID)) {
        res.status(400).json({ error: 'Game expired' });
        return;
      }
    }
    
    if(game.vowelsGuessed) {
      res.status(400).json({ error: 'Vowel already guessed' });
      return;
    }

    const { vowel } = req.body;

    if (!vowel || vowel.length !== 1 || !/[aeiouAEIOU]/.test(vowel)) {
      res.status(400).json({ error: 'Invalid vowel' });
      return;
    }
    
    // Definisci upperVowel prima di usarlo
    const upperVowel = vowel.toUpperCase();

    if(req.isAuthenticated()) {
      // Controlla se l'utente ha abbastanza monete
      const vowelCost = 10;
      
      if (game.coins < vowelCost) {
        res.status(403).json({ error: 'Not enough coins' });
        return;
      }
      
      // Update coins in game state
      game.coins -= vowelCost;
      if (game.coins < 0) game.coins = 0;
      
      game.guessedLetters.push(upperVowel);
      game.vowelsGuessed = true;
      const text = emptyPhrase(game.solution, game.guessedLetters);
      
      // Includi le monete aggiornate nella risposta
      res.json({ text, coins: game.coins });
      return;
    }

    // Se l'utente non è autenticato
    game.guessedLetters.push(upperVowel);
    game.vowelsGuessed = true;
    const text = emptyPhrase(game.solution, game.guessedLetters);
    res.json({ text });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

//POST /api/game/guess-phrase
app.post('/api/game/guess-phrase', async (req, res) => {
  try {
    // Determina la chiave del gioco in base allo stato di autenticazione
    const gameKey = req.isAuthenticated() ? req.user.email : req.sessionID;
    
    const game = activeGames.get(gameKey);
    
    if (!game) {
      res.status(404).json({ error: 'Game not found. Start a new game.' });
      return;
    }

    if (req.isAuthenticated()) {
      if(await isGameEndedForEmail(req.user.email)) {
        res.status(400).json({ error: 'Game expired' });
        return;
      }
    } else {
      if(await isGameEndedForSession(req.sessionID)) {
        res.status(400).json({ error: 'Game expired' });
        return;
      }
    }

    const { phrase } = req.body;

    if (!phrase || typeof phrase !== 'string') {
      res.status(400).json({ error: 'Invalid phrase' });
      return;
    }
    const upperPhrase = phrase.toUpperCase();
    if (upperPhrase === game.solution) {
      if (req.isAuthenticated()) {
        // If the user wins, add 100 coins to the in-memory tracking
        game.coins += 100;
        
        // Update the database with final coin count
        await updateUserCoins(req.user.email, game.coins);
        
        // Include the updated coins in the response
        res.json({ correct: true, text: game.solution, coins: game.coins });
        activeGames.delete(gameKey);
      } else {
        res.json({ correct: true, text: game.solution });
        activeGames.delete(gameKey);
      }
    } else {
      if (req.isAuthenticated()) {
        // If the user is authenticated, send the current coins with the response
        res.json({ 
          correct: false, 
          text: emptyPhrase(game.solution, game.guessedLetters),
          coins: game.coins
        });
      } else {
        res.json({ correct: false, text: emptyPhrase(game.solution, game.guessedLetters) });
      }
    }
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

//DELETE /api/game
app.delete('/api/game', async (req, res) => {
  // Determina la chiave del gioco in base allo stato di autenticazione
  const gameKey = req.isAuthenticated() ? req.user.email : req.sessionID;
  
  if (req.isAuthenticated()) {
    await isGameEndedForEmail(req.user.email);
    //if the game is not ended, user abandons it without penalty
    abandonGame(req.user.email);
  } else {
    abandonGame(gameKey);
  }
  res.end()
});

// POST /api/sessions
app.post('/api/sessions', function(req, res, next) {
  // Verifica che siano presenti email e password
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Wrong email or password' });
  }
  
  passport.authenticate('local', (err, user, info) => {
    if (err)
      return next(err);
    if (!user) {
      // display wrong login messages
      return res.status(401).json({ error: 'Wrong email or password' });
    }
    // success, perform the login
    req.login(user, async (err) => {
      if (err)
        return next(err);

      await isGameEndedForEmail(req.user.email); // Controlla se il gioco precedente è terminato
      // req.user contains the authenticated user, we send all the user info back
      return res.status(201).json(req.user);
    });
  })(req, res, next);
});

// GET /api/sessions/current
app.get('/api/sessions/current', async (req, res) => {
  if(req.isAuthenticated()) {
    await isGameEndedForEmail(req.user.email);
    // Restituisci solo le informazioni necessarie dell'utente
    const coins = await getUserCoinsByEmail(req.user.email);
    const { id, email, name } = req.user;
    res.json({ id, email, name, coins });
  } else {
    res.status(401).json({error: 'Non autenticato'});
  }
});

// DELETE /api/session/current
app.delete('/api/sessions/current', async (req, res) => {
  if(req.isAuthenticated()) {
    await isGameEndedForEmail(req.user.email);
    //if the game is not ended, user abandons it without penalty
    abandonGame(req.user.email);
  }
  req.logout(() => {
    res.end();
  });
});

// activate the server
app.listen(port, () => {
  // Server started
});



