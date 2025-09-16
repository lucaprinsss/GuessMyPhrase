import { useState, useEffect } from 'react';
import { Container, Row, Col, Button, Form, Alert, Badge } from 'react-bootstrap';
import { startNewGame, guessLetter, guessVowel, guessPhrase, abandonGame } from '../API.mjs';
import { letterCosts } from '../costForLetters.mjs';
import { useUser } from '../contexts/UserContext.jsx';
import { useNavigate } from 'react-router-dom';

function Game() {
  const navigate = useNavigate();
  const { user, updateUserData, updateUserCoins } = useUser();
  const [phrase, setPhrase] = useState('');
  const [gameStarted, setGameStarted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [timeLeft, setTimeLeft] = useState(60);
  const [guessInput, setGuessInput] = useState('');
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('');
  const [vowelUsed, setVowelUsed] = useState(false);
  const [guessedLetters, setGuessedLetters] = useState([]);
  
  //after a successful guess, clear error messages
  useEffect(() => {
    if (message && messageType === 'danger') {
      setMessage('');
    }
  }, [guessedLetters, message, messageType]); 

  //fetch the game data when component is mount
  useEffect(() => {
    //reset the game
    setPhrase('');
    setGameStarted(false);
    setTimeLeft(60);
    setMessage('');
    setMessageType('');
    setVowelUsed(false);
    setGuessedLetters([]);
    
    let isMounted = true;
    
    const fetchGame = async () => {
      try {
        setLoading(true);
        const data = await startNewGame();
        
        if (isMounted) {
          setPhrase(data.text);
          setGameStarted(true);
          setTimeLeft(60);
          updateUserData();
          setLoading(false);
        }
      } catch (error) {
        if (isMounted) {
          if (error.message && error.message.includes("Not enough coins")) {
            setMessage("You don't have enough coins to start a new game.");
            setMessageType('danger');
            setTimeout(() => {
              navigate('/');
            }, 1500);
          } else {
            setMessage(`Failed to start a new game: ${error.message}`);
            setMessageType('danger');
          }
          setLoading(false);
        }
      }
    };

    fetchGame();
    
    //on unmounts abandon the game 
    return () => {
      isMounted = false;
      if (gameStarted) {
        abandonGame().catch(() => {
        });
      }
    };
  }, []);

  //timer handling
  useEffect(() => {
    if (!gameStarted) return;

    //variable used to avoid double penalties in case of re-rendering
    const hasEnded = { current: false };

    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1 && !hasEnded.current) {
          clearInterval(timer);
          setGameStarted(false);

          hasEnded.current = true;
          
          //penalty if time runs out
          if (user) {
            updateUserCoins(-20);
          }
          
          //abandon the game to save the coins on server and get the solution
          abandonGame().then(result => {
            if (result && result.solution) {
              setPhrase(result.solution);
              setMessage("Time is up! Game over. The solution was:");
              setMessageType('info');
            }
          }).catch(() => {
          });
          
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      clearInterval(timer);
    };
  }, [gameStarted, user, updateUserCoins]);

  const handleGuessLetter = async (letter) => {
    const upperLetter = letter.toUpperCase();
    
    if (messageType !== 'danger') {
      setMessage('');
    }

    if (guessedLetters.includes(upperLetter)) {
      return;
    }
    
    if (!user) { //user not logged, no coin update
      try {
        const data = await guessLetter(upperLetter);
        setPhrase(data.text);
        setGuessedLetters(prev => [...prev, upperLetter]);
      } catch (error) {
        setMessage(`${error.message}`);
        setMessageType('danger');
      }
      return;
    }

    //user is logged in
    const cost = letterCosts.get(upperLetter) || 0;
    
    try {
      const data = await guessLetter(upperLetter);
      setPhrase(data.text);
      
      //cost is doubled if the letter is incorrect
      if (data.correct === true) {
        updateUserCoins(-cost);
      } else {
        updateUserCoins(-(2*cost));
      }

      setGuessedLetters(prev => [...prev, upperLetter]);
    } catch (error) {
      setMessage(`${error.message}`);
      setMessageType('danger');
    }
  };

  const handleGuessVowel = async (vowel) => {
    const upperVowel = vowel.toUpperCase();
    
    if (messageType !== 'danger') {
      setMessage('');
    }
    
    if (guessedLetters.includes(upperVowel)) {
      return;
    }
    
    if (vowelUsed) {
      setMessage("You can only use one vowel per game!");
      setMessageType('warning');
      return;
    }
    
    const vowelCost = 10;
    
    if (!user) {//user not logged, no coin update
      try {
        const data = await guessVowel(upperVowel);
        setPhrase(data.text);
        setVowelUsed(true);
        setGuessedLetters(prev => [...prev, upperVowel]);
      } catch (error) {
        setMessage(`${error.message}`);
        setMessageType('danger');
      }
      return;
    } else { //user logged-id
      try {
        updateUserCoins(-vowelCost);
        
        const data = await guessVowel(upperVowel);
        setPhrase(data.text);
        setVowelUsed(true);
        setGuessedLetters(prev => [...prev, upperVowel]);
      } catch (error) {
        setMessage(`${error.message}`);
        setMessageType('danger');
      }
    }
  };

  const handleGuessPhrase = async (e) => {
    e.preventDefault();
    
    const guess = guessInput.trim().toUpperCase();
    //to avoid an empty guess
    if(guess=== '') {
      return;
    }

    try {
      const data = await guessPhrase(guess);
      
      if (data.correct) {
        setPhrase(data.text);
        setGameStarted(false);
        setMessage("Congratulations! You guessed the phrase correctly!");
        setMessageType('success');
        
        if (user) {
          updateUserCoins(100);
          updateUserData();
        } else {
          updateUserData();
        }
      } else {
        setMessage("Sorry, that's not the correct phrase. Try again!");
        setMessageType('info');
      }
      setGuessInput('');
    } catch (error) {
      setMessage(`${error.message}`);
      setMessageType('danger');
    }
  };

  const handleAbandonGame = async () => {
    try {
      setLoading(true);
      await abandonGame();
      navigate('/');
    } catch (error) {
      setMessage(`Error abandoning game: ${error.message}`);
      setMessageType('danger');
      setLoading(false);
    }
  };

  const handleStartNewGame = async () => {
    try {
      //reset the game
      setLoading(true);
      setMessage('');
      setMessageType('');
      setGameStarted(false);
      setPhrase('');
      setGuessedLetters([]);
      setVowelUsed(false);
      setTimeLeft(60);
      
      //abandon current game, if present
      try {
        await abandonGame();
      } catch (e) {
      }
      
      //start new game
      const data = await startNewGame();
      setPhrase(data.text);
      setGameStarted(true);
      setGuessInput('');
      updateUserData();
      setLoading(false);
    } catch (error) {
      setMessage(`Failed to start a new game: ${error.message}`);
      setMessageType('danger');
      setLoading(false);
    }
  };
  
  const handleReturnHome = async () => {
    try {
      //abandon game if present
      await abandonGame();
      navigate('/');
    } catch (error) {
      setMessage(`Error returning to home: ${error.message}`);
      setMessageType('danger');
    }
  };

  //function for creat the line in the grid
  const createLines = (phrase) => {
    const words = phrase.split(' ');
    const maxCharsPerLine = 25;
    const lines = [];
    let currentLine = [];
    let currentLineLength = 0;
    
    words.forEach(word => {
      if (currentLineLength + word.length + (currentLineLength > 0 ? 1 : 0) > maxCharsPerLine && currentLineLength > 0) {
        lines.push(currentLine);
        currentLine = [word];
        currentLineLength = word.length;
      } else {
        currentLine.push(word);
        currentLineLength += word.length + (currentLineLength > 0 ? 1 : 0);
      }
    });
    //after the forEach cicle, add the last line if present
    if (currentLine.length > 0) {
      lines.push(currentLine);
    }
    
    //convert the lines data structure in elements
    return lines.map((line, lineIndex) => {
      const cells = [];
      let cellIndex = 0;
      
      //for each line
      line.forEach((word, wordIndex) => {
        if (wordIndex > 0) {
          cells.push(
            <span 
              key={`space-${lineIndex}-${cellIndex++}`}
              className="d-inline-flex justify-content-center align-items-center"
              style={{
                width: '2rem',
                height: '3rem',
                margin: '0.2rem',
                backgroundColor: 'transparent',
                fontSize: '1.5rem',
                fontWeight: 'bold',
                verticalAlign: 'middle',
                lineHeight: '3rem'
              }}
            ></span>
          );
        }
        
        //for each letter in the word
        word.split('').forEach(char => {
          cells.push(
            <span 
              key={`char-${lineIndex}-${cellIndex++}`}
              className="phrase-cell d-inline-flex justify-content-center align-items-center"
              style={{
                width: '2rem',
                height: '3rem',
                margin: '0.2rem',
                border: '1px solid #ccc',
                backgroundColor: '#f8f9fa',
                fontSize: '1.5rem',
                fontWeight: 'bold',
                verticalAlign: 'middle',
                lineHeight: '3rem'
              }}
            >
              {char === '_' ? '' : char}
            </span>
          );
        });
      });
      
      return (
        <div key={`line-${lineIndex}`} className="d-flex justify-content-start mb-3">
          {cells}
        </div>
      );
    });
  };

  //component render
  return (
    <Container>
      {message && (
        <Row className="mb-3">
          <Col>
            <Alert variant={messageType}>{message}</Alert>
          </Col>
        </Row>
      )}

      {loading ? (
        <Row className="mb-3">
          <Col className="text-center">
            <div className="spinner-border" role="status">
              <span className="visually-hidden">Loading...</span>
            </div>
            <p className="mt-2">Loading your game...</p>
          </Col>
        </Row>
      ) : (
        <>
          <Row className="mb-3">
            <Col className="d-flex justify-content-between align-items-center">
              <h4>Time left: {timeLeft} seconds</h4>
              {user && (
                <h4 className="text-center mx-2">
                  <Badge bg="warning" text="dark" className="p-2">
                    <i className="bi bi-coin"></i> {user.coins} coins
                  </Badge>
                </h4>
              )}
              {(gameStarted && timeLeft > 0) ? (
                <Button 
                  variant="outline-danger" 
                  onClick={handleAbandonGame}
                >
                  Abandon Game
                </Button>
              ) : (
                <div className="d-flex gap-2">
                  {user && user.coins > 0 && (<Button 
                    variant="success" 
                    onClick={handleStartNewGame}
                  >
                    New Game
                  </Button>)}
                  {!user && (<Button 
                    variant="success" 
                    onClick={handleStartNewGame}
                  >
                    New Game
                  </Button>)}
                  <Button
                    variant="primary" 
                    onClick={handleReturnHome}
                  >
                    Home
                  </Button>
                </div>
              )}
            </Col>
          </Row>

          <Row className="mb-4">
            <Col>
              <h4 className="mb-3">Phrase to Guess:</h4>
              <div className="phrase-grid text-center mb-3" style={{ paddingLeft: '1rem' }}>
                {createLines(phrase)}
              </div>
            </Col>
          </Row>

          <Row className="mb-4">
            <Col>
              <h4>Consonants</h4>
              <div>
                {['B', 'C', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'M', 'N', 'P', 'Q', 'R', 'S', 'T', 'V', 'W', 'X', 'Y', 'Z'].map(letter => (
                  <Button
                    key={letter}
                    variant={guessedLetters.includes(letter) || (user && user.coins < (letterCosts.get(letter))) ? "light" : "secondary"}
                    className="m-1 position-relative"
                    style={{ 
                      width: '40px', 
                      height: '40px',
                    }}
                    onClick={() => handleGuessLetter(letter)}
                    disabled={!gameStarted || timeLeft === 0 || guessedLetters.includes(letter) || 
                      (user && user.coins < (letterCosts.get(letter)))}
                    >
                    {letter}
                    {user && (
                      <Badge 
                        bg="info" 
                        className="position-absolute" 
                        style={{ 
                          top: '-8px', 
                          right: '-8px', 
                          fontSize: '0.7rem' 
                        }}
                      >
                        {letterCosts.get(letter)}
                      </Badge>
                    )}
                  </Button>
                ))}
              </div>
            </Col>
          </Row>

          <Row className="mb-4">
            <Col>
              <h4>Vowels</h4>
              <div>
                {['A', 'E', 'I', 'O', 'U'].map(vowel => (
                  <Button
                    key={vowel}
                    variant="warning"
                    className="m-1 position-relative"
                    style={{ width: '40px', height: '40px' }}
                    onClick={() => handleGuessVowel(vowel)}
                    disabled={vowelUsed || !gameStarted || timeLeft === 0 || 
                      (user && user.coins < 10)}
                  >
                    {vowel}
                    {user && (
                      <Badge 
                        bg="danger" 
                        className="position-absolute" 
                        style={{ 
                          top: '-8px', 
                          right: '-8px', 
                          fontSize: '0.7rem' 
                        }}
                      >
                        10
                      </Badge>
                    )}
                  </Button>
                ))}
              </div>
              {vowelUsed && (
                <small className="text-muted mt-2 d-block">
                  You have already used your vowel for this game.
                </small>
              )}
            </Col>
          </Row>

          <Row>
            <Col>
              <Form onSubmit={handleGuessPhrase}>
                <Form.Group className="mb-3">
                  <Form.Label>Guess the entire phrase:</Form.Label>
                  <Form.Control
                    type="text"
                    value={guessInput}
                    onChange={(e) => setGuessInput(e.target.value)}
                    placeholder="Enter your guess here..."
                    disabled={!gameStarted || timeLeft === 0}
                  />
                </Form.Group>
                <div className="d-flex">
                  <Button variant="primary" type="submit" disabled={!gameStarted || timeLeft === 0}>
                    Submit Guess
                  </Button>
                </div>
              </Form>
            </Col>
          </Row>
        </>
      )}
    </Container>
  );
}

export default Game;
