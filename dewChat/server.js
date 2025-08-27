const path = require('path');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const bcrypt = require('bcryptjs');
const { User, Conversation, Message } = require('./db');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Middleware to parse JSON and serve static files
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Store active sessions and user socket mappings
const activeSessions = new Map();
const userSockets = new Map(); // username -> socket.id

// Routes for authentication
app.post('/api/signup', async (req, res) => {
    try {
        const { username, password } = req.body;
        
        // Check if username already exists
        const existingUser = await User.findOne({ username });
        if (existingUser) {
            return res.status(400).json({ error: 'Username already exists' });
        }
        
        // Hash the password
        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(password, saltRounds);
        
        // Create new user
        const newUser = new User({
            username,
            password: hashedPassword
        });
        
        await newUser.save();
        res.json({ message: 'User created successfully' });
        
    } catch (error) {
        console.error('Signup error:', error);
        res.status(500).json({ error: 'Server error during signup' });
    }
});

app.post('/api/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        
        // Find user in database
        const user = await User.findOne({ username });
        
        if (!user) {
            return res.status(401).json({ error: 'Invalid username or password' });
        }
        
        // Check password
        const isPasswordValid = await bcrypt.compare(password, user.password);
        
        if (!isPasswordValid) {
            return res.status(401).json({ error: 'Invalid username or password' });
        }
        
        // Create session
        const sessionId = Math.random().toString(36).substring(2);
        activeSessions.set(sessionId, username);
        
        res.json({ 
            message: 'Login successful',
            sessionId,
            username 
        });
        
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Server error during login' });
    }
});

app.post('/api/logout', (req, res) => {
    const { sessionId } = req.body;
    const username = activeSessions.get(sessionId);
    if (username) {
        userSockets.delete(username);
    }
    activeSessions.delete(sessionId);
    res.json({ message: 'Logged out successfully' });
});

// API to get all users (for chat list)
app.get('/api/users', async (req, res) => {
    try {
        const users = await User.find({}, 'username createdAt').sort({ username: 1 });
        res.json(users);
    } catch (error) {
        console.error('Error fetching users:', error);
        res.status(500).json({ error: 'Failed to fetch users' });
    }
});

// API to get conversation between two users
app.get('/api/conversation/:otherUser', async (req, res) => {
    try {
        const { sessionId } = req.query;
        const currentUser = activeSessions.get(sessionId);
        const otherUser = req.params.otherUser;
        
        if (!currentUser) {
            return res.status(401).json({ error: 'Not authenticated' });
        }
        
        // Find or create conversation
        let conversation = await Conversation.findOne({
            participants: { $all: [currentUser, otherUser] }
        });
        
        if (!conversation) {
            conversation = new Conversation({
                participants: [currentUser, otherUser]
            });
            await conversation.save();
        }
        
        // Get messages for this conversation
        const messages = await Message.find({ conversationId: conversation._id })
            .sort({ timestamp: 1 })
            .lean();
        
        res.json({
            conversationId: conversation._id,
            messages: messages
        });
        
    } catch (error) {
        console.error('Error fetching conversation:', error);
        res.status(500).json({ error: 'Failed to fetch conversation' });
    }
});

// Socket.IO connection handling
io.on('connection', (socket) => {
    console.log('A user connected:', socket.id);
    
    // Store user info in socket
    socket.userData = { username: null, sessionId: null };
    
    // Handle authentication
    socket.on('authenticate', (data) => {
        const { sessionId } = data;
        const username = activeSessions.get(sessionId);
        
        if (username) {
            socket.userData.username = username;
            socket.userData.sessionId = sessionId;
            userSockets.set(username, socket.id);
            socket.emit('authenticated', { username });
            console.log(`User ${username} authenticated`);
        } else {
            socket.emit('auth-error', { error: 'Invalid session' });
        }
    });
    
    // Handle private messages
    socket.on('private-message', async (data) => {
        if (!socket.userData.username) {
            socket.emit('error', { error: 'Not authenticated' });
            return;
        }
        
        try {
            const { receiver, text } = data;
            const sender = socket.userData.username;
            
            // Find or create conversation
            let conversation = await Conversation.findOne({
                participants: { $all: [sender, receiver] }
            });
            
            if (!conversation) {
                conversation = new Conversation({
                    participants: [sender, receiver]
                });
                await conversation.save();
            }
            
            // Save message to database
            const newMessage = new Message({
                conversationId: conversation._id,
                sender,
                receiver,
                text
            });
            
            await newMessage.save();
            
            const messageData = {
                conversationId: conversation._id,
                sender,
                receiver,
                text,
                timestamp: newMessage.timestamp,
                time: new Date().toLocaleTimeString()
            };
            
            // Send to sender
            socket.emit('private-message', messageData);
            
            // Send to receiver if online
            const receiverSocketId = userSockets.get(receiver);
            if (receiverSocketId) {
                io.to(receiverSocketId).emit('private-message', messageData);
            }
            
        } catch (error) {
            console.error('Error saving private message:', error);
            socket.emit('error', { error: 'Failed to send message' });
        }
    });
    
    // Handle user typing
    socket.on('typing', (data) => {
        const { receiver } = data;
        const sender = socket.userData.username;
        
        const receiverSocketId = userSockets.get(receiver);
        if (receiverSocketId) {
            io.to(receiverSocketId).emit('user-typing', { sender });
        }
    });
    
    // Handle stop typing
    socket.on('stop-typing', (data) => {
        const { receiver } = data;
        const sender = socket.userData.username;
        
        const receiverSocketId = userSockets.get(receiver);
        if (receiverSocketId) {
            io.to(receiverSocketId).emit('user-stop-typing', { sender });
        }
    });
    
    // Handle disconnection
    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
        if (socket.userData.username) {
            userSockets.delete(socket.userData.username);
        }
    });
});

// Start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
    console.log('Make sure MongoDB is running on localhost:27017');
});