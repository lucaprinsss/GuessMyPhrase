import express from 'express';
import morgan from 'morgan';
import cors from 'cors';
import dayjs from 'dayjs';
import passport from 'passport';
import LocalStrategy from 'passport-local';
import session from 'express-session';
import { getUser, getUserCoinsByEmail, updateUserCoins, getPhrase, incrementGamePlayed } from './dao.mjs';
import { letterCosts } from './costForLetters.mjs';

//init express
const app = new express();
const port = 3001;

//middleware
app.use(express.json());
app.use(morgan('dev'));
//set up and enable CORS
const corsOptions = {
  origin: 'http://localhost:5173',
  optionsSuccessStatus: 200,
  credentials: true
};
app.use(cors(corsOptions));

//session configuration
app.use(session({
  secret: 'Your secret key',
  resave: true, 
  saveUninitialized: true,
  cookie: {
    sameSite: 'lax',
    secure: false,
    maxAge: 1000 * 60 * 60 * 24  //24 hours
  }
}));

//passport initialization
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

passport.deserializeUser(function (user, cb) {
  return cb(null, user);
});

//middleware not used at the moment
//const isLoggedIn = (req, res, next) => {
//  if(req.isAuthenticated()) {
//    return next();
//  }
//  return res.status(401).json({error: 'Not authorized'});
//}

//create the phrase with guessed letters and underscores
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

//check if the previous game has ended for logged-in users
const isGameEndedForEmail = async (email) => {
  if (!activeGames.has(email)) return true;

  const game = activeGames.get(email);
  if (game.startingTime.isBefore(dayjs().subtract(1, 'minute'))) {
    //20 coins penalty
    game.coins -= 20;
    if (game.coins < 0) game.coins = 0;

    //update the database with final coin count
    await updateUserCoins(email, game.coins);
    
    activeGames.delete(email);
    return true;
  }
  return false;
};

//check if the previous game has ended for non-logged-in users
const isGameEndedForSession = (sessionID) => {
  if (!activeGames.has(sessionID)) return true;

  const game = activeGames.get(sessionID);
  if (game.startingTime.isBefore(dayjs().subtract(1, 'minute'))) {
    activeGames.delete(sessionID);
    return true;
  }
  return false;
};

