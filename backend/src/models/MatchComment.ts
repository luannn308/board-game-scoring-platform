import mongoose, { Document, Schema } from "mongoose";

export interface IMatchComment extends Document {
    match_id: mongoose.Types.ObjectId;
    user_id: mongoose.Types.ObjectId;
    content: string;
    mentions: mongoose.Types.ObjectId[];
    createdAt: Date;
    updatedAt: Date;
}

const matchCommentSchema = new Schema<IMatchComment>(
    {
        match_id: { type: Schema.Types.ObjectId, ref: "Match", required: true },
        user_id: { type: Schema.Types.ObjectId, ref: "User", required: true },
        content: { type: String, required: true, trim: true, maxlength: 1000 },
        mentions: [{ type: Schema.Types.ObjectId, ref: "User" }],
    },
    { timestamps: true },
);

matchCommentSchema.index({ match_id: 1, createdAt: 1 });
matchCommentSchema.index({ mentions: 1 });

export default mongoose.model<IMatchComment>("MatchComment", matchCommentSchema);
