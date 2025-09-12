import express from 'express';
import morgan from 'morgan';
import cors from 'cors';
import dayjs from 'dayjs';
import passport from 'passport';
import LocalStrategy from 'passport-local';
import session from 'express-session';
import { getUser, getUserCoinsByEmail, updateUserCoins, getPhrase } from './dao.mjs';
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

// Configurazione della sessiones
app.use(session({
  secret: 'Your secret key',
  resave: false,
  saveUninitialized: false,
}));

// Inizializzazione passport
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
        return cb(null, false, 'Email o password non corretti.');
        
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

const isLoggedIn = (req, res, next) => {
  if(req.isAuthenticated()) {
    return next();
  }
  return res.status(401).json({error: 'Not authorized'});
}

let activeGames = new Map();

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
    const coins = await getUserCoinsByEmail(email);
    const newCoins = coins - 20;
    if (newCoins < 0) newCoins = 0;
    await updateUserCoins(email, newCoins);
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

//Funzione per terminare una partita, non c'è penalità per i loggati
const abandonGame = async (key) => {
  if (!activeGames.has(key)) return true;
  activeGames.delete(key);
  return true;
};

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
      activeGames.set(gameKey, {
        solution: phrase.text,
        startingTime: dayjs(),
        guessedLetters: [],
        vowelsGuessed: false
      });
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
      res.status(404).json({ error: 'Game not found' });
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

    if(req.isAuthenticated()) {
      // Controlla se l'utente ha abbastanza monete
      const coins = await getUserCoinsByEmail(req.user.email);
      if (coins < letterCosts.get(letter.toUpperCase())) {
        res.status(403).json({ error: 'Not enough coins' });
        return;
      } else {
        if (game.solution.includes(letter.toUpperCase())) {
          const newCoins = coins - letterCosts.get(letter.toUpperCase());
          await updateUserCoins(req.user.email, newCoins);
        } else {
          let newCoins = coins - (2 * letterCosts.get(letter.toUpperCase()));
          if (newCoins < 0) newCoins = 0;
          await updateUserCoins(req.user.email, newCoins);
        }
      }
    }

    const upperLetter = letter.toUpperCase();
    game.guessedLetters.push(upperLetter);
    const text = emptyPhrase(game.solution, game.guessedLetters);
    res.json({ text });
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
      res.status(404).json({ error: 'Game not found' });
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
    
    if(game.vowelsGuessed) {
      res.status(400).json({ error: 'Vowel already guessed' });
      return;
    }

    const { vowel } = req.body;

    if (!vowel || vowel.length !== 1 || !/[aeiouAEIOU]/.test(vowel)) {
      res.status(400).json({ error: 'Invalid vowel' });
      return;
    }

    if(req.isAuthenticated()) {
      // Controlla se l'utente ha abbastanza monete
      const coins = await getUserCoinsByEmail(req.user.email);
      if (coins < 10) {
        res.status(403).json({ error: 'Not enough coins' });
        return;
      } else {
        // Deduce le monete per la lettera indovinata
        let newCoins = coins - 10;
        if (newCoins < 0) newCoins = 0;
        await updateUserCoins(req.user.email, newCoins);
      }
    }

    const upperVowel = vowel.toUpperCase();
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
      res.status(404).json({ error: 'Game not found' });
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
      res.json({ correct: true, text: game.solution });
      if (req.isAuthenticated()) {
        // Se l'utente ha vinto, aggiunge 100 monete
        const coins = await getUserCoinsByEmail(req.user.email);
        const newCoins = coins + 100;
        await updateUserCoins(req.user.email, newCoins);
      }
      activeGames.delete(gameKey);
    } else {
      res.json({ correct: false, text: emptyPhrase(game.solution, game.guessedLetters) });
    }
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

//DELETE /api/game
app.delete('/api/game', async (req, res) => {
  if (req.isAuthenticated()) {
    await isGameEndedForEmail(req.user.email);
    //if the game is not ended, user abandons it without penalty
    abandonGame(req.user.email);
  } else {
    abandonGame(req.sessionID);
  }
  res.end()
});

// POST /api/sessions
app.post('/api/sessions', function(req, res, next) {
  // Verifica che siano presenti email e password
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email e password sono richiesti' });
  }
  
  passport.authenticate('local', (err, user, info) => {
    if (err)
      return next(err);
    if (!user) {
      // display wrong login messages
      return res.status(401).json({ error: info });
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
  console.log(`Server listening at http://localhost:${port}`);
});



