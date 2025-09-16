import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Button, Form, Alert, Badge } from 'react-bootstrap';
import { startNewGame, guessLetter, guessVowel, guessPhrase, abandonGame } from '../API.mjs';
import { letterCosts } from '../costForLetters.mjs';
import { useUser } from '../contexts/UserContext.jsx';
import { useNavigate } from 'react-router-dom';

/**
 * Game component that handles the main gameplay for "Guess My Phrase"
 * Manages game state, letter guessing, phrase guessing, and user interactions
 */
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
  const [guessedLetters, setGuessedLetters] = useState([]); // Array to track already guessed letters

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
          setTimeLeft(60);
          setMessage('');
          setVowelUsed(false);
          setGuessedLetters([]); // Reset guessed letters
          
          // Update user data (including coins) after starting a new game
          updateUserData();
        }
      } catch (error) {
        if (isMounted) {
          // If the problem is lack of coins, redirect to the home page
          if (error.message && error.message.includes("Not enough coins")) {
            setMessage("You don't have enough coins to start a new game.");
            setMessageType('danger');
            // Short timeout to allow the user to see the message before redirecting
            setTimeout(() => {
              navigate('/');
            }, 1500);
          } else {
            setMessage(`Failed to start a new game: ${error.message}`);
            setMessageType('danger');
          }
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

  /**
   * Handles consonant letter guessing
   * Processes the guess, updates the game state, and manages coin transactions for logged-in users
   * @param {string} letter - The consonant letter being guessed
   */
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
        
        // For non-logged users, we don't show any message for incorrect letters
        // They can tell by looking at the grid and seeing that no letters appeared
        if (message && messageType === 'danger') {
          setMessage('');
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
      const data = await guessLetter(upperLetter);
      setPhrase(data.text);
      
      // Apply appropriate cost based on whether the letter is correct
      if (data.correct === true) {
        updateUserCoins(-cost);
      } else {
        updateUserCoins(-(2*cost));
      }
      
      // Add the letter to the array of guessed letters
      setGuessedLetters(prev => [...prev, upperLetter]);
      
      // Reset any previous error message on success
      if (message && messageType === 'danger') {
        setMessage('');
      }
    } catch (error) {
      setMessage(`${error.message}`);
      setMessageType('danger');
    }
  };

  /**
   * Handles vowel guessing
   * Allows one vowel per game, costs 10 coins for logged-in users
   * @param {string} vowel - The vowel being guessed
   */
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
    } else {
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
        setMessage(`${error.message}`);
        setMessageType('danger');
      }
    }
  };

  /**
   * Handles entire phrase guessing
   * Processes form submission for guessing the complete phrase
   * Awards 100 coins for correct guesses from logged-in users
   * @param {Event} e - The form submission event
   */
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
        // Just clear the input for incorrect phrase guesses without showing a message
        // The user will understand it was incorrect because nothing changes in the phrase display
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
  
  /**
   * Handles abandoning the current game
   * Calls the API to abandon the game and navigates back to home
   */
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
  
  /**
   * Handles starting a new game
   * Abandons any existing game and initializes a new one
   */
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
      setGuessInput('');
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
  
  /**
   * Handles returning to the home page
   * Abandons any active game before navigating
   */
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
              {/* Game control buttons based on current game state */}
              {(gameStarted && timeLeft > 0) ? (
                <Button 
                  variant="outline-danger" 
                  onClick={handleAbandonGame}
                >
                  Abandon Game
                </Button>
              ) : (
                <div className="d-flex gap-2">
                  {(user.coins > 0) && (<Button 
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
              <div className="phrase-grid text-center mb-3" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center' }}>
                {phrase.split(' ').map((word, wordIndex) => (
                  <div key={`word-${wordIndex}`} style={{ display: 'inline-flex', margin: '0 1.5rem 0.8rem 0' }}>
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
