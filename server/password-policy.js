const common = new Set(['password','password1','password123','12345678','123456789','qwerty123','letmein123','admin123','welcome123']);
function validPassword(value) {
  return typeof value === 'string' && value.length >= 8 && Buffer.byteLength(value, 'utf8') <= 72 &&
    !/^\s*$/.test(value) && !/^\d+$/.test(value) && !/^(.)\1+$/u.test(value) && !common.has(value.toLowerCase());
}
const passwordError = 'Use at least 8 characters and at most 72 UTF-8 bytes. Avoid common or numeric-only passwords.';
module.exports = { validPassword, passwordError };
