import React from 'react';
import { Navbar, Container } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import UserInfo from './UserInfo';

function NavHeader() {
  return (
    <Navbar bg="dark" variant="dark" expand="lg">
      <Container>
        <Navbar.Brand 
          as={Link} 
          to="/" 
          style={{ 
            fontSize: '1.8rem', 
            fontWeight: 'bold',
            letterSpacing: '0.5px',
            textShadow: '0px 1px 2px rgba(0,0,0,0.3)'
          }}
        >
          Guess My Phrase
        </Navbar.Brand>
        <Navbar.Collapse className="justify-content-end">
          <UserInfo />
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
}

export default NavHeader;