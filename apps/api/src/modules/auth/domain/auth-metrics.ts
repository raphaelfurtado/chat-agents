/**
 * The business outcome of one auth flow run. Failure reasons are a closed list, so the metric
 * keeps a small, fixed cardinality; ids, emails and tokens never belong here.
 */
export type AuthEventRecord =
  | {
      event:
        | "sign_up"
        | "confirm_account"
        | "sign_in"
        | "sign_out"
        | "forgot_password"
        | "reset_password";
      outcome: "success";
    }
  | { event: "sign_up"; outcome: "failure"; reason: "email_already_registered" }
  | { event: "confirm_account"; outcome: "failure"; reason: "invalid_token" }
  | { event: "sign_in"; outcome: "failure"; reason: "invalid_credentials" | "unconfirmed" }
  | { event: "forgot_password"; outcome: "failure"; reason: "unknown_email" }
  | { event: "reset_password"; outcome: "failure"; reason: "invalid_token" };

/**
 * Counts auth flow outcomes for the dashboards. Unexpected exceptions are not recorded here:
 * they show up as 5xx in the HTTP metrics and as error logs.
 */
export abstract class AuthMetrics {
  abstract record(record: AuthEventRecord): void;
}