//abbandon the game
const abandonGame = async (key) => {
  if (!activeGames.has(key)) return true;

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
      await isGameEndedForEmail(req.user.email);
      const currentCoins = await getUserCoinsByEmail(req.user.email);
      if (currentCoins <= 0) {
        res.status(403).json({ error: 'Not enough coins to start a new game' });
        return;
      }
      phraseId = Math.floor(Math.random() * 20) + 4; //from 4 to 23 for logged users)
      gameKey = req.user.email; // Usa l'email come chiave
      
      await incrementGamePlayed(req.user.email);
    } else {
      phraseId = Math.floor(Math.random() * 3) + 1; //from 1 to 3 for non-logged users
      gameKey = req.sessionID;
    }
    
    const phrase = await getPhrase(phraseId);
    if (phrase.error || phrase === false) {
      res.status(500).json({ error: 'Internal server error' });
      return;
    } else {
      if (activeGames.has(gameKey)) {
        activeGames.delete(gameKey);
      }

      const gameObj = {
        solution: phrase.text,
        startingTime: dayjs(),
        guessedLetters: [],
        vowelsGuessed: false
      };
      
      //if user is logged in, add coins to the game object
      if (req.isAuthenticated()) {
        const currentCoins = await getUserCoinsByEmail(req.user.email);
        gameObj.coins = currentCoins;
        gameObj.initialCoins = currentCoins;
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
    //the key depends on whether the user is logged in or not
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
      if(isGameEndedForSession(req.sessionID)) {
        res.status(400).json({ error: 'Game expired' });
        return;
      }
    }

    const { letter } = req.body;

    if (!letter || letter.length !== 1 || !/[a-zA-Z]/.test(letter) || /[aeiouAEIOU]/.test(letter)) {
      res.status(400).json({ error: 'Invalid letter' });
      return;
    }

    const upperLetter = letter.toUpperCase();

    if (req.isAuthenticated()) {
      //check if the letter is in the solution
      const letterInSolution = game.solution.includes(upperLetter);
      const letterCost = letterCosts.get(upperLetter) || 0;
      
      //calculate cost (double if incorrect)
      const costToDeduct = letterInSolution ? letterCost : (2 * letterCost);
      
      //check if user has enough coins
      if (game.coins < letterCost) {
        res.status(403).json({ error: 'Not enough coins' });
        return;
      }
      
      //update coins in game state
      game.coins -= costToDeduct;
      if (game.coins < 0) game.coins = 0;
      
      //update game state
      game.guessedLetters.push(upperLetter);
      const text = emptyPhrase(game.solution, game.guessedLetters);
      
      //return updated state to client
      res.json({ 
        text, 
        coins: game.coins, 
        correct: letterInSolution 
      });
      return;
    }

    game.guessedLetters.push(upperLetter);
    const text = emptyPhrase(game.solution, game.guessedLetters);

    const correct = game.solution.includes(upperLetter);
    res.json({ text, correct });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

//POST /api/game/guess-vowel
app.post('/api/game/guess-vowel', async (req, res) => {
  try {
    //the key depends on whether the user is logged in or not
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
    
    const upperVowel = vowel.toUpperCase();

    if(req.isAuthenticated()) {
      //chek if user has enough coins
      const vowelCost = 10;
      
      if (game.coins < vowelCost) {
        res.status(403).json({ error: 'Not enough coins' });
        return;
      }
      
      //update coins in game state
      game.coins -= vowelCost;
      if (game.coins < 0) game.coins = 0;
      
      game.guessedLetters.push(upperVowel);
      game.vowelsGuessed = true;
      const text = emptyPhrase(game.solution, game.guessedLetters);
      
      res.json({ text, coins: game.coins });
      return;
    }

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
      if(isGameEndedForSession(req.sessionID)) {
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
        //if the user wins, add 100 coins
        game.coins += 100;
        await updateUserCoins(req.user.email, game.coins);
        
        //include the final coin count in the response to check client correctness
        res.json({ correct: true, text: game.solution, coins: game.coins });
        activeGames.delete(gameKey);
      } else {
        res.json({ correct: true, text: game.solution });
        activeGames.delete(gameKey);
      }
    } else {
      if (req.isAuthenticated()) {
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
  const gameKey = req.isAuthenticated() ? req.user.email : req.sessionID;
  
  const game = activeGames.get(gameKey);
  
  if (!game) {
    return res.status(200).end();
  }

  const solution = game.solution;

  if (req.isAuthenticated()) {
    if(await isGameEndedForEmail(req.user.email)) {
      //the game is expired, we return the solution
      return res.status(200).json({ solution: solution });
    }
    //abandon the game
    await abandonGame(req.user.email);
  } else {
    if(isGameEndedForSession(req.sessionID)) {
      //the game is expired, we return the solution
      return res.status(200).json({ solution: solution });
    }
    await abandonGame(gameKey);
  }
  
  //game abandoned normally
  return res.status(200).end();
});

// POST /api/sessions
app.post('/api/sessions', function(req, res, next) {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Wrong email or password' });
  }
  
  passport.authenticate('local', (err, user, info) => {
    if (err)
      return next(err);
    if (!user) {
      return res.status(401).json({ error: 'Wrong email or password' });
    }
    //login successful
    req.login(user, async (err) => {
      if (err)
        return next(err);

      await isGameEndedForEmail(req.user.email);
      return res.status(201).json(req.user);
    });
  })(req, res, next);
});

// GET /api/sessions/current
app.get('/api/sessions/current', async (req, res) => {
  if(req.isAuthenticated()) {
    await isGameEndedForEmail(req.user.email);
    const coins = await getUserCoinsByEmail(req.user.email);
    const { id, email, name } = req.user;
    res.json({ id, email, name, coins });
  } else {
    res.status(401).json({error: 'Non autenticato'});
  }
});

// DELETE /api/session/current
app.delete('/api/sessions/current', async (req, res) => {
  try {
    const sessionID = req.sessionID;
    
    if(req.isAuthenticated()) {
      const email = req.user.email;
      
      if(!isGameEndedForEmail(email)) {
        await abandonGame(email);
      }

    } else {
      await abandonGame(sessionID);
    }
    
    req.logout(() => {
      res.status(200).end();
    });
  } catch (error) {
    console.error('Error during logout:', error);
    res.status(500).json({ error: 'Error during logout' });
  }
});

//activate the server
app.listen(port, () => {
  //server started
});



