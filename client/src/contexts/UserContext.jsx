import { createContext, useState, useContext, useEffect } from 'react';
import { getCurrentUser } from '../API.mjs';

const UserContext = createContext();

//hook used for access the context
export const useUser = () => useContext(UserContext);

//provider of the context
export function UserProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  //update user information
  const fetchUserData = async () => {
    try {
      setLoading(true);
      const userData = await getCurrentUser();
      setUser(userData);
    } catch (error) {
    } finally {
      setLoading(false);
    }
  };

  //update user coins
  const updateUserCoins = (amount) => {
    if (user) {
      setUser(prevUser => {
        const newCoins = prevUser.coins + amount;
        return {
          ...prevUser,
          coins: Math.max(0, newCoins)
        };
      });
    }
  };

  //load the user data during startup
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