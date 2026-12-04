// Secrets (API keys, mail password, Lichess token) kept encrypted for the current user only:
// Windows uses DPAPI; Linux uses the login keyring via libsecret (secret-tool), with an owner-only AES-256-GCM key file fallback.
const platform = require('./platform');
module.exports = {
  protect: platform.protect,
  unprotect: platform.unprotect,
  forget: platform.forget,
  backend: platform.secretBackend
};
