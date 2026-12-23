import { check, fail } from "k6";
import http from "k6/http";

const API_URL = `${__ENV.API_URL}/api/v1`;
const MAIL_SINK_URL = __ENV.MAIL_SINK_URL;
/** Every account of a run is created under this domain, which the runner deletes at the end. */
const EMAIL_DOMAIN = __ENV.EMAIL_DOMAIN;

export const PASSWORD = "k6-load-Passw0rd";

/**
 * Every endpoint of the API and the p95 (ms) accepted in the profiles with latency thresholds.
 * A run fails if one of them is not called, so add new endpoints here and to a scenario.
 */
export const ENDPOINTS = {
  "GET /health": 200,
  "GET /auth/session": 300,
  "POST /auth/sign-up": 2000,
  "POST /auth/confirm-account": 500,
  "POST /auth/sign-in": 2000,
  "POST /auth/sign-out": 500,
  "POST /auth/forgot-password": 500,
  "POST /auth/reset-password": 2500,
};

/**
 * Calls the API and checks the status. Only an unexpected status counts as `http_req_failed`, so
 * the 4xx provoked on purpose do not hide real failures.
 *
 * @param endpoint A key of `ENDPOINTS`.
 * @param options.session Session token to send; `null` (default) sends no cookie.
 */
export function call(endpoint, expectedStatus, { body, session = null } = {}) {
  const [method, path] = endpoint.split(" ");
  const response = http.request(method, API_URL + path, body ? JSON.stringify(body) : null, {
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(session ? { Cookie: `session=${session}` } : {}),
    },
    // An empty jar per request: the session only travels when a scenario passes it.
    jar: new http.CookieJar(),
    responseCallback: http.expectedStatuses(expectedStatus),
    tags: { target: "api", endpoint, name: endpoint },
  });

  check(response, { [`${endpoint} → ${expectedStatus}`]: (r) => r.status === expectedStatus });

  return response;
}

export function sessionOf(response) {
  return response.cookies.session?.[0]?.value ?? fail("No session cookie in the response");
}

/** Token of the link emailed to the account; the sink holds the request until it arrives. */
export function emailedToken(category, email) {
  const response = http.get(
    `${MAIL_SINK_URL}/token?category=${category}&to=${encodeURIComponent(email)}`,
    { tags: { target: "mail-sink", name: "mail-sink" } },
  );

  return response.status === 200 ? response.json("token") : fail(`No ${category} email arrived`);
}

export function newEmail(prefix) {
  const unique = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${unique}@${EMAIL_DOMAIN}`;
}

export function signUp(email) {
  return call("POST /auth/sign-up", 202, {
    body: {
      firstName: "Load",
      lastName: "Test",
      email,
      password: PASSWORD,
      passwordConfirmation: PASSWORD,
    },
  });
}

/** Signs up and confirms an account. Returns its session token. */
export function createAccount(email) {
  if (signUp(email).status !== 202) {
    fail("The sign-up was not accepted");
  }
  const token = emailedToken("account-confirmation", email);

  return sessionOf(call("POST /auth/confirm-account", 200, { body: { token } }));
}
