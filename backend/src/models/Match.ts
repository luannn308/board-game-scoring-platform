import mongoose, { Document, Schema } from "mongoose";

export interface IMatchImageAttachment {
    fileId: string;
    url: string;
    fileName: string;
    uploadedAt: Date;
}

export interface IMatch extends Document {
    group_id?: mongoose.Types.ObjectId;
    board_game_id: mongoose.Types.ObjectId;
    created_by?: mongoose.Types.ObjectId;
    play_date: Date;
    player_count: number;
    description?: string;
    description_search?: string;
    image_attachments: IMatchImageAttachment[];
    createdAt: Date;
    updatedAt: Date;
}

const matchImageAttachmentSchema = new Schema<IMatchImageAttachment>(
    {
        fileId: { type: String, required: true },
        url: { type: String, required: true },
        fileName: { type: String, required: true },
        uploadedAt: { type: Date, default: Date.now },
    },
    { _id: false },
);

const matchSchema = new Schema<IMatch>(
    {
        group_id: { type: Schema.Types.ObjectId, ref: "Group" },
        board_game_id: { type: Schema.Types.ObjectId, ref: "BoardGame", required: true },
        created_by: { type: Schema.Types.ObjectId, ref: "User" },
        play_date: { type: Date, default: Date.now },
        player_count: { type: Number, default: 0 },
        description: { type: String },
        description_search: { type: String },
        image_attachments: { type: [matchImageAttachmentSchema], default: [] },
    },
    { timestamps: true },
);

matchSchema.index({ group_id: 1, play_date: -1 });
matchSchema.index({ board_game_id: 1 });
matchSchema.index({ created_by: 1 });
matchSchema.index({ play_date: -1 });

export default mongoose.model<IMatch>("Match", matchSchema);
