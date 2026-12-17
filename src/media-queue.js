// Photos are full-size files. Downloading them all at once makes the page freeze,
// so downloads wait in line and only a few run at the same time.

const MAX_AT_ONCE = 4;
const waiting = [];
let running = 0;

export function queued(task) {
  return new Promise((resolve, reject) => {
    waiting.push({ task, resolve, reject });
    next();
  });
}

function next() {
  while (running < MAX_AT_ONCE && waiting.length) {
    const { task, resolve, reject } = waiting.shift();
    running += 1;
    task().then(resolve, reject).finally(() => {
      running -= 1;
      next();
    });
  }
}
