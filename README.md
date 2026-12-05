# Sandbox Biometrics Collector

This project is a web application for practising programming, built with **React**, **Express**, **MariaDB** and **Docker**. Students solve coding tasks in a browser editor and their code runs safely in an isolated Docker sandbox. With the student's consent the editor also records **how** they type: key timing, pastes and (soon) mouse movement, never the text itself. From that the app learns each student's personal typing profile and tells the teacher when a solution does not look like the student typed it. The teacher always makes the final decision, for example by asking for a short supervised retest in class.

#

# Features

### Student
1. **Coding tasks**
   - Tasks with description, examples and test cases; code runs in an isolated Python sandbox.
   - Tasks are marked solved after all tests pass.

2. **Typing profile**
   - The first three **calibration tasks** are solved in class, in a session the teacher opens. The student joins it with a 6-character code from the board.
   - After calibration the profile keeps growing with every solved task.
   - Tasks that collect typing data are locked until the student is calibrated. Tasks without data collection are always open.
   - Typing data is recorded only with consent. Students never see scores or verdicts.

### Teacher (admin)
1. **Task management** – create and edit tasks, test cases and starter code; choose which tasks collect typing data and which are calibration tasks.
2. **Supervised sessions** – open a class session, show the join code, see who joined and close it.
3. **Typing review** – a queue of solutions that did not match the student's profile, with a detailed explanation of which features differed and by how much. The teacher confirms the work, asks for a retest or adds a note. Every decision is kept in a history.
4. **User management** – accounts, consent and deleting a student's typing data on request.

#

# Preview

## Sign in
<img src="visuals_for_github/login.png">

#

## Task list
Calibration progress, the join code field and locked tasks.

<img src="visuals_for_github/problems.png">

#

## Code editor
<img src="visuals_for_github/editor.png">

#

## Admin – task editor
<img src="visuals_for_github/admin_problem.png">

#

## Admin – supervised session
<img src="visuals_for_github/admin_supervision.png">

#

## Admin – typing review queue
<img src="visuals_for_github/admin_reviews.png">

#

## Admin – why a solution was flagged
<img src="visuals_for_github/admin_review_detail.png">

#

## Dark mode and Slovak language
<img src="visuals_for_github/dark.png">

#

## Phone
<p>
  <img src="visuals_for_github/phone.png" width="300">
  <img src="visuals_for_github/phone-editor.png" width="300">
</p>

#

# How to run with Docker (recommended)
* Install [Docker Desktop](https://www.docker.com/products/docker-desktop/)
* In the project folder run
```
docker compose up -d --build
```
* The app runs on http://localhost:3000 and the API on http://localhost:1234
* The database is created and filled with demo tasks automatically on the first start
* Demo accounts are in `docker/db/02_seed.sql`. Their passwords are not in the repository; register your own account and make it an admin:
```
docker compose exec db mariadb -usbc -psbc_local_dev sbc -e "UPDATE users SET user_isValid = 1, user_isAdmin = 1 WHERE user_email = 'you@example.com'"
```
* Stop the app with `docker compose down`. `docker compose down -v` also **deletes the database**.

# How to start the application ( DEVELOPMENT VERSION )
* Install Node.js 20, MariaDB (or MySQL) and Docker
* Create a database and import `sandbox_biometrics_collector.sql`
* Build the Python sandbox image once
```
docker build -f server/Dockerfile.py -t py-runner server
```
* Open 2 terminals


* In first terminal go into **server** folder
```
cd server
npm install
```
* Create there **.env** file
```
PORT=1234

HOST=localhost
DEV=root
PASSWORD=
DATABASE=sbc

EMAIL_ADDRESS=your@email.com
EMAIL_PASSWORD=yourEmailAppPassword

SESSION_SECRET=long_string_of_at_least_32_random_characters
```
* Start the Express server
```
npm start
```
* In second terminal go into **client** folder and start React
```
cd client
npm install
npm start
```
* The app runs on http://localhost:3000

# Tests
```
cd server
npm test
```
```
cd client
npm test
```

# Privacy
* Only timing of keys is stored (which key and when), never the typed text. Pastes are stored as a length only.
* Nothing is recorded without the student's consent; consent can be withdrawn in the profile.
* Only the teacher (admin) sees the data, scores and explanations.
* The model only flags a solution; a teacher always decides.

# Technologies used
 * **Frontend:**
   - React
   - Material UI
   - Monaco Editor
   - i18next (English, Slovak)

 * **Backend**
   - Express.js
   - MariaDB
   - Docker (sandbox for running student code)

##
Feel free to reach out with any questions or issues. Happy coding! 💻
##
