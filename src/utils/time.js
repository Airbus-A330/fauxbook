/**
 * Converts a timestamp into a casual social-media-style relative label.
 *
 * @param {Date} date - The timestamp to format.
 * @returns {string} A human-readable relative time label.
 */
function formatRelativeTimeFromDate(date) {
  // Compare against the current time so the label always reads like a live feed.
  const now = Date.now();
  const differenceInMilliseconds = Math.max(0, now - date.getTime());
  const differenceInMinutes = Math.floor(differenceInMilliseconds / (1000 * 60));

  if (differenceInMinutes < 1) {
    // Very recent posts get the most immediate label.
    return "Just now";
  }

  if (differenceInMinutes < 60) {
    // Minutes are more natural than timestamps for fresh content.
    return `${differenceInMinutes} min ago`;
  }

  const differenceInHours = Math.floor(differenceInMinutes / 60);

  if (differenceInHours < 24) {
    // Switch to hours once the post is old enough that minutes feel noisy.
    return `${differenceInHours} hrs ago`;
  }

  // Days are the coarsest label needed for the synthetic feed.
  const differenceInDays = Math.floor(differenceInHours / 24);
  return `${differenceInDays} days ago`;
}

module.exports = {
  formatRelativeTimeFromDate
};
