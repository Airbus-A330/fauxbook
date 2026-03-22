/**
 * Writes a consistently formatted log line.
 *
 * @param {string} level - The log level label.
 * @param {string} scope - The subsystem label.
 * @param {string} message - The message body.
 * @returns {void}
 */
function log(level, scope, message) {
  const rendered = `[${level}] ${scope}: ${message}`;

  if (level === "ERROR") {
    console.error(rendered);
    return;
  }

  if (level === "WARN") {
    console.warn(rendered);
    return;
  }

  console.log(rendered);
}

/**
 * Logs an informational message.
 *
 * @param {string} scope - The subsystem label.
 * @param {string} message - The message body.
 * @returns {void}
 */
function info(scope, message) {
  log("INFO", scope, message);
}

function warn(scope, message) {
  return;
}
