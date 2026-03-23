const cliProgress = require("cli-progress");

function createGenerationProgress(totalUsers) {
  return {
    usersBar: { reset() {}, increment() {}, complete() {} },
    userTaskBar: { reset() {}, increment() {}, complete() {}, setTask() {} },
    imageBar: { reset() {}, increment() {}, complete() {} },
    stop() {}
  };
}
