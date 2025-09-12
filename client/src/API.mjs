
const SERVER_URL = 'http://localhost:3001';

export const startNewGame = async () => {
  try {
    const response = await fetch(`${SERVER_URL}/api/game/new`, {
      method: 'GET',
      headers: {'Content-Type': 'application/json'},
      credentials: 'include'
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error starting new game:', error);
    throw error;
  }   
};

export const guessLetter = async (letter) => {
  try {
    const response = await fetch(`${SERVER_URL}/api/game/guess-letter`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      credentials: 'include',
      body: JSON.stringify({ letter })
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error guessing letter:', error);
    throw error;
  }
};

export const guessPhrase = async (phrase) => {
  try {
    const response = await fetch(`${SERVER_URL}/api/game/guess-phrase`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      credentials: 'include',
      body: JSON.stringify({ phrase })
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error guessing phrase:', error);
    throw error;
  }
};

export const guessVowel = async (vowel) => {
  try {
    const response = await fetch(`${SERVER_URL}/api/game/guess-vowel`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      credentials: 'include',
      body: JSON.stringify({ vowel })
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error guessing vowel:', error);
    throw error;
  }
};