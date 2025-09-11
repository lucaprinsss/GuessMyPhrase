import express from 'express';
import morgan from 'morgan';
import cors from 'cors';
import dayjs from 'dayjs';
import { getUser, getUserById, getPhrase } from './dao.mjs';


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

/* ROUTES */

//GET /api/game/new
app.get('/api/game/new', async (req, res) => {
  try {
    const phraseId = Math.floor(Math.random() * 5) + 1;
    const phrase = await getPhrase(phraseId);
    if(phrase.error || phrase === false) {
      res.status(500).json({ error: 'Internal server error' });
      return;
    } else {
      activeGames.set("username", {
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
app.post('/api/game/guess-letter', (req, res) => {
  try {
    const { letter } = req.body;

    if (!letter || letter.length !== 1 || !/[a-zA-Z]/.test(letter) || /[aeiouAEIOU]/.test(letter)) {
      res.status(400).json({ error: 'Invalid letter' });
      return;
    }
    const game = activeGames.get("username");
    if (!game) {
      res.status(404).json({ error: 'Game not found' });
      return;
    }
    if(game.startingTime.isBefore(dayjs().subtract(1, 'minute'))) {
      res.status(400).json({ error: 'Game expired' });
      return;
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
app.post('/api/game/guess-vowel', (req, res) => {
  try {
    const { vowel } = req.body;

    if (!vowel || vowel.length !== 1 || !/[aeiouAEIOU]/.test(vowel)) {
      res.status(400).json({ error: 'Invalid vowel' });
      return;
    }
    const game = activeGames.get("username");
    if (!game) {
      res.status(404).json({ error: 'Game not found' });
      return;
    }
    if(game.startingTime.isBefore(dayjs().subtract(1, 'minute'))) {
      res.status(400).json({ error: 'Game expired' });
      return;
    }
    if(game.vowelsGuessed) {
      res.status(400).json({ error: 'Vowel already guessed' });
      return;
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
app.post('/api/game/guess-phrase', (req, res) => {
  try {
    const { phrase } = req.body;

    if (!phrase || typeof phrase !== 'string') {
      res.status(400).json({ error: 'Invalid phrase' });
      return;
    }
    const game = activeGames.get("username");
    if (!game) {
      res.status(404).json({ error: 'Game not found' });
      return;
    }
    if(game.startingTime.isBefore(dayjs().subtract(1, 'minute'))) {
      res.status(400).json({ error: 'Game expired' });
      return;
    }

    const upperPhrase = phrase.toUpperCase();
    if (upperPhrase === game.solution) {
      res.json({ success: true });
      activeGames.delete("username");
    } else {
      res.json({ success: false });
    }
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// activate the server
app.listen(port, () => {
  console.log(`Server listening at http://localhost:${port}`);
});



