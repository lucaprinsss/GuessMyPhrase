import React, { useState, useEffect } from 'react';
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
  const [timeLeft, setTimeLeft] = useState(59);
  const [guessInput, setGuessInput] = useState('');
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('');
  const [vowelUsed, setVowelUsed] = useState(false);
  const [guessedLetters, setGuessedLetters] = useState([]); // Array per tenere traccia delle lettere già indovinate

  // Fetch game data on component mount
  useEffect(() => {
    let isMounted = true;
    let fetchInProgress = false;
    
    const fetchGame = async () => {
      // Prevent duplicate fetches
      if (fetchInProgress) return;
      
      try {
        fetchInProgress = true;
        setLoading(true);
        const data = await startNewGame();
        if (isMounted) {
          setPhrase(data.text);
          setGameStarted(true);
          setTimeLeft(59);
          setMessage('');
          setVowelUsed(false);
          setGuessedLetters([]); // Reset guessed letters
          
          // Update user data (including coins) after starting a new game
          updateUserData();
        }
      } catch (error) {
        if (isMounted) {
          setMessage(`Failed to start a new game: ${error.message}`);
          setMessageType('danger');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
          fetchInProgress = false;
        }
      }
    };

    fetchGame();
    
    // Cleanup function - abandon game when component unmounts
    return () => {
      isMounted = false;
      if (gameStarted) {
        abandonGame().catch(() => {
          // Silently handle error
        });
      }
    };
  }, []);

  // Timer effect
  useEffect(() => {
    if (!gameStarted) return;

    // We use a reference variable to track if the timer has already expired
    // to avoid double penalties in case of re-rendering
    const hasEnded = { current: false };

    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1 && !hasEnded.current) {
          clearInterval(timer);
          setGameStarted(false);
          setMessage('Time is up! Game over.');
          setMessageType('danger');
          
          // Mark the timer as expired
          hasEnded.current = true;
          
          // If the user is logged in, subtract 20 coins locally when the timer expires
          if (user) {
            updateUserCoins(-20);
          }
          
          // Abandon the game to trigger cleanup on the server
          abandonGame().catch(() => {
            // Silently handle error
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
    // Convert letter to uppercase for consistency
    const upperLetter = letter.toUpperCase();
    
    // Clear any previous non-error messages when guessing a new letter
    if (messageType !== 'danger') {
      setMessage('');
    }
    
    // Check if the letter has already been guessed
    if (guessedLetters.includes(upperLetter)) {
      return;
    }
    
    if (!user) {
      // If the user is not logged in, proceed normally without updating coins
      try {
        const data = await guessLetter(upperLetter);
        setPhrase(data.text);
        // Add the letter to the array of guessed letters
        setGuessedLetters(prev => [...prev, upperLetter]);
        
        // For non-logged users, no need to deduct coins,
        // but we can display if the letter was correct or not
        if (data.correct === false) {
          setMessage('Letter not present in the phrase!');
          setMessageType('warning');
        } else {
          // Reset any previous error message on success
          if (message && messageType === 'danger') {
            setMessage('');
          }
        }
      } catch (error) {
        // Show detailed error message
        setMessage(`${error.message}`);
        setMessageType('danger');
      }
      return;
    }

    // If the user is logged in, subtract coins locally before making the API call
    const cost = letterCosts.get(upperLetter) || 0;
    
    try {
      // Update coins on client side (subtracting)
      updateUserCoins(-cost);
      
      const data = await guessLetter(upperLetter);
      setPhrase(data.text);
      
      // If the letter is not correct (not present in the phrase), subtract the cost again
      if (data.correct === false) {
        updateUserCoins(-cost); // Subtract another cost for the incorrect letter
      }
      
      // Add the letter to the array of guessed letters
      setGuessedLetters(prev => [...prev, upperLetter]);
      
      // Reset any previous error message on success
      if (message && messageType === 'danger') {
        setMessage('');
      }
    } catch (error) {
      // In case of error, restore the coins
      updateUserCoins(cost);
      
      // Show detailed error message
      setMessage(`${error.message}`);
      setMessageType('danger');
    }
  };

  const handleGuessVowel = async (vowel) => {
    // Convert vowel to uppercase for consistency
    const upperVowel = vowel.toUpperCase();
    
    // Clear any previous non-error messages when guessing a new vowel
    if (messageType !== 'danger') {
      setMessage('');
    }
    
    // Check if the vowel has already been guessed
    if (guessedLetters.includes(upperVowel)) {
      return;
    }
    
    if (vowelUsed) {
      setMessage('You can only use one vowel per game!');
      setMessageType('warning');
      return;
    }
    
    // Fixed cost for a vowel is 10 coins
    const vowelCost = 10;
    
    if (!user) {
      // If the user is not logged in, proceed normally without updating coins
      try {
        const data = await guessVowel(upperVowel);
        setPhrase(data.text);
        setVowelUsed(true);
        // Add the vowel to the array of guessed letters
        setGuessedLetters(prev => [...prev, upperVowel]);
        
        // Reset any previous error message on success
        if (message && messageType === 'danger') {
          setMessage('');
        }
      } catch (error) {
        setMessage(`${error.message}`);
        setMessageType('danger');
      }
      return;
    }
    
    try {
      // Update coins on client side (subtracting)
      updateUserCoins(-vowelCost);
      
      const data = await guessVowel(upperVowel);
      setPhrase(data.text);
      setVowelUsed(true);
      // Add the vowel to the array of guessed letters
      setGuessedLetters(prev => [...prev, upperVowel]);
      
      // Reset any previous error message on success
      if (message && messageType === 'danger') {
        setMessage('');
      }
    } catch (error) {
      // In case of error, restore the coins
      updateUserCoins(vowelCost);
      
      setMessage(`${error.message}`);
      setMessageType('danger');
    }
  };

  const handleGuessPhrase = async (e) => {
    e.preventDefault();
    
    // Clear any previous non-error messages
    if (messageType !== 'danger') {
      setMessage('');
    }
    
    try {
      const data = await guessPhrase(guessInput);
      
      if (data.correct) {
        setPhrase(data.text);
        setGameStarted(false);
        setMessage('Congratulations! You guessed the phrase correctly!');
        setMessageType('success');
        
        // If user is logged in and they correctly guessed the phrase
        if (user) {
          // Add 100 coins locally for immediate feedback
          updateUserCoins(100);
          
          // Also update other user data
          updateUserData();
        } else {
          // For non-logged in users, just update the UI
          updateUserData();
        }
      } else {
        setMessage('Incorrect guess. Try again!');
        setMessageType('warning');
      }
      setGuessInput('');
      // Reset any previous error message on success
      if (message && messageType === 'danger') {
        setMessage('');
      }
    } catch (error) {
      setMessage(`${error.message}`);
      setMessageType('danger');
    }
  };
  
  // Handle abandoning the game and returning to home
  const handleAbandonGame = async () => {
    try {
      setLoading(true);
      // Call the API to abandon the game (no coin penalty)
      await abandonGame();
      // Navigate back to the home page
      navigate('/');
    } catch (error) {
      setMessage(`Error abandoning game: ${error.message}`);
      setMessageType('danger');
      setLoading(false);
    }
  };
  
  // Handle starting a new game
  const handleStartNewGame = async () => {
    try {
      setLoading(true);
      // First abandon any existing game
      await abandonGame();
      // Then start a new game
      const data = await startNewGame();
      setPhrase(data.text);
      setGameStarted(true);
      setTimeLeft(59);
      setMessage('');
      setVowelUsed(false);
      setGuessedLetters([]);
      updateUserData();
      setLoading(false);
    } catch (error) {
      setMessage(`Failed to start a new game: ${error.message}`);
      setMessageType('danger');
      setLoading(false);
    }
  };
  
  // Handle returning to home
  const handleReturnHome = async () => {
    try {
      // First abandon any existing game
      await abandonGame();
      // Then navigate to home
      navigate('/');
    } catch (error) {
      setMessage(`Error returning to home: ${error.message}`);
      setMessageType('danger');
    }
  };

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
              {/* Show game control buttons based on game state */}
              {(gameStarted && timeLeft > 0) ? (
                <Button 
                  variant="outline-danger" 
                  onClick={handleAbandonGame}
                >
                  Abandon Game
                </Button>
              ) : (
                timeLeft === 0 && (
                  <div className="d-flex gap-2">
                    <Button 
                      variant="success" 
                      onClick={handleStartNewGame}
                    >
                      New Game
                    </Button>
                    <Button 
                      variant="primary" 
                      onClick={handleReturnHome}
                    >
                      Home
                    </Button>
                  </div>
                )
              )}
            </Col>
          </Row>

          <Row className="mb-4">
            <Col>
              <h4 className="mb-3">Phrase to Guess:</h4>
              <div className="phrase-grid text-center mb-3" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center' }}>
                {phrase.split(' ').map((word, wordIndex) => (
                  <div key={`word-${wordIndex}`} style={{ display: 'inline-flex', margin: '0 0.5rem 0.5rem 0' }}>
                    {word.split('').map((char, charIndex) => (
                      <span 
                        key={`char-${wordIndex}-${charIndex}`} 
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
                    ))}
                  </div>
                ))}
                {/* Aggiungiamo uno spazio vuoto per separare le parole visivamente */}
                {phrase.includes(' ') && (
                  <span style={{ width: '1rem' }}></span>
                )}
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
                    variant={guessedLetters.includes(letter) ? "light" : "secondary"}
                    className="m-1 position-relative"
                    style={{ 
                      width: '40px', 
                      height: '40px',
                      opacity: guessedLetters.includes(letter) ? 0.6 : 1
                    }}
                    onClick={() => handleGuessLetter(letter)}
                    disabled={!gameStarted || timeLeft === 0 || guessedLetters.includes(letter)}
                  >
                    {letter}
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
                    disabled={vowelUsed || !gameStarted || timeLeft === 0}
                  >
                    {vowel}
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
