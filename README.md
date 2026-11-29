# TaskFlow – Project Management & Team Collaboration Platform

TaskFlow is a full-stack project management and team collaboration application designed to help users organize projects, manage tasks, track progress, and collaborate efficiently through a structured workspace.

Built with React, Node.js, Express.js, and SQLite, TaskFlow provides an intuitive interface for managing project activities and keeping tasks organized.

# Features

- "User Authentication" : Secure user registration and login.
- "Project Management" : Create and manage projects in one place.
- "Task Management" : Create, update, and organize project tasks.
- "Task Assignment" : Assign tasks within projects.
- "Task Status Tracking" : Track progress through To Do, In Progress, and Completed stages.
- "Comments" : Add comments to tasks for better collaboration.
- "Interactive Dashboard" : View and manage project activities through a user-friendly interface.

# Tech Stack

Frontend:- 
- React.js
- JavaScript
- HTML5
- CSS3
- Vite

Backend:-
- Node.js
- Express.js
- REST APIs
- Express Session

Database:-
- SQLite
- sql.js

Development Tools:-
- Visual Studio Code
- Git & GitHub
- npm

# Project Structure

TaskFlow/
│
├── client/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   ├── index.css
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
│
├── server/
│   ├── server.js
│   ├── package.json
│   └── package-lock.json
│
├── .gitignore
└── README.md

# Installation & Setup

Follow these steps to run TaskFlow locally.

1. Clone the Repository

git clone https://github.com/67akshu/TaskFlow.git

2. Navigate to the Project

cd TaskFlow

3. Setup the Backend

cd server
npm install

Configure your environment variables in a `.env` file. Set a secure session secret:

env
SESSION_SECRET=your_secure_random_secret
PORT=3000

Start the backend:

npm start

The backend runs at:

`http://localhost:3000`

4. Setup the Frontend

Open another terminal:

cd TaskFlow/client
npm install
npm run dev

The frontend runs at:

http://localhost:5173

# Security

- Passwords are hashed before being stored.
- Session-based authentication is used.
- Environment variables are used for sensitive configuration.
- Local database files and environment files are excluded from version control.

# Project Objective

The main objective of TaskFlow is to simplify project and task management by providing a centralized platform where users can organize projects, track task progress, and manage collaboration more efficiently.

# Developer

"Aakanksha Agrawal"

B.Tech – Computer Science & Engineering

GitHub: [67akshu](https://github.com/67akshu)


-If you find this project interesting, consider giving it a star!
