import { Server } from "socket.io";
import { Server as HttpServer } from "http";
import jwt from "jsonwebtoken";
import User from "../models/User";

let io: Server | null = null;

export const initRealtime = (server: HttpServer) => {
    io = new Server(server, {
        cors: {
            origin: process.env.CLIENT_ORIGIN || "*",
            methods: ["GET", "POST"],
        },
    });

    io.use(async (socket, next) => {
        const token = socket.handshake.auth?.token;
        if (!token || typeof token !== "string") {
            return next(new Error("Unauthorized"));
        }

        try {
            const decoded: any = jwt.verify(token, process.env.JWT_SECRET || "fallback-secret");
            const user = await User.findById(decoded.id).select("_id");
            if (!user) return next(new Error("Unauthorized"));
            socket.data.userId = user._id.toString();
            next();
        } catch {
            next(new Error("Unauthorized"));
        }
    });

    io.on("connection", (socket) => {
        console.log(`[Realtime] connected socket=${socket.id} user=${socket.data.userId}`);

        socket.on("match:join", (matchId: string) => {
            if (!matchId) return;
            socket.join(getMatchRoom(matchId));
            console.log(`[Realtime] socket=${socket.id} joined ${getMatchRoom(matchId)}`);
        });

        socket.on("match:leave", (matchId: string) => {
            if (!matchId) return;
            socket.leave(getMatchRoom(matchId));
            console.log(`[Realtime] socket=${socket.id} left ${getMatchRoom(matchId)}`);
        });

        socket.on("disconnect", (reason) => {
            console.log(`[Realtime] disconnected socket=${socket.id} reason=${reason}`);
        });
    });

    return io;
};

export const getMatchRoom = (matchId: string) => `match:${matchId}`;

export const emitMatchCommentCreated = (matchId: string, comment: unknown) => {
    console.log(`[Realtime] emit match:comment-created room=${getMatchRoom(matchId)}`);
    io?.to(getMatchRoom(matchId)).emit("match:comment-created", comment);
};

export const emitMatchCommentDeleted = (matchId: string, commentId: string) => {
    console.log(`[Realtime] emit match:comment-deleted room=${getMatchRoom(matchId)}`);
    io?.to(getMatchRoom(matchId)).emit("match:comment-deleted", { matchId, commentId });
};
