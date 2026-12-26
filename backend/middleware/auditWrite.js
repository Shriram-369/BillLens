// Serialize changes to one audit across workers, including requests that use different IDs.
// The lease expires after a crashed worker. Hold it through completion even if a browser disconnects.
const { randomUUID } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const mongoose = require('mongoose');
const Session = require('../models/AuditSession');
const byOwner = (id, owner) => ({
  owner,
  ...(mongoose.isObjectIdOrHexString(id) ? { $or: [{ _id: id }, { sessionId: id }] } : { sessionId: id }),
});
const authorizeUpload = async (req, res, next) => {
  try {
    if (!(await Session.exists(byOwner(req.params.id, req.user._id))))
      return res.status(404).json({ success: false, error: 'Audit session not found.' });
    next();
  } catch (e) {
    next(e);
  }
};
const auditWrite = (handler) => async (req, res, next) => {
  const token = randomUUID(),
    query = byOwner(req.params.id, req.user._id);
  let timer, lock;
  try {
    // A previous response may have just been sent while its lease is being released.
    for (const pause of [0, 35, 100]) {
      if (pause) await delay(pause);
      lock = await Session.findOneAndUpdate(
        { $and: [query, { $or: [{ busyUntil: null }, { busyUntil: { $lt: new Date() } }] }] },
        { $set: { busyToken: token, busyUntil: new Date(Date.now() + 300000) } },
        { projection: { _id: 1 } },
      ).lean();
      if (lock) break;
      if (!(await Session.exists(query)))
        return res.status(404).json({ success: false, error: 'Audit session not found.' });
    }
    if (!lock)
      return res
        .status(409)
        .json({ success: false, error: 'Another change to this audit is still running. Try again shortly.' });
    timer = setInterval(
      () =>
        Session.updateOne(
          { _id: lock._id, busyToken: token },
          { $set: { busyUntil: new Date(Date.now() + 300000) } },
        ).catch(() => console.warn('Audit lock refresh failed')),
      60000,
    );
    timer.unref();
    await handler(req, res, next);
  } catch (e) {
    next(e);
  } finally {
    clearInterval(timer);
    if (lock)
      await Session.updateOne(
        { _id: lock._id, busyToken: token },
        { $unset: { busyToken: 1, busyUntil: 1 } },
      ).catch(() => console.warn('Audit lock release failed'));
    else if (req.files)
      await Promise.allSettled(
        Object.values(req.files)
          .flat()
          .map((f) => require('node:fs/promises').unlink(f.path)),
      );
  }
};
module.exports = { auditWrite, authorizeUpload, byOwner };
