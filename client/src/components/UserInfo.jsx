import React from 'react';
import { Button, Badge, Spinner } from 'react-bootstrap';
import { logout } from '../API.mjs';
import { abandonGame } from '../API.mjs';
import 'bootstrap-icons/font/bootstrap-icons.css';
import { useUser } from '../contexts/UserContext.jsx';
import { useNavigate } from 'react-router-dom';

function UserInfo() {
  const { user, loading, updateUserData } = useUser();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      // First abandon any active game to avoid penalties
      try {
        await abandonGame();
      } catch (abandonError) {
        // Silently handle error
      }
      
      await logout();
      // Update user data in the context
      await updateUserData();
      // Redirect to home page after logout
      navigate('/');
    } catch (error) {
      // Silently handle error
    }
  };

  const handleLoginClick = () => {
    navigate('/login');
  };

  if (loading) {
    return <Spinner animation="border" size="sm" />;
  }

  return (
    <div>
      {user ? (
        <div className="d-flex align-items-center">
          <i className="bi bi-person me-2 text-light" style={{ fontSize: '1.2rem' }}></i>
          <span className="me-3 text-light">
            <b>{user.name}</b>
          </span>
          <Badge bg="warning" text="dark" className="me-3">
            {user.coins} coins
          </Badge>
          <Button variant="outline-light" size="sm" onClick={handleLogout}>
            Logout
          </Button>
        </div>
      ) : (
        <Button variant="outline-light" onClick={handleLoginClick}>
          Login
        </Button>
      )}
    </div>
  );
}

export default UserInfo;