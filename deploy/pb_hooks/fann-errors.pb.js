// Applies to both authenticated REST creates and records saved by the invite hook.
onRecordCreate(e => {
  const record = e.record;
  const action = record.getString('action');
  const allowed = /^fann-error-prime-(aborted|network|decode|unsupported|unknown)$/.test(action) ||
    (record.getString('scene') === 'fann-message' &&
      /^fann-(blocked|error-(missing|aborted|network|decode|unsupported|unknown))$/.test(action));
  const text = allowed ? record.getString('browserError') : '';
  // Repeat the observer's scrubbing for untrusted clients.
  record.set('browserError', text
    .replace(/(?:blob:|https?:|file:|data:|\/)\S*/gi, '[URL]')
    .replace(/(?:bearer\s+|(?:token|secret|authorization|password)\s*[:=]\s*)\S+/gi, '[redacted]')
    .replace(/[a-z0-9_-]{32,}(?:\.[a-z0-9_-]+)*/gi, '[redacted]')
    .replace(/[\x00-\x1f\x7f]+/g, ' ').trim().slice(0, 500));
  e.next();
}, 'reviewEvents', 'friendReviewEvents');
