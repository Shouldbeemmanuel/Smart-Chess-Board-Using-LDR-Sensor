// A browser cannot receive UDP, so the board cannot be reached from the web version.
export const PORT = 5005;

export function startLink({ onStatus }) {
  onStatus({
    state: "unavailable",
    message: "A web browser cannot receive the board's UDP broadcasts. Use the phone app (development build).",
  });
  return () => {};
}
