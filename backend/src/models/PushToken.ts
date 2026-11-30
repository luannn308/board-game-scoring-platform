import mongoose, { Document, Schema } from "mongoose";

export interface IPushToken extends Document {
    user_id: mongoose.Types.ObjectId;
    token: string;
    provider: "FCM";
    user_agent?: string;
    last_used_at: Date;
    createdAt: Date;
    updatedAt: Date;
}

const pushTokenSchema = new Schema<IPushToken>(
    {
        user_id: { type: Schema.Types.ObjectId, ref: "User", required: true },
        token: { type: String, required: true },
        provider: { type: String, enum: ["FCM"], default: "FCM" },
        user_agent: { type: String },
        last_used_at: { type: Date, default: Date.now },
    },
    { timestamps: true },
);

pushTokenSchema.index({ token: 1 }, { unique: true });
pushTokenSchema.index({ user_id: 1, provider: 1 });

export default mongoose.model<IPushToken>("PushToken", pushTokenSchema);
