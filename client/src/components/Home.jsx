import React, { useEffect } from 'react';
import { Button, Container, Row, Col } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import { abandonGame } from '../API.mjs';
import { useUser } from '../contexts/UserContext.jsx';

function Home() {
  const navigate = useNavigate();
  const { user, updateUserData } = useUser();
  
  // Check if user is logged in and has no coins
  const hasNoCoins = user && user.coins <= 0;

  // Abandon any active game when returning to home
  // and synchronize user coins if logged in
  // Executed only when the component mounts
  useEffect(() => {
    let isMounted = true;
    
    async function syncHomeData() {
      try {
        // First abandon any active game
        await abandonGame();
        
        // Then, if the user is logged in, synchronize coins
        // But only if the component is still mounted
        if (user && isMounted) {
          await updateUserData();
        }
      } catch (error) {
        // Silently handle error
      }
    }
    
    syncHomeData();
    
    // Cleanup function
    return () => {
      isMounted = false;
    };
  }, []); // Empty dependency array, executed only on mount

  const handleNewGame = () => {
    navigate('/game/new');
  };

  return (
    <Container className="mt-5">
      <Row className="justify-content-center">
        <Col md={8} className="text-center">
          <h2 className="mb-4">Welcome to Guess My Phrase!</h2>
          <p className="mb-4">Try to guess the hidden phrase before the time runs out.</p>
          
          {hasNoCoins && user && (
            <div className="alert alert-warning mb-3">
              You don't have enough coins to start a new game. Login with a different account or play as a guest.
            </div>
          )}
          
          <Button 
            variant="primary" 
            size="lg" 
            onClick={handleNewGame} 
            className="mb-4"
            disabled={hasNoCoins}
          >
            {hasNoCoins ? "Not Enough Coins" : "Start New Game"}
          </Button>
          
          <div className="rules-section mt-3 p-4 bg-light rounded">
            <h3 className="mb-3 text-primary">Game Rules</h3>
            <div className="text-start">
              <h5>How to Play:</h5>
              <ul>
                <li>You have 60 seconds to guess the hidden phrase.</li>
                <li>Choose consonants to reveal letters in the phrase. Each consonant has a different cost based on its rarity.</li>
                <li>If your consonant guessed is incorrect, the cost is doubled.</li>
                <li>You can guess only one vowel per game, at a cost of 10 coins.</li>
                <li>When you think you know the answer, type the complete phrase and submit it.</li>
                <li>Correctly guessing the full phrase awards you 100 coins!</li>
                <li>If time runs out, you lose 20 coins.</li>
              </ul>
              
              <h5 className="mt-3">For Guest Users:</h5>
              <ul className="mb-0">
                <li>You can play with a limited set of phrases.</li>
                <li>No coins are required, but you're still limited to one vowel per game.</li>
                <li>Register to access more phrases!</li>
              </ul>
            </div>
          </div>
        </Col>
      </Row>
    </Container>
  );
}

export default Home;