import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import PushToken from "../models/PushToken";

let firebaseInitialized = false;
let firebaseInitAttempted = false;

const initFirebaseAdmin = () => {
    if (firebaseInitialized) return true;
    if (firebaseInitAttempted) return false;

    firebaseInitAttempted = true;

    try {
        if (getApps().length > 0) {
            firebaseInitialized = true;
            return true;
        }

        const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
        if (serviceAccountJson) {
            initializeApp({
                credential: cert(JSON.parse(serviceAccountJson)),
            });
        } else {
            initializeApp({
                credential: applicationDefault(),
                projectId: process.env.FIREBASE_PROJECT_ID,
            });
        }

        firebaseInitialized = true;
        console.log("[FCM] Firebase Admin initialized");
        return true;
    } catch (error: any) {
        console.warn(`[FCM] Push disabled: ${error?.message || "Firebase Admin init failed"}`);
        return false;
    }
};

export const saveFcmTokenLogic = async (userId: string, token: string, userAgent?: string) => {
    const sanitizedToken = String(token || "").trim();
    if (!sanitizedToken) throw new Error("FCM token is required");

    const result = await PushToken.findOneAndUpdate(
        { token: sanitizedToken },
        {
            user_id: userId,
            token: sanitizedToken,
            provider: "FCM",
            user_agent: userAgent,
            last_used_at: new Date(),
        },
        { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
    );

    return result;
};

export const deleteFcmTokenLogic = async (userId: string, token: string) => {
    const sanitizedToken = String(token || "").trim();
    if (!sanitizedToken) throw new Error("FCM token is required");

    const result = await PushToken.deleteOne({
        user_id: userId,
        token: sanitizedToken,
        provider: "FCM",
    });

    return { deletedCount: result.deletedCount || 0 };
};

export const sendPushToUsers = async (
    userIds: string[],
    payload: {
        title: string;
        body: string;
        data?: Record<string, string>;
    },
) => {
    const uniqueUserIds = [...new Set(userIds.filter(Boolean).map(String))];
    if (uniqueUserIds.length === 0) return;
    if (!initFirebaseAdmin()) return;

    const pushTokens = await PushToken.find({ user_id: { $in: uniqueUserIds }, provider: "FCM" }).lean();
    const tokens = [...new Set(pushTokens.map((item) => item.token).filter(Boolean))];
    if (tokens.length === 0) return;

    const response = await getMessaging().sendEachForMulticast({
        tokens: tokens.slice(0, 500),
        data: {
            ...(payload.data || {}),
            title: payload.title,
            body: payload.body,
        },
        webpush: {
            fcmOptions: {
                link: payload.data?.url || "/",
            },
        },
    });

    const invalidTokens = response.responses
        .map((result: { error?: { code?: string } }, index: number) => {
            const code = result.error?.code || "";
            if (code.includes("registration-token-not-registered") || code.includes("invalid-registration-token")) {
                return tokens[index];
            }
            return "";
        })
        .filter(Boolean);

    if (invalidTokens.length > 0) {
        await PushToken.deleteMany({ token: { $in: invalidTokens } });
    }

    console.log(`[FCM] sent=${response.successCount} failed=${response.failureCount}`);
};
