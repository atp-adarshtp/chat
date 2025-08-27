# Real-time Chat with MongoDB Authentication

A simple real-time chat application with user authentication and message persistence using MongoDB.

## Features

- ✅ User registration and login with secure password hashing
- ✅ Real-time messaging using Socket.IO
- ✅ Message persistence in MongoDB
- ✅ Session-based authentication
- ✅ Responsive design
- ✅ Load previous messages when joining chat

## Folder Structure

```
chat/
├── README.md              # This file
├── package.json           # Project configuration and dependencies
├── server.js              # Main server file with Express and Socket.IO
├── db.js                  # MongoDB connection and models
├── public/
│   ├── index.html         # Main chat page (requires login)
│   ├── login.html         # Login page
│   ├── signup.html        # Signup page
│   ├── style.css          # Styling for all pages
│   ├── login.js           # Login page functionality
│   ├── signup.js          # Signup page functionality
│   └── chat.js            # Chat page functionality
└── node_modules/          # Dependencies (auto-generated)
```

## Setup Instructions

### 1. Install MongoDB

**Windows:**
- Download and install MongoDB Community Server from [mongodb.com](https://www.mongodb.com/try/download/community)
- Start MongoDB service

**macOS:**
```bash
brew install mongodb-community
brew services start mongodb-community
```

**Linux (Ubuntu):**
```bash
sudo apt update
sudo apt install mongodb
sudo systemctl start mongodb
```

### 2. Install Node.js Dependencies

```bash
npm install
```

### 3. Start the Application

```bash
npm start
```

The server will start on `http://localhost:3000`

### 4. Access the Application

1. Open your browser and go to `http://localhost:3000/signup.html`
2. Create a new account
3. Login and start chatting!

## Database Schema

### Users Collection
```javascript
{
  username: String (unique, required),
  password: String (hashed, required),
  createdAt: Date
}
```

### Messages Collection
```javascript
{
  username: String (required),
  text: String (required),
  timestamp: Date
}
```

## API Endpoints

- `POST /api/signup` - Register new user
- `POST /api/login` - User login
- `POST /api/logout` - User logout
- `GET /api/messages` - Get recent messages

## How It Works

### Authentication Flow:
1. **Signup**: User creates account → Password hashed with bcrypt → Saved to MongoDB
2. **Login**: User authenticates → Password verified → Session created
3. **Chat Access**: Only authenticated users can access chat

### Real-time Chat:
1. **Socket.IO Connection**: Users connect via WebSocket after login
2. **Message Persistence**: All messages saved to MongoDB
3. **Real-time Broadcasting**: Messages sent to all connected users instantly
4. **Message History**: Previous messages loaded when joining chat

### Security Features:
- Password hashing with bcrypt
- Session-based authentication
- Input validation
- MongoDB injection protection (via Mongoose)

## Environment Variables

You can customize the MongoDB connection by setting:
```bash
MONGODB_URI=mongodb://localhost:27017/your_database_name
```

## Troubleshooting

**MongoDB Connection Error:**
- Make sure MongoDB is running
- Check if port 27017 is available
- Verify MongoDB installation

**Port 3000 Already in Use:**
- Change the port in server.js or kill existing processes
- Use: `taskkill /f /im node.exe` (Windows) or `pkill node` (Mac/Linux)

## Technologies Used

- **Backend**: Node.js, Express, Socket.IO
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: bcryptjs for password hashing
- **Frontend**: HTML, CSS, JavaScript
- **Real-time**: Socket.IO for WebSocket communication
