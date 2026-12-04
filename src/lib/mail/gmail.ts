import { google } from "googleapis";
import { AppError } from "../errors";
import { hasGmail, senderEmail, senderName } from "../env";

function client() {
  if (!hasGmail()) {
    throw new AppError(
      "gmail_not_configured",
      "Gmail credentials are missing. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_REFRESH_TOKEN in .env.local.",
      409,
    );
  }
  const auth = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
  );
  auth.setCredentials({ refresh_token: process.env.GOOGLE_REFRESH_TOKEN });
  return google.gmail({ version: "v1", auth });
}

function b64url(input: string): string {
  return Buffer.from(input, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export async function sendMail(args: {
  to: string;
  subject: string;
  body: string;
  threadId?: string | null;
  unsubUrl: string;
}): Promise<{ messageId: string; threadId: string }> {
  const gmail = client();
  const headers = [
    `From: ${senderName()} <${senderEmail()}>`,
    `To: ${args.to}`,
    `Subject: =?UTF-8?B?${Buffer.from(args.subject, "utf8").toString("base64")}?=`,
    `List-Unsubscribe: <${args.unsubUrl}>`,
    "List-Unsubscribe-Post: List-Unsubscribe=One-Click",
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: 8bit",
  ].join("\r\n");

  const res = await gmail.users.messages.send({
    userId: "me",
    requestBody: {
      raw: b64url(`${headers}\r\n\r\n${args.body}`),
      threadId: args.threadId ?? undefined,
    },
  });

  return {
    messageId: res.data.id ?? "",
    threadId: res.data.threadId ?? "",
  };
}

export type ThreadMessage = {
  id?: string | null;
  snippet?: string | null;
  payload?: { headers?: { name?: string | null; value?: string | null }[] | null } | null;
};

export async function getThreadMessages(threadId: string): Promise<ThreadMessage[]> {
  const gmail = client();
  const res = await gmail.users.threads.get({
    userId: "me",
    id: threadId,
    format: "metadata",
    metadataHeaders: ["From", "To", "Subject"],
  });
  return (res.data.messages ?? []) as ThreadMessage[];
}

export function header(msg: ThreadMessage, name: string): string {
  const h = (msg.payload?.headers ?? []).find(
    (x) => (x.name ?? "").toLowerCase() === name.toLowerCase(),
  );
  return h?.value ?? "";
}
