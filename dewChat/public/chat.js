// Check if user is logged in
const sessionId = localStorage.getItem('sessionId');
const username = localStorage.getItem('username');

if (!sessionId || !username) {
    // Redirect to login if not authenticated
    window.location.href = 'login.html';
}

// Get DOM elements
const messagesContainer = document.getElementById('messages');
const messageForm = document.getElementById('message-form');
const messageInput = document.getElementById('message-input');
const usernameDisplay = document.getElementById('username-display');
const logoutBtn = document.getElementById('logout-btn');
const userList = document.getElementById('user-list');
const refreshUsersBtn = document.getElementById('refresh-users-btn');
const currentChatUser = document.getElementById('current-chat-user');
const typingIndicator = document.getElementById('typing-indicator');

// Display username
usernameDisplay.textContent = username;

// Current chat state
let currentReceiver = null;
let typingTimeout = null;

// Connect to Socket.IO
const socket = io();

// Load users list
async function loadUsers() {
    try {
        const response = await fetch('/api/users');
        const users = await response.json();
        
        userList.innerHTML = '';
        
        users.forEach(user => {
            if (user.username !== username) {
                const userItem = document.createElement('div');
                userItem.className = 'user-item';
                userItem.innerHTML = `
                    <div class="username">${user.username}</div>
                    <div class="status">Click to chat</div>
                `;
                
                userItem.addEventListener('click', () => {
                    selectUser(user.username);
                });
                
                userList.appendChild(userItem);
            }
        });
    } catch (error) {
        console.error('Error loading users:', error);
    }
}

// Select a user to chat with
async function selectUser(receiverUsername) {
    currentReceiver = receiverUsername;
    currentChatUser.textContent = `Chatting with ${receiverUsername}`;
    
    // Update UI
    document.querySelectorAll('.user-item').forEach(item => {
        item.classList.remove('active');
        if (item.querySelector('.username').textContent === receiverUsername) {
            item.classList.add('active');
        }
    });
    
    // Enable message input
    messageInput.disabled = false;
    messageForm.querySelector('button').disabled = false;
    messageInput.focus();
    
    // Load conversation
    await loadConversation(receiverUsername);
}

// Load conversation with a specific user
async function loadConversation(otherUser) {
    try {
        const response = await fetch(`/api/conversation/${otherUser}?sessionId=${sessionId}`);
        const data = await response.json();
        
        messagesContainer.innerHTML = '';
        
        if (data.messages && data.messages.length > 0) {
            data.messages.forEach(message => {
                addMessage({
                    sender: message.sender,
                    receiver: message.receiver,
                    text: message.text,
                    time: new Date(message.timestamp).toLocaleTimeString()
                });
            });
        } else {
            addSystemMessage(`Start a conversation with ${otherUser}`);
        }
        
        scrollToBottom();
    } catch (error) {
        console.error('Error loading conversation:', error);
        addSystemMessage('Failed to load conversation');
    }
}

// Authenticate with the server
socket.emit('authenticate', { sessionId });

// Handle authentication response
socket.on('authenticated', (data) => {
    console.log('Authenticated as:', data.username);
    loadUsers();
});

socket.on('auth-error', (data) => {
    console.error('Authentication error:', data.error);
    alert('Authentication failed. Please login again.');
    localStorage.removeItem('sessionId');
    localStorage.removeItem('username');
    window.location.href = 'login.html';
});

// Handle incoming private messages
socket.on('private-message', (data) => {
    // Only show message if it's from the current chat user
    if (data.sender === currentReceiver || data.receiver === currentReceiver) {
        addMessage(data);
    }
});

// Handle typing indicators
socket.on('user-typing', (data) => {
    if (data.sender === currentReceiver) {
        typingIndicator.textContent = `${data.sender} is typing...`;
    }
});

socket.on('user-stop-typing', (data) => {
    if (data.sender === currentReceiver) {
        typingIndicator.textContent = '';
    }
});

// Handle form submission
messageForm.addEventListener('submit', (e) => {
    e.preventDefault();
    
    if (!currentReceiver) {
        alert('Please select a user to chat with');
        return;
    }
    
    const text = messageInput.value.trim();
    if (!text) return;
    
    // Send private message
    socket.emit('private-message', {
        receiver: currentReceiver,
        text: text
    });
    
    // Clear input
    messageInput.value = '';
});

// Handle typing events
messageInput.addEventListener('input', () => {
    if (!currentReceiver) return;
    
    // Send typing indicator
    socket.emit('typing', { receiver: currentReceiver });
    
    // Clear previous timeout
    if (typingTimeout) {
        clearTimeout(typingTimeout);
    }
    
    // Set timeout to stop typing indicator
    typingTimeout = setTimeout(() => {
        socket.emit('stop-typing', { receiver: currentReceiver });
    }, 1000);
});

// Handle logout
logoutBtn.addEventListener('click', async () => {
    try {
        // Send logout request to server
        await fetch('/api/logout', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ sessionId })
        });
    } catch (error) {
        console.error('Logout error:', error);
    }
    
    // Clear local storage and redirect
    localStorage.removeItem('sessionId');
    localStorage.removeItem('username');
    window.location.href = 'login.html';
});

// Handle refresh users button
refreshUsersBtn.addEventListener('click', () => {
    loadUsers();
});

// Function to add a chat message
function addMessage(data) {
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message-item';
    
    // Check if it's own message
    if (data.sender === username) {
        messageDiv.classList.add('own-message');
    }
    
    const headerDiv = document.createElement('div');
    headerDiv.className = 'message-header';
    
    const usernameSpan = document.createElement('span');
    usernameSpan.className = 'message-username';
    usernameSpan.textContent = data.sender;
    
    const timeSpan = document.createElement('span');
    timeSpan.className = 'message-time';
    timeSpan.textContent = data.time;
    
    const textDiv = document.createElement('div');
    textDiv.className = 'message-text';
    textDiv.textContent = data.text;
    
    headerDiv.appendChild(usernameSpan);
    headerDiv.appendChild(timeSpan);
    messageDiv.appendChild(headerDiv);
    messageDiv.appendChild(textDiv);
    
    messagesContainer.appendChild(messageDiv);
    scrollToBottom();
}

// Function to add a system message
function addSystemMessage(text) {
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message-item';
    messageDiv.style.borderLeftColor = '#28a745';
    messageDiv.style.backgroundColor = '#f8f9fa';
    messageDiv.style.textAlign = 'center';
    
    const textDiv = document.createElement('div');
    textDiv.className = 'message-text';
    textDiv.style.fontStyle = 'italic';
    textDiv.style.color = '#6c757d';
    textDiv.textContent = text;
    
    messageDiv.appendChild(textDiv);
    messagesContainer.appendChild(messageDiv);
    scrollToBottom();
}

// Function to scroll to bottom of messages
function scrollToBottom() {
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

// Handle Enter key in message input
messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        messageForm.dispatchEvent(new Event('submit'));
    }
});
