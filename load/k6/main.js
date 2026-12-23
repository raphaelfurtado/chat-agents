import { sleep } from "k6";
import {
  call,
  createAccount,
  emailedToken,
  ENDPOINTS,
  newEmail,
  PASSWORD,
  sessionOf,
  signUp,
} from "./api.js";
import { PROFILES } from "./profiles.js";

const profile = PROFILES[__ENV.PROFILE];

if (!profile) {
  throw new Error(`Unknown profile "${__ENV.PROFILE}". Use: ${Object.keys(PROFILES).join(", ")}`);
}

/**
 * Arrival rates instead of a fixed number of users: when the API slows down, requests keep
 * coming, as they would from real people. Rates are per minute to allow less than one per second.
 */
function scenario(exec, { start, stages, maxVUs }) {
  return {
    executor: "ramping-arrival-rate",
    exec,
    timeUnit: "1m",
    startRate: Math.round(start * 60),
    stages: stages.map(([seconds, rate]) => ({
      duration: `${seconds}s`,
      target: Math.round(rate * 60),
    })),
    preAllocatedVUs: Math.ceil(maxVUs / 4),
    maxVUs,
    gracefulStop: "30s",
  };
}

function thresholds() {
  const result = {
    "http_req_failed{target:api}": [profile.latencyThresholds ? "rate<0.01" : "rate<0.05"],
  };

  for (const [endpoint, p95] of Object.entries(ENDPOINTS)) {
    result[`http_reqs{endpoint:${endpoint}}`] = ["count>0"];
    // Without a limit the threshold always passes, but still puts the endpoint in the summary.
    result[`http_req_duration{endpoint:${endpoint}}`] = [
      profile.latencyThresholds ? `p(95)<${p95}` : "p(95)>=0",
    ];
  }

  return result;
}

export const options = {
  scenarios: {
    journey: scenario("journey", profile.journey),
    browse: scenario("browse", profile.browse),
    rejected: scenario("rejected", profile.rejected),
  },
  thresholds: thresholds(),
  setupTimeout: "3m",
  summaryTrendStats: ["med", "p(95)", "p(99)", "max"],
};

/** Accounts shared by the read-only scenario, plus one that never confirms its email. */
export function setup() {
  const sessions = Array.from({ length: profile.accounts }, () =>
    createAccount(newEmail("reader")),
  );
  const unconfirmedEmail = newEmail("unconfirmed");
  signUp(unconfirmedEmail);

  return { sessions, unconfirmedEmail };
}

/** The whole life of an account, through every auth endpoint. */
export function journey() {
  const email = newEmail("journey");
  const newPassword = `${PASSWORD}-2`;

  const firstSession = createAccount(email);
  call("GET /auth/session", 200, { session: firstSession });
  sleep(Math.random());
  call("POST /auth/sign-out", 204, { session: firstSession });
  call("GET /auth/session", 401, { session: firstSession });

  const session = sessionOf(
    call("POST /auth/sign-in", 200, { body: { email, password: PASSWORD } }),
  );
  call("GET /auth/session", 200, { session });
  sleep(Math.random());

  call("POST /auth/forgot-password", 202, { body: { email } });
  const token = emailedToken("password-reset", email);
  const reset = { token, password: newPassword, passwordConfirmation: newPassword };
  call("POST /auth/reset-password", 200, { body: reset });
  // The reset revokes the open sessions, and its token works only once.
  call("GET /auth/session", 401, { session });
  call("POST /auth/reset-password", 400, { body: reset });

  const lastSession = sessionOf(
    call("POST /auth/sign-in", 200, { body: { email, password: newPassword } }),
  );
  call("POST /auth/sign-out", 204, { session: lastSession });
}

/** Cheap reads, at a high rate. */
export function browse({ sessions }) {
  if (Math.random() < 0.3) {
    call("GET /health", 200);
  } else {
    call("GET /auth/session", 200, {
      session: sessions[Math.floor(Math.random() * sessions.length)],
    });
  }
}

const REJECTED_REQUESTS = [
  // Wrong password and unknown email look the same to the caller.
  ({ unconfirmedEmail }) =>
    call("POST /auth/sign-in", 401, { body: { email: unconfirmedEmail, password: "wrong" } }),
  () =>
    call("POST /auth/sign-in", 401, { body: { email: newEmail("unknown"), password: PASSWORD } }),
  ({ unconfirmedEmail }) =>
    call("POST /auth/sign-in", 403, { body: { email: unconfirmedEmail, password: PASSWORD } }),
  () => call("POST /auth/sign-in", 400, { body: { email: "" } }),
  // Accepted on purpose, so that nobody learns which emails are registered.
  ({ unconfirmedEmail }) => signUp(unconfirmedEmail),
  () => call("POST /auth/forgot-password", 202, { body: { email: newEmail("unknown") } }),
  () => call("POST /auth/sign-up", 400, { body: { email: "not-an-email" } }),
  () => call("POST /auth/confirm-account", 400, { body: { token: "invalid-token" } }),
  () => call("POST /auth/forgot-password", 400, { body: { email: "not-an-email" } }),
  () =>
    call("POST /auth/reset-password", 400, {
      body: { token: "invalid-token", password: PASSWORD, passwordConfirmation: PASSWORD },
    }),
  () => call("GET /auth/session", 401),
  () => call("POST /auth/sign-out", 401),
];

/** Requests the API must refuse (or accept without effect), to feed the failure panels. */
export function rejected(data) {
  REJECTED_REQUESTS[Math.floor(Math.random() * REJECTED_REQUESTS.length)](data);
}
