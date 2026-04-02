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
            console.log(`Room ${roomId} created with topic "${topic}" and time "${time}"`);

        } catch (error) {
            socket.emit('error', 'Meet cannot be created');
        }
    });


    // active rooms
    const activeRoomsList = [];

    // ✅ JOIN ROOM
    socket.on('join-room', ({ roomId, userEmail }) => {
        try {
            console.log(`User ${userEmail} is trying to join room ${roomId}`);
            socket.join(roomId);

            // push room to active rooms
            if (!activeRooms[roomId]) {
                activeRoomsList.push({ roomId, users: [{ userId: socket.id, userEmail }] });
            }


            // push user to room
            if (activeRooms[roomId]) {
                activeRooms[roomId].users.push({ userId: socket.id, userEmail });
            }

            console.log(activeRoomsList);
            console.log(io.sockets.adapter.rooms.get(roomId).size)

            socket.emit('joined-room', { roomId });

            // ✅ notify others
            socket.broadcast.to(roomId).emit('user-joined', {
                userId: socket.id,
                userEmail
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