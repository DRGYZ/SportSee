import { assembleDashboard, profileId } from "./assembleDashboard.js";

export async function requestDashboard(source, userId, signal) {
  if (!profileId(userId)) {
    const error = new Error("Profil introuvable.");
    error.status = 404;
    throw error;
  }

  const group = new AbortController();
  signal?.throwIfAborted();
  const cancel = () => group.abort(signal.reason);
  signal?.addEventListener("abort", cancel, { once: true });
  const request = group.signal;
  const timer = setTimeout(() => group.abort(new Error("Délai de chargement dépassé.")), 8000);
  try {
    const profile = source.getUserMainData(userId, request);
    const metrics = Promise.all([
      source.getUserActivity(userId, request),
      source.getUserAverageSessions(userId, request),
      source.getUserPerformance(userId, request),
    ]).catch(async failure => {
      if (failure.status !== 404) throw failure;
      // The metrics can arrive before the identity request. Only the latter
      // can tell us the athlete doesn't exist. Otherwise offer a retry.
      await profile;
      throw new Error("Une série de mesures est indisponible.", { cause: failure });
    });
    const [user, [activity, averages, performance]] = await Promise.all([profile, metrics]);
    return assembleDashboard(userId, user.data, activity.data, averages.data, performance.data);
  } catch (failure) {
    group.abort();
    throw failure;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
}
