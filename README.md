[![Review Assignment Due Date](https://classroom.github.com/assets/deadline-readme-button-22041afd0340ce965d47ae6ef1cefeee28c7c493a6346c4f15d667ab976d596c.svg)](https://classroom.github.com/a/4NgFJDM8)
# Exam #3: "Indovina la frase"
## Student: s334171 LUCA PRINSI 

## React Client Application Routes

- Route `/`: home page of the game, it contains the rules of the game (for logged users and for guests) and the start button, if the amount of money is bigger than zero, otherwise game can't be started.
- Route `/game`: page for play the game, it shows a grid for the phase to guess, it provides the letters button and a form for try to guess the phrase. In the upper part of the page it is shown the coins available and the time remaining.
- Route `/login`: page for logging-in, it's a form with email and password, in case of wrong input it shows the message "Wrong email or password" (I used "or" in order to protect players privacy).

## API Server

- GET `/api/game/new`
  - request parameters:  
  None.
  - response body content:  
  The respons containt only the phrase to guess with "_" (underscore) instead of the letters so that the client know how long are the words without knowing it.  
  *Response example*  
  {  
  "text": "___ _____ ____ _______ ___ ____"  
  }

- POST `/api/game/guess-letter`
  - request parameters and request body content:  
  There are no parameters. The request body contains only the field "letter", that is the consonant guessed.  
  *Request example*  
  {  
  "letter": "R"  
  }  
  - response body content:
  It contains the phrase with only the guessed letters and a fiels "correct" that indicates the correctness of the consonant just guessed.  
  *Response example*  
  {  
  "text": "___ __R__ __R_ _______ ___ __R_",  
  "correct": true  
  }  

- POST `/api/game/guess-vowel`
  - request parameters and request body content:  
  Similarly to the previous one, there are no parameters. The request body contains only the field "vowel", that is the vowel guessed.  
  *Request example*  
  {  
  "phrase": "TIME FLIES WHEN YOU ARE HAVING FUN"  
  }  
  - response body content:
  There are two case, if the guess was right, client receive the solution and the field "correct" set to true, otherwise, it receive the pharse with only the guessed letters and the field "correct" set to false. If the user is logged-in, there is an additional field "coins" that show how many coins ramaining has the player (to be sure the client and server are aligned)  
  *Response example (wrong guess, no login)*  
  {  
  "text": "___ _____ ____ _______ ___ ____",  
  "correct": false  
  }  
  *Response example (correct guess, logged player)*  
  {  
  "text": "TIME FLIES WHEN YOU ARE HAVING FUN",  
  "correct": true,  
  "coins": 147  
  }  


- POST `/api/game/guess-phrase`
  - request parameters and request body content:  
  Similarly to the previous ones, there are no parameters. The request body contains the field "phrase", that is the phare guessed (note that is in upper case).  
  *Request example*  
  {  
  "phrase": "TIME FLIES WHEN YOU ARE HAVING FUN"  
  }  
  - response body content:
  It contains the field "text" that is the phrase with only the guessed letters, the field "correct" is not present beacuse not necessary.  
  *Response example*  
  {  
  "text": "__I_ I_ _ ______ _______ ___ ___ ___ ______ I_"  
  }  

- DELETE `/api/game`
  - request parameters:  
  There no parameters.  
  - response body content:  
  If user is leaving the game, the response body is empy, but is the request to leave arrive after the time expire, the body will contains the solution to show (because client sent a request for abandon the game when the time expire and it has to show the solution).  

*APIS TO HANDLE LOGIN AND LOGOUT*  

- POST `/api/sessions`
  - request parameters and request body content:  
  There are no parameters, the request body conteins the credentials for logging-in (email and password).  
  *Request example*  
  {  
  "email": "user1@polito.it",  
  "password": "password"  
  }  
  - response body content:
  In case of succesfull loging, the response body contains information about the user (id, email, name and coins), otherwise the response contains an error.  
  *Response example*  
  {  
  "id": 4,  
  "email": "user4@polito.it",  
  "name": "Alessia",  
  "coins": 287  
  }  

- GET `/api/sessions/current`
  - request parameters:  
  None. It just ask to the server if the user is still logged in.  
  - response body content:
  If the user is still logged-id, the response body contains information about the user (id, email, name and coins), otherwise the response contains an error.  
  *Response example*  
  {  
  "id": 4,  
  "email": "user4@polito.it",  
  "name": "Alessia",  
  "coins": 287  
  }  

- DELETE `/api/sessions/current`
  - request parameters:  
  There aren't parameters or body fields. The server know the credential of the user thanks to the session.
  - response body content  
  There is no response body, the result are comunicated using HTTP code.  


## Database Tables

- Table `phrases`  
  Used for store the phrases, it has columns: id, text (phrase in upper case).  
  *example*  
  (1, "TIME FLIES WHEN YOU ARE HAVING FUN")

- Table `users`  
  Contains the information about the user, password are being combined with salt and hashed, it has columns: id, email, name, coins, gamePlayed, hash, salt.  
  *example*  
  (1, "user1@polito.it", Mario, 100, 0, "c51231ac9d635fabca64f7f74614d520ec81a831454b1d0dc56a2fdac04610fe", "33eb646b2e6d17f8")  


## Main React Components

- `NavHeader` (in `NavHeader.mjs`): This is the navbar of the page and it reamins the same during the user navigation in the site. It shows the name of the game, that is also a link for the homepage. It also contains the `UserInfo` component that shows the user's name, the coins owned by the logged-in user and the Logout button. If the user is not logged-in, `UserInfo` only show the button for Login.  
  
- `Home` (in `Home.mjs`): This is the homepage of the site, it's the first page the user see when land on the site or perform login. It contain a generic welcome message, a button for start plaing and the rules of the game (for guests and for logge-in users). In case the user has zero coins, the game cannot be started and a message appears to inform the player.  
  
- `Login` (in `Login.mjs`): This is the page for performing log-in. Is consists in React Card containing a form with email and password. In case of wrong credentials, a message appears to inform the user.
  
- `Game` (in `Game.mjs`): The core element of the site, this is the component where the player play. In the upper part of the component there is the timer and the amount of coins available to use (if the user is logged-id), an Abandon button is also available for leave the game (when the time expires, "Start new game" and "Home" button appairs). In the main section of the component there is a grid showing the phrase to guess (it is empty in the beginnig and will be filled with the letters correctly guessed). To perform the letters guess, players have to use the Consonants and Vowels buttons. The cost of each letter is shown if the player is logged-id. This element also provide a form field for guess the phrase and a message appears to inform the player on the result.


## Screenshots

*Game as a guest*  
![Screenshot game guest](./img/image.png)  
*Game as a logged-in player*  
![Screenshot game user logged](./img/image-1.png)


## Users Credentials

| Email             | Password    | Games Played | Coins |
|-------------------|-------------|--------------|-------|
| "user1@polito.it" | "password"  | 0            | 100   |
| "user2@polito.it" | "password"  | 4            | 0     |
| "user3@polito.it" | "password"  | 9            | 35    |
| "user4@polito.it" | "password"  | 160          | 7192  |
