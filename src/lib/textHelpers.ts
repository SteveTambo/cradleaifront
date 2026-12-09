// The backend's error copy still occasionally says "reward" (its balance
// field is literally named rewardPoints) but the product now calls this
// currency "tokens" everywhere in the UI. Rather than trust the server's
// wording verbatim, swap it here so what the user sees always matches the
// rest of the app — case-preserved so "Reward"/"reward"/"REWARD" all map
// to the right casing.
export function toTokenWording(message) {
  if (!message) return message;
  return message
    .replace(/rewards/gi, (m) => (m[0] === "R" ? "Tokens" : "tokens"))
    .replace(/reward/gi, (m) => (m[0] === "R" ? "Token" : "token"));
}
