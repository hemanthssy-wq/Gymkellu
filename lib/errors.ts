type ErrorLike = { message?: string; code?: string; status?: number };

/** Turns database, sign-in and network errors into a sentence a person can act on. */
export function friendlyError(error: unknown, fallback = "Something went wrong. Please try again."): string {
  const { message = "", code = "" } = (error ?? {}) as ErrorLike;
  if (isNetworkError(error)) return "We can't reach the server. Check your internet connection and try again.";
  switch (code) {
    case "P0001":
    case "P0002":
      return message; // Written by our own database functions.
    case "42501":
      return "You don't have permission to do that.";
    case "23505":
      return message.includes("scheduled_workouts_one_per_day")
        ? "There is already a workout for that person on that day. Edit or move that one instead."
        : "That already exists. Choose a different name.";
    case "23503":
      return message.includes("workout_sessions")
        ? "Somebody has already trained this workout, so it can't be deleted."
        : "This is still being used somewhere else, so it can't be deleted.";
    case "23514":
    case "22P02":
      return "One of the values isn't allowed. Check the form and try again.";
    case "invalid_credentials":
      return "That email and password don't match. Try again, or reset your password.";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "Too many attempts. Wait a few minutes and try again.";
    case "same_password":
      return "That is already your password. Choose a new one.";
    case "weak_password":
      return "That password is too easy to guess. Choose a longer one.";
    case "email_exists":
      return "That email already has an account.";
    case "otp_expired":
      return "This link has expired or was already used. Ask your admin for a new one.";
    default:
      return fallback;
  }
}

export function isNetworkError(error: unknown) {
  const { message = "", status, code } = (error ?? {}) as ErrorLike;
  return (
    !code &&
    (status === 0 || (status !== undefined && status >= 502 && status <= 504) ||
      /fetch failed|failed to fetch|networkerror|load failed|network request failed/i.test(message))
  );
}
