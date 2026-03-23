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

/**
 * Wraps a cli-progress bar with stateful helpers.
 *
 * @param {cliProgress.MultiBar} multiBar - The multi bar manager.
 * @param {string} label - The initial label.
 * @param {number} total - The initial total units.
 * @param {string} task - The initial task description.
 * @returns {object} A tracked progress bar wrapper.
 */
function createTrackedBar(multiBar, label, total, task) {
  const bar = multiBar.create(total, 0, { label, task });
  let currentValue = 0;
  let currentTotal = total;
  let currentLabel = label;

  return {
    reset(nextLabel, nextTotal, nextTask) {
      currentValue = 0;
      currentTotal = Math.max(1, nextTotal);
      currentLabel = nextLabel;
      bar.setTotal(currentTotal);
      bar.update(0, {
        label: currentLabel,
        task: nextTask
      });
    },
    increment(nextTask) {
      currentValue += 1;
      bar.update(currentValue, { task: nextTask });
    },
    update(nextValue, nextTask, nextLabel) {
      currentValue = nextValue;
      currentLabel = nextLabel || currentLabel;
      bar.update(nextValue, {
        label: currentLabel,
        task: nextTask
      });
    },
    setTask(nextTask) {
      bar.update(currentValue, { task: nextTask });
    },
    setTotal(nextTotal) {
      currentTotal = Math.max(1, nextTotal);
      bar.setTotal(currentTotal);
    },
    complete(nextTask) {
      currentValue = currentTotal;
      bar.update(currentTotal, { task: nextTask });
    }
  };
}

/**
 * Formats a millisecond duration into a compact human-readable string.
 *
 * @param {number} durationMs - The elapsed duration in milliseconds.
 * @returns {string} A compact duration string.
 */
function formatDuration(durationMs) {
  const totalSeconds = Math.max(0, Math.floor(durationMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  if (minutes === 0) {
    return `${seconds}s`;
  }

  return `${minutes}m ${seconds}s`;
}

/**
 * Turns a diffusion status identifier into friendlier display text.
 *
 * @param {string} status - The raw diffusion status value.
 * @returns {string} A human-readable status label.
 */
function formatDiffusionStatus(status) {
  const explicitLabels = {
    EncodingPrompt: "Encoding prompt",
    EncodingImg2Img: "Encoding source image",
    RunningUnet: "Denoising",
    RunningVae: "Decoding image",
    Ready: "Ready",
    Done: "Done"
  };

  if (explicitLabels[status]) {
    return explicitLabels[status];
  }

  return status.replace(/([a-z])([A-Z])/g, "$1 $2");
}

module.exports = {
  createGenerationProgress,
  formatDuration,
  formatDiffusionStatus
};
