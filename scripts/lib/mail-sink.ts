import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";

const TOKEN_WAIT_MILLIS = 15_000;
const LATENCY_MILLIS = { min: 40, max: 180 };

type Waiter = (token: string) => void;

export interface MailSink {
  /** Emails received since the start, including the ones answered with a simulated failure. */
  received(): number;
  close(): Promise<void>;
}

/**
 * Stands in for the Mailtrap API during load tests. It accepts the emails, keeps the token of the
 * links and hands each one out once through `GET /token?to=<email>&category=<category>`, which
 * waits for the email to arrive.
 *
 * @param failureRate Share (0 to 1) of emails answered with a 500, as a flaky provider would.
 */
export async function startMailSink(port: number, failureRate: number): Promise<MailSink> {
  const tokens = new Map<string, string>();
  const waiters = new Map<string, Waiter>();
  let received = 0;

  async function receiveEmail(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const chunks: Buffer[] = [];
    for await (const chunk of request) {
      chunks.push(chunk as Buffer);
    }

    const mail = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
      to: { email: string }[];
      category: string;
      text: string;
    };
    const token = /[?&]token=([\w-]+)/.exec(mail.text)?.[1];
    received += 1;

    if (token) {
      const key = `${mail.category}:${mail.to[0]?.email}`;
      const waiter = waiters.get(key);

      if (waiter) {
        waiter(token);
      } else {
        tokens.set(key, token);
      }
    }

    const { min, max } = LATENCY_MILLIS;
    await new Promise((resolve) => setTimeout(resolve, min + Math.random() * (max - min)));

    if (Math.random() < failureRate) {
      json(response, 500, { success: false, errors: ["Simulated email provider failure"] });
    } else {
      json(response, 200, { success: true, message_ids: [String(received)] });
    }
  }

  function handOutToken(url: URL, response: ServerResponse): void {
    const key = `${url.searchParams.get("category")}:${url.searchParams.get("to")}`;
    const token = tokens.get(key);

    if (token) {
      tokens.delete(key);
      json(response, 200, { token });
      return;
    }

    const timeout = setTimeout(() => {
      waiters.delete(key);
      json(response, 404, { error: "No email arrived" });
    }, TOKEN_WAIT_MILLIS);

    waiters.set(key, (arrived) => {
      clearTimeout(timeout);
      waiters.delete(key);
      json(response, 200, { token: arrived });
    });
  }

  const server: Server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");

    if (request.method === "GET" && url.pathname === "/token") {
      handOutToken(url, response);
    } else if (request.method === "POST" && url.pathname.startsWith("/api/send")) {
      receiveEmail(request, response).catch(() => json(response, 400, { errors: ["Bad request"] }));
    } else {
      json(response, 404, { error: "Not found" });
    }
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });

  return {
    received: () => received,
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}

function json(response: ServerResponse, status: number, body: unknown): void {
  if (!response.headersSent) {
    response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
  }
}
