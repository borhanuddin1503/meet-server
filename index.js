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

const activeRooms = {};

io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    // ✅ CREATE ROOM
    socket.on('create-room', ({ roomId, topic, time }) => {
        try {
            activeRooms[roomId] = { topic, users: [], time };
            socket.emit('success', 'Meet created successfully');
        } catch (error) {
            socket.emit('error', 'Meet cannot be created');
        }
    });

    // ✅ JOIN ROOM
    socket.on('join-room', ({ roomId, userId, userName }) => {
        try {
            if (!activeRooms[roomId]) {
                socket.emit('error', 'Room does not exist');
                return;
            }

            socket.join(roomId);

            // ✅ push user
            activeRooms[roomId].users.push({
                userId: socket.id,
                userName
            });

            // ✅ send existing users (IMPORTANT FIX)
            socket.emit("existing-users", activeRooms[roomId].users);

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

    // SIGNALING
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

    // ✅ DISCONNECT FIX
    socket.on("disconnect", () => {
        console.log("User disconnected:", socket.id);

        for (const roomId in activeRooms) {
            activeRooms[roomId].users =
                activeRooms[roomId].users.filter(
                    user => user.userId !== socket.id
                );

            socket.to(roomId).emit("user-left", socket.id);
        }
    });
});

app.get('/', (req, res) => {
    res.send('Hello world! , i am borhan');
});

server.listen(5000, () => {
    console.log(`Server running on port 5000`);
});