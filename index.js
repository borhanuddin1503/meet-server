const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();

app.use(cors());
app.use(express.json());

const server = http.createServer(app);

const io = new Server(server, {
    cors: { origin: "*" }
});

// 🔥 In-memory store (learning purpose)
const activeRooms = {};

io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    // ✅ CREATE ROOM
    socket.on('create-room', ({ roomId, topic, time }) => {
        try {
            if (activeRooms[roomId]) {
                socket.emit('error', 'Room already exists');
                return;
            }

            activeRooms[roomId] = {
                topic,
                time,
                users: []
            };

            socket.emit('success', 'Meet created successfully');

        } catch (error) {
            socket.emit('error', 'Meet cannot be created');
        }
    });

    // ✅ JOIN ROOM
    socket.on('join-room', ({ roomId, userName }) => {
        try {
            if (!activeRooms[roomId]) {
                socket.emit('error', 'Room does not exist');
                return;
            }

            socket.join(roomId);

            const users = activeRooms[roomId].users;

            // ✅ prevent duplicate user
            const alreadyExists = users.find(u => u.userId === socket.id);

            if (!alreadyExists) {
                users.push({
                    userId: socket.id,
                    userName
                });
            }

            // ✅ send ONLY other users
            const otherUsers = users.filter(
                user => user.userId !== socket.id
            );

            socket.emit("existing-users", otherUsers);

            socket.emit('success', `Joined ${roomId}`);

            // ✅ notify others
            socket.to(roomId).emit('user-joined', {
                userId: socket.id,
                userName
            });

        } catch (error) {
            socket.emit('error', error.message);
        }
    });

    // ================= SIGNALING =================

    socket.on("send-offer", ({ offer, to }) => {
        io.to(to).emit("receive-offer", {
            offer,
            from: socket.id,
        });
    });

    socket.on("send-answer", ({ answer, to }) => {
        io.to(to).emit("receive-answer", {
            answer,
            from: socket.id,
        });
    });

    socket.on("send-ice", ({ candidate, to }) => {
        io.to(to).emit("receive-ice", {
            candidate,
            from: socket.id,
        });
    });

    // ================= DISCONNECT =================

    socket.on("disconnect", () => {
        console.log("User disconnected:", socket.id);

        for (const roomId in activeRooms) {
            const room = activeRooms[roomId];

            // ✅ remove user
            room.users = room.users.filter(
                user => user.userId !== socket.id
            );

            // ✅ notify others
            socket.to(roomId).emit("user-left", socket.id);

            // ✅ delete empty room (important)
            if (room.users.length === 0) {
                delete activeRooms[roomId];
                console.log(`Room ${roomId} deleted`);
            }
        }
    });
});

// ================= ROUTE =================

app.get('/', (req, res) => {
    res.send('Hello world! , I am Borhan 🚀');
});

// ================= SERVER =================

server.listen(5000, () => {
    console.log(`Server running on port 5000`);
});