import React from 'react';
import { Button, Container, Row, Col } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import { startNewGame } from '../API.mjs';

function Home() {
  const navigate = useNavigate();

  const handleNewGame = async () => {
    await startNewGame();
    navigate('/game/new');
  };

  return (
    <Container className="mt-5">
      <Row className="justify-content-center">
        <Col md={8} className="text-center">
          <h2 className="mb-4">Welcome to Guess My Phrase!</h2>
          <p className="mb-4">Try to guess the hidden phrase before the time runs out.</p>
          <Button variant="primary" size="lg" onClick={handleNewGame}>
            Start New Game
          </Button>
        </Col>
      </Row>
    </Container>
  );
}

export default Home;