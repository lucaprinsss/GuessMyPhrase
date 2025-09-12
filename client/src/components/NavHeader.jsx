import React from 'react';
import { Navbar, Container } from 'react-bootstrap';
import { Link } from 'react-router-dom';

function NavHeader() {
  return (
    <Navbar bg="dark" variant="dark" expand="lg">
      <Container>
        <Navbar.Brand as={Link} to="/">Guess My Phrase</Navbar.Brand>
      </Container>
    </Navbar>
  );
}

export default NavHeader;