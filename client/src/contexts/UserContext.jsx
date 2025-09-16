import { createContext, useState, useContext, useEffect } from 'react';
import { getCurrentUser } from '../API.mjs';

// Create context
const UserContext = createContext();

// Custom hook to access the context
export const useUser = () => useContext(UserContext);

// Context provider
export function UserProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Function to update user information
  const fetchUserData = async () => {
    try {
      setLoading(true);
      const userData = await getCurrentUser();
      setUser(userData);
    } catch (error) {
      // Silently handle error
    } finally {
      setLoading(false);
    }
  };

  // Function to update user coins locally
  const updateUserCoins = (amount) => {
    if (user) {
      setUser(prevUser => {
        // Calculate new coin value
        const newCoins = prevUser.coins + amount;
        // Ensure coins don't go below zero
        return {
          ...prevUser,
          coins: Math.max(0, newCoins)
        };
      });
    }
  };

  // Load user data on startup
  useEffect(() => {
    fetchUserData();
  }, []);

  // Context value
  const value = {
    user,
    loading,
    updateUserData: fetchUserData,
    updateUserCoins
  };

  return (
    <UserContext.Provider value={value}>
      {children}
    </UserContext.Provider>
  );
}