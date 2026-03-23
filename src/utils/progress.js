const cliProgress = require("cli-progress");

/**
 * Creates a reusable CLI progress display for dataset generation.
 *
 * @param {number} totalUsers - The total number of users in the run.
 * @returns {object} Progress bar handles and helpers.
 */
function createGenerationProgress(totalUsers) {
  const multiBar = new cliProgress.MultiBar(
    {
      clearOnComplete: false,
      hideCursor: true,
      format: "{label} [{bar}] {value}/{total} {task}",
      barCompleteChar: "\u2588",
      barIncompleteChar: "\u2591"
    },
    cliProgress.Presets.shades_classic
  );
  const usersBar = createTrackedBar(multiBar, "Users", totalUsers, "Waiting to start");
  const userTaskBar = createTrackedBar(multiBar, "Current User", 1, "Idle");
  const imageBar = createTrackedBar(multiBar, "Current Image", 1, "Idle");

  return {
    usersBar,
    userTaskBar,
    imageBar,
    stop() {
      multiBar.stop();
    }
  };
}

function createTrackedBar(multiBar, label, total, task) {
  return {
    reset() {},
    increment() {},
    update() {},
    setTask() {},
    setTotal() {},
    complete() {}
  };
}
