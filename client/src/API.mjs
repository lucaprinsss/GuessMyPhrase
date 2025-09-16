
const SERVER_URL = 'http://localhost:3001';

export const startNewGame = async () => {
  try {
    const response = await fetch(`${SERVER_URL}/api/game/new`, {
      method: 'GET',
      headers: {'Content-Type': 'application/json'},
      credentials: 'include'
    });
    
    if (!response.ok) {
      // Estraiamo i dettagli dell'errore dal server quando possibile
      try {
        const errorData = await response.json();
        throw new Error(`Server error: ${errorData.error || response.statusText} (Status: ${response.status})`);
      } catch (jsonError) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
    }
    
    const data = await response.json();
    return data;
  } catch (error) {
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
      // Estraiamo i dettagli dell'errore dal server quando possibile
      try {
        const errorData = await response.json();
        throw new Error(`Server error: ${errorData.error || response.statusText} (Status: ${response.status})`);
      } catch (jsonError) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
    }
    
    const data = await response.json();
    return data;
  } catch (error) {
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
      // Estraiamo i dettagli dell'errore dal server quando possibile
      try {
        const errorData = await response.json();
        throw new Error(`Server error: ${errorData.error || response.statusText} (Status: ${response.status})`);
      } catch (jsonError) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
    }
    
    const data = await response.json();
    return data;
  } catch (error) {
    throw error;
  }
};

export const abandonGame = async () => {
  try {
    const response = await fetch(`${SERVER_URL}/api/game`, {
      method: 'DELETE',
      headers: {'Content-Type': 'application/json'},
      credentials: 'include'
    });
    
    if (!response.ok) {
      // Estraiamo i dettagli dell'errore dal server quando possibile
      try {
        const errorData = await response.json();
        throw new Error(`Server error: ${errorData.error || response.statusText} (Status: ${response.status})`);
      } catch (jsonError) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
    }
    
    // If the response has content (solution), parse it
    if (response.headers.get('content-type')?.includes('application/json')) {
      try {
        const data = await response.json();
        return data;
      } catch (e) {
        // If parsing fails, just return true as before
        return true;
      }
    }
    
    return true;
  } catch (error) {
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
      // Estraiamo i dettagli dell'errore dal server quando possibile
      try {
        const errorData = await response.json();
        throw new Error(`Server error: ${errorData.error || response.statusText} (Status: ${response.status})`);
      } catch (jsonError) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
    }
    
    const data = await response.json();
    return data;
  } catch (error) {
    throw error;
  }
};

// Funzioni per la gestione dell'autenticazione
export const login = async (credentials) => {
  try {
    const response = await fetch(`${SERVER_URL}/api/sessions`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      credentials: 'include',
      body: JSON.stringify(credentials)
    });
    
    if (!response.ok) {
      // Estrazione errori dettagliati dal server
      try {
        const errorData = await response.json();
        
        // Handle the case where error is a string (from passport authentication)
        if (response.status === 401) {
          throw new Error("Wrong email or password");
        } else {
          throw new Error(`${errorData.error || response.statusText}`);
        }
      } catch (jsonError) {
        if (response.status === 401) {
          throw new Error("Wrong email or password");
        } else {
          throw new Error(`${errorData.error || response.statusText}`);
        }
      }
    }
    
    const user = await response.json();
    return user;
  } catch (error) {
    throw error;
  }
};

export const logout = async () => {
  try {
    const response = await fetch(`${SERVER_URL}/api/sessions/current`, {
      method: 'DELETE',
      credentials: 'include'
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    return true;
  } catch (error) {
    throw error;
  }
};

export const getCurrentUser = async () => {
  try {
    const response = await fetch(`${SERVER_URL}/api/sessions/current`, {
      credentials: 'include'
    });
    
    if (response.ok) {
      const user = await response.json();
      return user;
    } else {
      // Se lo stato è 401, l'utente non è autenticato (comportamento normale)
      if (response.status === 401) {
        return null;
      }
      // Altri errori dovrebbero essere gestiti
      throw new Error(`HTTP error! status: ${response.status}`);
    }
  } catch (error) {
    return null; // Restituisce null in caso di errore di rete
  }
};