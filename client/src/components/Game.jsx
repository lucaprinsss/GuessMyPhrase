import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Button, Form, Alert } from 'react-bootstrap';
import { startNewGame, guessLetter, guessVowel, guessPhrase } from '../API.mjs';

function Game() {
  const [phrase, setPhrase] = useState('');
  const [gameStarted, setGameStarted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [timeLeft, setTimeLeft] = useState(60);
  const [guessInput, setGuessInput] = useState('');
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('');
  const [vowelUsed, setVowelUsed] = useState(false);

  // Fetch game data on component mount
  useEffect(() => {
    const fetchGame = async () => {
      try {
        setLoading(true);
        const data = await startNewGame();
        setPhrase(data.text);
        setGameStarted(true);
        setTimeLeft(60);
        setMessage('');
        setVowelUsed(false);
      } catch (error) {
        setMessage('Failed to start a new game. Please try again.');
        setMessageType('danger');
      } finally {
        setLoading(false);
      }
    };

    fetchGame();
  }, []);

  // Timer effect
  useEffect(() => {
    if (!gameStarted) return;

    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          setGameStarted(false);
          setMessage('Time is up! Game over.');
          setMessageType('danger');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [gameStarted]);

  const handleGuessLetter = async (letter) => {
    try {
      const data = await guessLetter(letter);
      setPhrase(data.text);
    } catch (error) {
      setMessage('Failed to submit letter guess. Please try again.');
      setMessageType('danger');
    }
  };

  const handleGuessVowel = async (vowel) => {
    if (vowelUsed) {
      setMessage('You can only use one vowel per game!');
      setMessageType('warning');
      return;
    }
    
    try {
      const data = await guessVowel(vowel);
      setPhrase(data.text);
      setVowelUsed(true);
    } catch (error) {
      setMessage('Failed to submit vowel guess. Please try again.');
      setMessageType('danger');
    }
  };

  const handleGuessPhrase = async (e) => {
    e.preventDefault();
    try {
      const data = await guessPhrase(guessInput);
      
      if (data.correct) {
        setPhrase(data.text);
        setGameStarted(false);
        setMessage('Congratulations! You guessed the phrase correctly!');
        setMessageType('success');
      } else {
        setMessage('Incorrect guess. Try again!');
        setMessageType('warning');
      }
      setGuessInput('');
    } catch (error) {
      setMessage('Failed to submit phrase guess. Please try again.');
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
            <Col className="text-center">
              <h4>Time left: {timeLeft} seconds</h4>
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
                    variant="secondary"
                    className="m-1"
                    style={{ width: '40px', height: '40px' }}
                    onClick={() => handleGuessLetter(letter)}
                  >
                    {letter}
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
                    className="m-1"
                    style={{ width: '40px', height: '40px' }}
                    onClick={() => handleGuessVowel(vowel)}
                    disabled={vowelUsed}
                  >
                    {vowel}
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
                  />
                </Form.Group>
                <Button variant="primary" type="submit">
                  Submit Guess
                </Button>
              </Form>
            </Col>
          </Row>
        </>
      )}
    </Container>
  );
}

export default Game;
