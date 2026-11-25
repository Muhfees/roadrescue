const { validPoint } = require('./sessionRules');

// A native subscription can finish starting after the screen or job has closed.
function createLocationFeed() {
  let revision = 0;
  let subscription;
  function stop() {
    revision += 1;
    subscription?.remove();
    subscription = undefined;
  }
  async function start(subscribe, emit) {
    stop();
    const current = revision;
    const handle = await subscribe(point => {
      if (current === revision && validPoint(point)) emit(point);
    });
    if (current === revision) subscription = handle;
    else handle.remove();
  }
  return { start, stop };
}

module.exports = { createLocationFeed };
